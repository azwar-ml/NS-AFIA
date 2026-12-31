import { Controller, Post, Body, HttpCode, HttpStatus, Req, Res } from '@nestjs/common';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService, publicUser } from './auth.service';
import { AccountFlows } from './account-flows.service';
import { SignupBody } from './account.controller';
import { SessionService } from './session.service';
import { Public } from './access-label.guard';

class LoginBody {
 @IsEmail() @MaxLength(254) email!: string;
 @IsString() @Length(1,72) password!: string;
}

@Controller('auth')
export class AuthController {
 constructor(private readonly authService: AuthService, private readonly accounts: AccountFlows, private readonly sessions: SessionService) {}

 @Post('register')
 @Public()
 @HttpCode(HttpStatus.CREATED)
 @Throttle({default:{limit:5,ttl:60_000}})
 register(@Body() body:SignupBody) {
  return this.accounts.register(body.email,body.password,body.name,body.terms);
 }

 @Post('login')
 @Public()
 @HttpCode(HttpStatus.OK)
 @Throttle({default:{limit:10,ttl:60_000}})
 async login(@Body() body:LoginBody,@Req() request:Request,@Res({passthrough:true}) response:Response) {
  const {user,onboardingRequired}=await this.authService.login(body.email,body.password);
  const session=await this.sessions.start(user,request,response);
  if (session.newDevice) this.accounts.noticeNewSignIn(user.email,session.device);
  return {user:publicUser(user,onboardingRequired)};
 }
}
