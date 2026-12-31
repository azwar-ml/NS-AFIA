import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import { MailService } from './mail.service';
import { SessionService } from './session.service';

export type Purpose = 'VERIFY' | 'SIGN_IN' | 'RESET';

/** A code ends after this many minutes. */
export const CODE_MINUTES = 10;
/** A code stops after this many wrong tries. */
export const CODE_MAX_TRIES = 5;
/** A new code for the same purpose is sent at most this often. */
const CODE_COOLDOWN_MS = 60_000;
/** The "you already have an account" email is sent to one address at most this often. */
const NOTICE_COOLDOWN_MS = 10 * 60_000;

export function accountFlowsEnabled() {
  return process.env.AUTH_V2_ENABLED === 'true';
}

export function requireAccountFlows() {
  if (!accountFlowsEnabled() || !process.env.AUTH_CHALLENGE_SECRET || process.env.AUTH_CHALLENGE_SECRET.length < 32) {
    throw new ServiceUnavailableException('Account verification is not configured');
  }
}

/**
 * Registration, email codes and password recovery.
 *
 * Rule for every method a stranger can call: the answer and the time it takes must not show whether an email address
 * has an account. So the lookup is done, the same answer is returned, and the email (the only thing that differs)
 * is sent after the answer has gone out.
 */
@Injectable()
export class AccountFlows {
  private readonly logger = new Logger(AccountFlows.name);
  private readonly noticeSentAt = new Map<string, number>();

  constructor(private readonly prisma: PrismaService, private readonly mail: MailService, private readonly sessions: SessionService) {}

  private digest(userId: string, purpose: Purpose, code: string) {
    return createHmac('sha256', process.env.AUTH_CHALLENGE_SECRET!).update([userId,purpose,code].join(':')).digest('hex');
  }

  /** Runs after the response. A failure is logged by kind only: never an address, a code or a token. */
  private later(event: string, work: () => Promise<unknown>) {
    setImmediate(() => {
      work().catch(() => this.logger.warn(JSON.stringify({ event: 'auth.background.failed', step: event })));
    });
  }

  /** Makes a code, stores only its keyed hash, and emails it. Does nothing when a code was sent less than a minute ago. */
  private async issue(userId: string, email: string, purpose: Purpose) {
    let code = String(randomInt(0,1_000_000)).padStart(6,'0');
    const now = new Date();
    const expiry = new Date(now.getTime()+CODE_MINUTES*60_000);
    let digest = this.digest(userId,purpose,code);
    const key = {userId,purpose};
    let issued: boolean;
    try {
      issued = await this.prisma.$transaction(async tx => {
        const old = await tx.verificationChallenge.findUnique({where:{userId_purpose:key}});
        if (old && now.getTime()-old.sentAt.getTime()<CODE_COOLDOWN_MS) return false;
        while (old?.digest === digest) {
          code = String(randomInt(0,1_000_000)).padStart(6,'0');
          digest = this.digest(userId,purpose,code);
        }
        await tx.verificationChallenge.upsert({
          where:{userId_purpose:key},
          update:{digest,sentAt:now,expiresAt:expiry,consumedAt:null,attempts:0},
          create:{...key,digest,sentAt:now,expiresAt:expiry},
        });
        return true;
      }, {isolationLevel:'Serializable'});
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002','P2034'].includes(error.code)) issued=false;
      else throw error;
    }
    if (!issued) return;
    try {
      await this.mail.send(email, { kind: 'code', purpose, code, minutes: CODE_MINUTES });
    } catch (error) {
      // No email went out, so the code must not stay usable or block the next request.
      await this.prisma.verificationChallenge.deleteMany({where:{...key,digest}});
      throw error;
    }
  }

  /**
   * Always answers the same. A new address gets an account that waits for its code. An address that already has an
   * account is not changed: its owner gets a code again (still unconfirmed) or a short notice (confirmed).
   */
  async register(email: string, password: string, name: string, terms: boolean) {
    requireAccountFlows();
    this.mail.assertConfigured();
    if (terms !== true) throw new BadRequestException('Accept the terms to continue');
    this.validatePassword(password);
    email=email.trim().toLowerCase();
    // Hashed before the lookup, so a known and an unknown address cost the same time.
    const hash=await bcrypt.hash(password,10);
    let created: { id: string; email: string } | null = null;
    try {
      created=await this.prisma.user.create({data:{
        email,password:'EMAIL_VERIFICATION_REQUIRED',name:name.trim(),
        authProfile:{create:{pendingPassword:hash,termsAcceptedAt:new Date()}},
      },select:{id:true,email:true}});
    } catch(error) {
      if(!(error instanceof Prisma.PrismaClientKnownRequestError && error.code==='P2002')) throw error;
    }
    if (created) {
      const user=created;
      this.later('register.code',()=>this.issue(user.id,user.email,'VERIFY'));
    } else {
      this.later('register.existing',async()=>{
        const existing=await this.prisma.user.findUnique({where:{email},include:{authProfile:true}});
        if (!existing) return;
        // The waiting password is never replaced here: a stranger must not be able to set it.
        if (existing.authProfile?.pendingPassword) return this.issue(existing.id,existing.email,'VERIFY');
        const last=this.noticeSentAt.get(existing.id)??0;
        if (Date.now()-last<NOTICE_COOLDOWN_MS) return;
        this.noticeSentAt.set(existing.id,Date.now());
        await this.mail.send(existing.email,{kind:'account-exists'});
      });
    }
    return {verificationRequired:true};
  }

