import { HttpException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import type { User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { accountFlowsEnabled } from './account-flows.service';

/** Wrong passwords allowed for one email address before sign-in with a password pauses for that address. */
const MAX_FAILED_SIGN_INS = 10;
const FAILED_SIGN_IN_WINDOW_MS = 15 * 60_000;
/** Compared against when no account exists, so an unknown address takes as long as a wrong password. */
const UNUSED_HASH = bcrypt.hashSync('no-account-uses-this-password', 10);

export type PublicUser = Pick<User,'id'|'email'|'name'|'role'|'tier'> & { onboardingRequired:boolean };

export function publicUser(user:User, onboardingRequired:boolean):PublicUser {
 const {id,email,name,role,tier}=user;
 return {id,email,name,role,tier,onboardingRequired};
}

@Injectable()
export class AuthService {
 /** Failed password tries per address, kept in this process. The per-address request limit in the controller is the second line. */
 private readonly failures=new Map<string,{count:number;resetAt:number}>();

 constructor(private readonly prisma:PrismaService) {}

 private key(email:string) { return createHash('sha256').update(email).digest('hex'); }

 private assertNotPaused(key:string) {
  const entry=this.failures.get(key);
  if (entry && entry.resetAt<=Date.now()) this.failures.delete(key);
  else if (entry && entry.count>=MAX_FAILED_SIGN_INS) throw new HttpException('Too many attempts. Wait 15 minutes, or sign in with an email code.',429);
 }

 private recordFailure(key:string) {
  const now=Date.now();
  if (this.failures.size>10_000) for (const [name,entry] of this.failures) if (entry.resetAt<=now) this.failures.delete(name);
  const entry=this.failures.get(key);
  if (!entry || entry.resetAt<=now) this.failures.set(key,{count:1,resetAt:now+FAILED_SIGN_IN_WINDOW_MS});
  else entry.count+=1;
 }

 /** Password sign-in. An unknown address, an unconfirmed account and a wrong password all get the same answer after the same work. */
 async login(email:string,password:string):Promise<{user:User;onboardingRequired:boolean}> {
  const normalized=email.trim().toLowerCase();
  const key=this.key(normalized);
  this.assertNotPaused(key);
  const user=await this.prisma.user.findUnique({where:{email:normalized}}) ??
    (normalized!==email ? await this.prisma.user.findUnique({where:{email}}) : null);
  const tooLong=Buffer.byteLength(password,'utf8')>72;
  // Accounts that wait for their email code, or that sign in with Google, hold a marker and no hash. They get the
  // same hashing work as every other address, so the time of the answer tells a stranger nothing.
  const stored=user?.password.startsWith('$2')?user.password:UNUSED_HASH;
  const matches=await bcrypt.compare(tooLong?'':password,stored).catch(()=>false) && stored!==UNUSED_HASH;
  if (!user || tooLong || !matches) {
   this.recordFailure(key);
   throw new UnauthorizedException('Invalid credentials');
  }
  this.failures.delete(key);
  const profile=accountFlowsEnabled()?await this.prisma.authProfile.findUnique({where:{userId:user.id}}):null;
  return {user,onboardingRequired:Boolean(profile?.emailVerifiedAt&&!profile.onboardingCompletedAt)};
 }

 /** True when this is the account's current password. Accounts made with Google have none. */
 async passwordMatches(userId:string,password:string):Promise<boolean> {
  const user=await this.prisma.user.findUnique({where:{id:userId},select:{password:true}});
  if (!user || Buffer.byteLength(password,'utf8')>72) return false;
  return bcrypt.compare(password,user.password).catch(()=>false);
 }
}
