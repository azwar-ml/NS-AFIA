import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { effectivePlan, type PlanId } from '@ns-afia/plan-rules';
import { AUTH_COOKIE, getCookie } from './auth-cookie';
import { PrismaService } from '../../integrations/prisma/prisma.service';

/** What the signed access token carries: the person, the session and the person's session version. Nothing else is trusted. */
export interface JwtPayload {
 sub:string;
 /** Session id. The session must still exist and not be ended. */
 sid?:string;
 /** The person's session version when the token was made. A different value in the database means "signed out everywhere". */
 sv?:number;
}

/** `request.user` on every signed-in request. Email, role, tier and plan come from the database, never from the token. */
export interface AuthUser extends JwtPayload {
 id:string;
 email:string;
 role:string;
 tier:string;
 sessionId:string;
 /** The plan that applies now. A paid tier whose end date has passed is FREE here. */
 plan:PlanId;
 planEndsAt:Date|null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
 constructor(config:ConfigService,private readonly prisma:PrismaService) {
  super({
   jwtFromRequest:ExtractJwt.fromExtractors([ExtractJwt.fromAuthHeaderAsBearerToken(),request=>getCookie(request,AUTH_COOKIE)]),
   ignoreExpiration:false,secretOrKey:config.getOrThrow<string>('JWT_SECRET'),algorithms:['HS256'],
  });
 }

 async validate(payload:JwtPayload):Promise<AuthUser> {
  if (!payload.sub || !payload.sid || typeof payload.sv!=='number') throw new UnauthorizedException('Session has expired');
  const [account,session]=await Promise.all([
   this.prisma.user.findUnique({where:{id:payload.sub},select:{
    sessionVersion:true,role:true,email:true,tier:true,subscription:{select:{endDate:true}},
   }}),
   this.prisma.session.findUnique({where:{id:payload.sid},select:{userId:true,revokedAt:true,expiresAt:true}}),
  ]);
  // A deleted account, an ended session or "sign out everywhere" all end here, whatever the token says.
  if (!account || account.sessionVersion!==payload.sv) throw new UnauthorizedException('Session has expired');
  if (!session || session.userId!==payload.sub || session.revokedAt || session.expiresAt<=new Date()) throw new UnauthorizedException('Session has expired');
  const planEndsAt=account.subscription?.endDate??null;
  return {
   sub:payload.sub,sid:payload.sid,sv:payload.sv,id:payload.sub,sessionId:payload.sid,
   role:account.role,tier:account.tier,email:account.email,
   plan:effectivePlan(account.tier,planEndsAt),planEndsAt,
  };
 }
}
