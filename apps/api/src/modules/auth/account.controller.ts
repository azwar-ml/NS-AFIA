import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsInt, Min, Max, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import type { Role, SubscriptionTier } from '@prisma/client';
import { PLAN_IDS } from '@ns-afia/plan-rules';
import type { Request, Response } from 'express';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import { AccountFlows, requireAccountFlows, accountFlowsEnabled, type Purpose } from './account-flows.service';
import { AuthService, publicUser } from './auth.service';
import { AdminAccountsService, ROLES } from './admin-accounts.service';
import { clearAuthCookie } from './auth-cookie';
import { SessionService } from './session.service';
import { Roles, RolesGuard } from './roles.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { AuthUser } from './jwt.strategy';
import { Public, SignedIn } from './access-label.guard';

class EmailBody {
 @IsEmail() @MaxLength(254) email!: string;
}
export class SignupBody extends EmailBody {
 @IsString() @Length(2,100) name!: string;
 @IsString() @Length(10,72) password!: string;
 @IsBoolean() terms!: boolean;
}
class ChallengeBody extends EmailBody {
 @IsIn(['VERIFY','SIGN_IN','RESET']) purpose!: Purpose;
}
class ConsumeBody extends ChallengeBody {
 @Matches(/^\d{8}$/) code!: string;
 @IsOptional() @IsString() @Length(10,72) password?: string;
 /** Needed to confirm a new account: the name and the terms come from the person who enters the code. */
 @IsOptional() @IsString() @Length(2,100) name?: string;
 @IsOptional() @IsBoolean() terms?: boolean;
}
class PreferencesBody {
 @IsOptional() @IsString() @MaxLength(100) name?: string;
 @IsOptional() @IsString() @MaxLength(80) country?: string;
 @IsOptional() @IsString() @MaxLength(10) currency?: string;
 @IsOptional() @IsString() @MaxLength(60) timezone?: string;
 @IsOptional() @IsString() @MaxLength(60) experience?: string;
 @IsOptional() @IsString() @MaxLength(160) interests?: string;
 @IsOptional() @IsString() @MaxLength(160) market?: string;
 @IsOptional() @IsString() @MaxLength(60) risk?: string;
 @IsOptional() @IsString() @MaxLength(30) theme?: string;
 @IsOptional() @IsBoolean() notifications?: boolean;
 @IsOptional() @IsBoolean() complete?: boolean;
 @IsOptional() @IsInt() @Min(0) @Max(7) step?: number;
}
class InquiryBody {
 @IsString() @Length(2,100) name!: string;
 @IsEmail() @MaxLength(254) email!: string;
 @IsOptional() @IsString() @MaxLength(120) organization?: string;
 @IsIn(['General','Enterprise','Investor','Professional']) type!: string;
 @IsString() @Length(10,2000) message!: string;
 @IsBoolean() consent!: boolean;
 @IsOptional() @IsString() @MaxLength(200) website?: string;
}
class AccountsQuery {
 @IsOptional() @IsString() @MaxLength(100) search?: string;
 @IsOptional() @IsIn(PLAN_IDS) plan?: SubscriptionTier;
 @IsOptional() @IsIn(ROLES) role?: Role;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100_000) page:number=1;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(10) @Max(100) pageSize:number=25;
}
class NameBody {
 @IsString() @Length(2,100) name!: string;
}
class PasswordBody {
 @IsString() @Length(1,72) currentPassword!: string;
 @IsString() @Length(10,72) newPassword!: string;
}
class DeleteAccountBody {
 @IsString() @Length(1,72) password!: string;
 /** The person types this word to show they mean it. */
 @IsIn(['DELETE']) confirm!: string;
}
type AuthRequest = Request & { user: AuthUser };

@Controller()
export class AccountController {
 constructor(private readonly accounts:AccountFlows,private readonly auth:AuthService,private readonly prisma:PrismaService,
  private readonly adminAccounts:AdminAccountsService,private readonly sessions:SessionService) {}

