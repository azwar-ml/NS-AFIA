import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import { ACCESS_TOKEN_SECONDS, REFRESH_COOKIE, REFRESH_TOKEN_SECONDS, clearAuthCookie, getCookie, setAuthCookie, setRefreshCookie } from './auth-cookie';

/** Two tabs can send the same refresh token at the same moment. For this long the replaced token still gets a new access token. */
const TWO_TAB_GRACE_MS = 30_000;
/** A session ends 90 days after sign-in at the latest, however often it is renewed. */
const MAX_SESSION_SECONDS = 90 * 24 * 60 * 60;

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
 private newToken(sessionId:string) { return sessionId+'.'+randomBytes(32).toString('base64url'); }
 private access(userId:string,sessionId:string,sessionVersion:number) {
  return this.jwt.sign({sub:userId,sid:sessionId,sv:sessionVersion},{expiresIn:ACCESS_TOKEN_SECONDS});
 }

 /** A new session for a person who has just proved who they are. Sets both cookies. */
 async start(user:{id:string;sessionVersion:number},request:Request,response:Response) {
  // The token names its session, so a token that is no longer known can still end the right session (see refresh).
  const id=randomBytes(16).toString('hex');
  const token=this.newToken(id);
  const device=deviceLabel(request.headers['user-agent']);
  const known=await this.prisma.session.count({where:{userId:user.id,device,revokedAt:null,expiresAt:{gt:new Date()}}});
  await this.prisma.session.create({data:{
   id,userId:user.id,tokenHash:this.hash(token),device,expiresAt:new Date(Date.now()+REFRESH_TOKEN_SECONDS*1000),
  },select:{id:true}});
  setAuthCookie(response,this.access(user.id,id,user.sessionVersion));
  setRefreshCookie(response,token);
  return {sessionId:id,device,newDevice:known===0};
 }

 /** A fresh access token for the current session, for example after the person's session version changed. */
 reissue(user:{id:string;sessionVersion:number},sessionId:string,response:Response) {
  setAuthCookie(response,this.access(user.id,sessionId,user.sessionVersion));
 }

 /**
  * Trades the refresh cookie for a new access token and a new refresh token.
  * Every failure answers the same way and clears the cookies, so nothing tells a stranger why it failed.
  *
  * A token that names a living session but is neither its current token nor the one replaced a moment ago is an old
  * copy: somebody else has been using this session, so the whole session ends, however old the copy is.
  */
 async refresh(request:Request,response:Response):Promise<{userId:string;sessionId:string}> {
  const refuse=()=>{ clearAuthCookie(response); return new UnauthorizedException('Session has expired'); };
  const presented=getCookie(request,REFRESH_COOKIE);
  const sessionId=presented?.split('.')[0];
  if (!presented || !sessionId || !presented.includes('.') || sessionId.length>40) throw refuse();
  const hash=this.hash(presented);
  const now=new Date();
  const fields={id:true,userId:true,tokenHash:true,previousHash:true,revokedAt:true,expiresAt:true,rotatedAt:true,createdAt:true,user:{select:{sessionVersion:true}}} as const;

  let session=await this.prisma.session.findUnique({where:{id:sessionId},select:fields});
  if (!session || session.revokedAt || session.expiresAt<=now) throw refuse();
  // No session lives longer than this, however often it is used.
  const lastMoment=session.createdAt.getTime()+MAX_SESSION_SECONDS*1000;
  if (now.getTime()>=lastMoment) {
   await this.prisma.session.updateMany({where:{id:session.id,revokedAt:null},data:{revokedAt:now}});
   throw refuse();
  }

  if (session.tokenHash===hash) {
   const next=this.newToken(session.id);
   // The old hash is part of the condition, so of two requests that arrive together only one changes the token.
   const changed=await this.prisma.session.updateMany({
    where:{id:session.id,tokenHash:hash,revokedAt:null},
    data:{tokenHash:this.hash(next),previousHash:hash,rotatedAt:now,lastUsedAt:now,
     expiresAt:new Date(Math.min(now.getTime()+REFRESH_TOKEN_SECONDS*1000,lastMoment))},
   });
   if (changed.count===1) {
    setAuthCookie(response,this.access(session.userId,session.id,session.user.sessionVersion));
    setRefreshCookie(response,next);
    return {userId:session.userId,sessionId:session.id};
   }
   // Another request changed the token between the two steps: read what it left.
   session=await this.prisma.session.findUnique({where:{id:sessionId},select:fields});
   if (!session || session.revokedAt) throw refuse();
  }

  if (session.previousHash===hash && session.rotatedAt && now.getTime()-session.rotatedAt.getTime()<=TWO_TAB_GRACE_MS) {
   // The other tab already stored the new refresh cookie in this browser. Only the access token is renewed here.
   setAuthCookie(response,this.access(session.userId,session.id,session.user.sessionVersion));
   return {userId:session.userId,sessionId:session.id};
  }
  await this.prisma.session.updateMany({where:{id:session.id,revokedAt:null},data:{revokedAt:now}});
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
 /** The same as endAll, inside a transaction that the caller already holds: the caller's change and the sign-out are one step. */
 async endAllIn(tx:Prisma.TransactionClient,userId:string,keepSessionId?:string):Promise<number> {
  await tx.session.updateMany({where:{userId,revokedAt:null,...(keepSessionId?{id:{not:keepSessionId}}:{})},data:{revokedAt:new Date()}});
  const user=await tx.user.update({where:{id:userId},data:{sessionVersion:{increment:1}},select:{sessionVersion:true}});
  return user.sessionVersion;
 }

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