  /** Asks for a code. The answer is the same for every address. */
  async request(email: string,purpose: Purpose) {
    requireAccountFlows();
    this.mail.assertConfigured();
    const normalized=email.trim().toLowerCase();
    this.later('code.request',async()=>{
      const user = await this.prisma.user.findUnique({where:{email:normalized},include:{authProfile:true}});
      if (!user) return;
      const allowed = purpose==='VERIFY' ? Boolean(user.authProfile?.pendingPassword) : Boolean(user.authProfile?.emailVerifiedAt);
      if (allowed) await this.issue(user.id,user.email,purpose);
    });
    return {accepted:true};
  }

  validatePassword(password:string) {
    if (password.length<10 || Buffer.byteLength(password,'utf8')>72 || !/[a-z]/i.test(password) || !/[0-9]/.test(password)) {
      throw new BadRequestException('Use at least 10 characters with letters and numbers, within 72 UTF-8 bytes');
    }
  }

  /**
   * Checks a code. A code works once, ends after 10 minutes and stops after 5 wrong tries.
   * Every refusal has the same words, whatever the reason.
   * Returns the person for VERIFY and SIGN_IN (the caller starts a session) and null for RESET.
   */
  async consume(email: string, purpose: Purpose, code: string, password?: string) {
    requireAccountFlows();
    if (purpose==='RESET' && typeof password!=='string') throw new BadRequestException('A new password is required');
    if (purpose==='RESET') this.validatePassword(password!);
    const resetHash=purpose==='RESET' ? await bcrypt.hash(password!,10) : null;
    const user=await this.prisma.user.findUnique({where:{email:email.trim().toLowerCase()},include:{authProfile:true}});
    if (!user || (purpose==='VERIFY' ? !user.authProfile?.pendingPassword : !user.authProfile?.emailVerifiedAt)) {
      throw new BadRequestException('Code invalid or expired');
    }
    const key={userId:user.id,purpose};
    const challenge=await this.prisma.verificationChallenge.findUnique({where:{userId_purpose:key}});
    const now=new Date();
    if (!challenge || challenge.consumedAt || challenge.expiresAt<=now || challenge.attempts>=CODE_MAX_TRIES) {
      throw new BadRequestException('Code invalid or expired');
    }
    const correct=timingSafeEqual(Buffer.from(challenge.digest,'hex'),Buffer.from(this.digest(user.id,purpose,code),'hex'));
    const accepted=await this.prisma.$transaction(async tx=>{
      const result=await tx.verificationChallenge.updateMany({
        where:{...key,digest:challenge.digest,consumedAt:null,expiresAt:{gt:now},attempts:{lt:CODE_MAX_TRIES}},
        data:{attempts:{increment:1},...(correct?{consumedAt:now}:{})},
      });
      if (!result.count || !correct) return false;
      if (purpose==='VERIFY') {
        await tx.user.update({where:{id:user.id},data:{password:user.authProfile!.pendingPassword!,
          authProfile:{update:{pendingPassword:null,emailVerifiedAt:now}}}});
      } else if (purpose==='RESET') {
        await tx.user.update({where:{id:user.id},data:{password:resetHash!}});
        await tx.verificationChallenge.deleteMany({where:{userId:user.id,purpose:{not:'RESET'}}});
      }
      return true;
    });
    if (!accepted) throw new BadRequestException('Code invalid or expired');
    if (purpose==='RESET') {
      // A new password ends every session, on every device.
      await this.sessions.endAll(user.id);
      this.later('reset.notice',()=>this.mail.send(user.email,{kind:'password-changed'}));
      return null;
    }
    if (purpose==='VERIFY') this.later('verify.welcome',()=>this.mail.send(user.email,{kind:'welcome'}));
    return this.prisma.user.findUniqueOrThrow({where:{id:user.id}});
  }

  /** Tells a person that their account was opened from a browser it has not seen before. */
  noticeNewSignIn(email: string, device: string) {
    if (!accountFlowsEnabled()) return;
    this.later('sign-in.notice',()=>this.mail.send(email,{kind:'new-sign-in',device,when:new Date()}));
  }

  noticePasswordChanged(email: string) {
    if (!accountFlowsEnabled()) return;
    this.later('password.notice',()=>this.mail.send(email,{kind:'password-changed'}));
  }
}