 @Post('auth/challenge/request')
 @Public()
 @HttpCode(202)
 @Throttle({default:{limit:6,ttl:60_000}})
 request(@Body() body:ChallengeBody) { return this.accounts.request(body.email,body.purpose); }

 @Post('auth/challenge/verify')
 @Public()
 @HttpCode(200)
 @Throttle({default:{limit:12,ttl:60_000}})
 async verify(@Body() body:ConsumeBody,@Req() request:Request,@Res({passthrough:true}) response:Response) {
  const user=await this.accounts.consume(body.email,body.purpose,body.code,body.password,{name:body.name,terms:body.terms});
  if (!user) return {reset:true};
  const session=await this.sessions.start(user,request,response);
  if (body.purpose==='SIGN_IN' && session.newDevice) this.accounts.noticeNewSignIn(user.email,session.device);
  const profile=await this.prisma.authProfile.findUnique({where:{userId:user.id},select:{onboardingCompletedAt:true}});
  return {user:publicUser(user,!profile?.onboardingCompletedAt)};
 }

 /** Trades the refresh cookie for a new access token. The refresh token changes at every use. */
 @Post('auth/refresh')
 @Public()
 @HttpCode(200)
 @Throttle({default:{limit:30,ttl:60_000}})
 async refresh(@Req() request:Request,@Res({passthrough:true}) response:Response) {
  await this.sessions.refresh(request,response);
  return {refreshed:true};
 }

 @Get('auth/session')
 @SignedIn()
 async session(@Req() request:AuthRequest) {
  const user=await this.prisma.user.findUniqueOrThrow({where:{id:request.user.id},select:{id:true,email:true,name:true,role:true,tier:true}});
  const profile=accountFlowsEnabled()?await this.prisma.authProfile.findUnique({
   where:{userId:user.id},select:{emailVerifiedAt:true,onboardingCompletedAt:true,preferences:true,googleSubject:true},
  }):null;
  return {user:{...user,onboardingRequired:Boolean(profile?.emailVerifiedAt&&!profile.onboardingCompletedAt)},profile:profile?{
   emailVerifiedAt:profile.emailVerifiedAt,onboardingCompletedAt:profile.onboardingCompletedAt,preferences:profile.preferences,
   googleConnected:Boolean(profile.googleSubject),
  }:null};
 }

 /** Ends the session of this browser. No guard: it must also work when the access token has already run out. */
 @Post('auth/logout')
 @Public()
 @HttpCode(204)
 async logout(@Req() request:Request,@Res({passthrough:true}) response:Response) { await this.sessions.end(request,response); }

 @Post('auth/logout-all')
 @HttpCode(204)
 @SignedIn()
 async logoutAll(@Req() request:AuthRequest,@Res({passthrough:true}) response:Response) {
  await this.sessions.endAll(request.user.id);
  clearAuthCookie(response);
 }

 // ---- Account page -------------------------------------------------------------------------------------------

 @Get('account/sessions')
 @SignedIn()
 listSessions(@Req() request:AuthRequest) { return this.sessions.list(request.user.id,request.user.sessionId); }

 @Delete('account/sessions/:id')
 @HttpCode(204)
 @SignedIn()
 async endSession(@Req() request:AuthRequest,@Param('id') id:string,@Res({passthrough:true}) response:Response) {
  // The session is looked up together with its owner, so one person can never end another person's session.
  if (!await this.sessions.revoke(request.user.id,id)) throw new NotFoundException('Session not found');
  if (id===request.user.sessionId) clearAuthCookie(response);
 }

 @Patch('account')
 @SignedIn()
 async rename(@Req() request:AuthRequest,@Body() body:NameBody) {
  const name=body.name.trim();
  if (name.length<2) throw new BadRequestException('Enter your name');
  return this.prisma.user.update({where:{id:request.user.id},data:{name},select:{id:true,name:true}});
 }

