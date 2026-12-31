import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import { ACCESS_TOKEN_SECONDS, REFRESH_COOKIE, REFRESH_TOKEN_SECONDS, clearAuthCookie, getCookie, setAuthCookie, setRefreshCookie } from './auth-cookie';

/** Two tabs can send the same refresh token at the same moment. For this long the replaced token still gets a new access token. */
const TWO_TAB_GRACE_MS = 30_000;

export interface SessionView {
 id:string;
 device:string;
 createdAt:Date;
 lastUsedAt:Date;
 current:boolean;
}

/** "Chrome on Windows" from a browser's User-Agent. A label for the person, never used for a decision. */
export function deviceLabel(userAgent:string|undefined):string {
 const agent=userAgent??'';
 const browser=/Edg\//.test(agent)?'Edge':/OPR\//.test(agent)?'Opera':/Firefox\//.test(agent)?'Firefox':/Chrome\//.test(agent)?'Chrome':/Safari\//.test(agent)?'Safari':'Browser';
 const system=/Windows/.test(agent)?'Windows':/Android/.test(agent)?'Android':/iPhone|iPad|iPod/.test(agent)?'iPhone or iPad':/Mac OS X/.test(agent)?'Mac':/Linux/.test(agent)?'Linux':'unknown device';
 return `${browser} on ${system}`;
}

/**
 * Sessions: a 15 minute access token and a 30 day refresh token that changes every time it is used.
 * The refresh token is stored only as a SHA-256 hash. Using a replaced token again ends that whole session.
 */
@Injectable()
export class SessionService {
 constructor(private readonly prisma:PrismaService,private readonly jwt:JwtService) {}

 private hash(token:string) { return createHash('sha256').update(token).digest('hex'); }
 private newToken() { return randomBytes(32).toString('base64url'); }
 private access(userId:string,sessionId:string,sessionVersion:number) {
  return this.jwt.sign({sub:userId,sid:sessionId,sv:sessionVersion},{expiresIn:ACCESS_TOKEN_SECONDS});
 }

 /** A new session for a person who has just proved who they are. Sets both cookies. */
 async start(user:{id:string;sessionVersion:number},request:Request,response:Response) {
  const token=this.newToken();
  const device=deviceLabel(request.headers['user-agent']);
  const known=await this.prisma.session.count({where:{userId:user.id,device,revokedAt:null,expiresAt:{gt:new Date()}}});
  const session=await this.prisma.session.create({data:{
   userId:user.id,tokenHash:this.hash(token),device,expiresAt:new Date(Date.now()+REFRESH_TOKEN_SECONDS*1000),
  },select:{id:true}});
  setAuthCookie(response,this.access(user.id,session.id,user.sessionVersion));
  setRefreshCookie(response,token);
  return {sessionId:session.id,device,newDevice:known===0};
 }

 /** A fresh access token for the current session, for example after the person's session version changed. */
 reissue(user:{id:string;sessionVersion:number},sessionId:string,response:Response) {
  setAuthCookie(response,this.access(user.id,sessionId,user.sessionVersion));
 }

 /**
  * Trades the refresh cookie for a new access token and a new refresh token.
  * Every failure answers the same way and clears the cookies, so nothing tells a stranger why it failed.
  */
 async refresh(request:Request,response:Response):Promise<{userId:string;sessionId:string}> {
  const refuse=()=>{ clearAuthCookie(response); return new UnauthorizedException('Session has expired'); };
  const presented=getCookie(request,REFRESH_COOKIE);
  if (!presented) throw refuse();
  const hash=this.hash(presented);
  const now=new Date();
  const fields={id:true,userId:true,revokedAt:true,expiresAt:true,rotatedAt:true,user:{select:{sessionVersion:true}}} as const;

  const current=await this.prisma.session.findUnique({where:{tokenHash:hash},select:fields});
  if (current) {
   if (current.revokedAt || current.expiresAt<=now) throw refuse();
   const next=this.newToken();
   // The old hash is part of the condition, so of two requests that arrive together only one changes the token.
   const changed=await this.prisma.session.updateMany({
    where:{id:current.id,tokenHash:hash,revokedAt:null},
    data:{tokenHash:this.hash(next),previousHash:hash,rotatedAt:now,lastUsedAt:now,expiresAt:new Date(now.getTime()+REFRESH_TOKEN_SECONDS*1000)},
   });
   if (changed.count===1) {
    setAuthCookie(response,this.access(current.userId,current.id,current.user.sessionVersion));
    setRefreshCookie(response,next);
    return {userId:current.userId,sessionId:current.id};
   }
  }

  // The token was replaced a moment ago by another tab, or it is an old token used again.
  const replaced=await this.prisma.session.findUnique({where:{previousHash:hash},select:fields});
  if (!replaced || replaced.revokedAt || replaced.expiresAt<=now) throw refuse();
  if (now.getTime()-replaced.rotatedAt.getTime()<=TWO_TAB_GRACE_MS) {
   // The other tab already stored the new refresh cookie in this browser. Only the access token is renewed here.
   setAuthCookie(response,this.access(replaced.userId,replaced.id,replaced.user.sessionVersion));
   return {userId:replaced.userId,sessionId:replaced.id};
  }
  await this.prisma.session.updateMany({where:{id:replaced.id,revokedAt:null},data:{revokedAt:now}});
  throw refuse();
 }

 /** Ends the session of this browser. Works with an expired access token, because it reads the refresh cookie. */
 async end(request:Request,response:Response,sessionId?:string) {
  const presented=getCookie(request,REFRESH_COOKIE);
  const now=new Date();
  if (sessionId) await this.prisma.session.updateMany({where:{id:sessionId,revokedAt:null},data:{revokedAt:now}});
  if (presented) {
   const hash=this.hash(presented);
   await this.prisma.session.updateMany({where:{OR:[{tokenHash:hash},{previousHash:hash}],revokedAt:null},data:{revokedAt:now}});
  }
  clearAuthCookie(response);
 }

 /**
  * Ends every session of a person and raises their session version, so access tokens already handed out stop working.
  * `keepSessionId` stays signed in (used after a password change). Returns the new version.
  */
 async endAll(userId:string,keepSessionId?:string):Promise<number> {
  const now=new Date();
  const [,user]=await this.prisma.$transaction([
   this.prisma.session.updateMany({where:{userId,revokedAt:null,...(keepSessionId?{id:{not:keepSessionId}}:{})},data:{revokedAt:now}}),
   this.prisma.user.update({where:{id:userId},data:{sessionVersion:{increment:1}},select:{sessionVersion:true}}),
  ]);
  return user.sessionVersion;
 }

 async list(userId:string,currentSessionId:string|undefined):Promise<SessionView[]> {
  const rows=await this.prisma.session.findMany({
   where:{userId,revokedAt:null,expiresAt:{gt:new Date()}},orderBy:{lastUsedAt:'desc'},take:50,
   select:{id:true,device:true,createdAt:true,lastUsedAt:true},
  });
  return rows.map(row=>({id:row.id,device:row.device??'Browser',createdAt:row.createdAt,lastUsedAt:row.lastUsedAt,current:row.id===currentSessionId}));
 }

 /** Ends one session, only if it belongs to this person. True when a session was ended. */
 async revoke(userId:string,sessionId:string):Promise<boolean> {
  const result=await this.prisma.session.updateMany({where:{id:sessionId,userId,revokedAt:null},data:{revokedAt:new Date()}});
  return result.count===1;
 }
}
