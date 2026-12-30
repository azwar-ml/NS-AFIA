import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { effectivePlan, type PlanId } from '@ns-afia/plan-rules';
import { AUTH_COOKIE, getCookie } from './auth-cookie';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import { accountFlowsEnabled } from './account-flows.service';

/** What the signed token carries. Only `sub` and `accountVersion` are trusted; the rest is re-read. */
export interface JwtPayload {
 sub:string;
 email:string;
 role:string;
 tier:string;
 accountVersion?:number;
}

/** `request.user` on every signed-in request. Role, tier and plan come from the database, never from the token. */
export interface AuthUser extends JwtPayload {
 id:string;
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
  if (!payload.sub) throw new UnauthorizedException('Invalid session');
  const account=await this.prisma.user.findUnique({where:{id:payload.sub},select:{
   updatedAt:true,role:true,email:true,tier:true,subscription:{select:{endDate:true}},
  }});
  // A deleted account has no session, whatever the token says.
  if (!account) throw new UnauthorizedException('Session has expired');
  if ((payload.accountVersion!==undefined || accountFlowsEnabled()) && account.updatedAt.getTime()!==payload.accountVersion) {
   throw new UnauthorizedException('Session has expired');
  }
  const planEndsAt=account.subscription?.endDate??null;
  return {
   ...payload,id:payload.sub,role:account.role,tier:account.tier,email:account.email,
   plan:effectivePlan(account.tier,planEndsAt),planEndsAt,
  };
 }
}