 /** Needs the current password. Every other device is signed out; this one stays signed in. */
 @Post('account/password')
 @HttpCode(204)
 @SignedIn()
 @Throttle({default:{limit:5,ttl:60_000}})
 async changePassword(@Req() request:AuthRequest,@Body() body:PasswordBody,@Res({passthrough:true}) response:Response) {
  this.accounts.validatePassword(body.newPassword);
  if (!await this.auth.passwordMatches(request.user.id,body.currentPassword)) throw new ForbiddenException('The current password is not correct');
  const password=await bcrypt.hash(body.newPassword,10);
  // One step: the new password is saved and the other devices are signed out together, or neither happens.
  const sessionVersion=await this.prisma.$transaction(async tx=>{
   await tx.user.update({where:{id:request.user.id},data:{password}});
   return this.sessions.endAllIn(tx,request.user.id,request.user.sessionId);
  });
  this.sessions.reissue({id:request.user.id,sessionVersion},request.user.sessionId,response);
  this.accounts.noticePasswordChanged(request.user.email);
 }

 /** Deletes the account and everything that belongs to it. Needs the password and the typed word DELETE. */
 @Post('account/delete')
 @HttpCode(204)
 @SignedIn()
 @Throttle({default:{limit:3,ttl:60_000}})
 async deleteAccount(@Req() request:AuthRequest,@Body() body:DeleteAccountBody,@Res({passthrough:true}) response:Response) {
  if (!await this.auth.passwordMatches(request.user.id,body.password)) throw new ForbiddenException('The password is not correct');
  if (request.user.role==='SUPERADMIN' && await this.prisma.user.count({where:{role:'SUPERADMIN'}})<=1) {
   throw new ConflictException('The last super admin cannot be deleted');
  }
  // Watchlist, notes, sessions, codes and the profile go with the account (ON DELETE CASCADE).
  await this.prisma.user.delete({where:{id:request.user.id}});
  clearAuthCookie(response);
 }

 @Get('admin/inquiries')
 @UseGuards(JwtAuthGuard,RolesGuard)
 @Roles(['ADMIN','SUPERADMIN'])
 async inquiries() {
  requireAccountFlows();
  return this.prisma.contactInquiry.findMany({orderBy:{createdAt:'desc'},take:100});
 }

 @Get('admin/accounts')
 @UseGuards(JwtAuthGuard,RolesGuard)
 @Roles(['ADMIN','SUPERADMIN'])
 async accountsForReview(@Query() query:AccountsQuery) {
  requireAccountFlows();
  return this.adminAccounts.list(query);
 }

 @Patch('auth/preferences')
 @SignedIn()
 async preferences(@Req() request:AuthRequest,@Body() body:PreferencesBody) {
  requireAccountFlows();
  const {complete,...values}=body;
  const id=request.user.id;
  return this.prisma.$transaction(async tx=>{
   const existing=await tx.authProfile.findUnique({where:{userId:id}});
   const prior=existing?.preferences;
   const preferences={...(prior && typeof prior==='object' && !Array.isArray(prior)?prior:{}),...values};
   const done=existing?.onboardingCompletedAt ?? (complete?new Date():null);
   await tx.authProfile.upsert({where:{userId:id},create:{userId:id,preferences,onboardingCompletedAt:done},update:{preferences,onboardingCompletedAt:done}});
   return {preferences,onboardingCompletedAt:done};
  });
 }

 @Post('public/inquiries')
 @Public()
 @Throttle({default:{limit:4,ttl:60_000}})
 async inquire(@Body() body:InquiryBody) {
  if (!accountFlowsEnabled()) throw new BadRequestException('Inquiry storage is not configured');
  const {name,email,organization,type,message,consent,website}=body;
  if (!consent || website || name.trim().length<2 || message.trim().length<10) throw new BadRequestException('Invalid inquiry');
  await this.prisma.contactInquiry.create({data:{ name:name.trim(),email:email.trim().toLowerCase(),organization:organization?.trim()||null,type,message:message.trim(),consentAt:new Date() }});
  return {received:true};
 }
}
