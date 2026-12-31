import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../integrations/prisma/prisma.service';
import { MailService } from './mail.service';
import { SessionService } from './session.service';

export type Purpose = 'VERIFY' | 'SIGN_IN' | 'RESET';

/** How many digits an email code has. Eight digits: a guess is right once in 100 million. */
export const CODE_DIGITS = 8;
/** A code ends after this many minutes. */
export const CODE_MINUTES = 10;
/** A code stops after this many wrong tries. */
export const CODE_MAX_TRIES = 5;
/** Stored in `pendingPassword` while an account waits for its email code. It is a marker, not a password. */
const WAITING_FOR_CODE = 'WAITING_FOR_EMAIL_CODE';
/** Wrong codes allowed for one person in an hour, over all their codes, before codes pause for that person. */
const MAX_WRONG_CODES = 10;
const WRONG_CODE_WINDOW_MS = 60 * 60_000;
/** Wrong codes allowed for one person in 24 hours. A right code does not clear this count. */
const MAX_WRONG_CODES_DAY = 20;
const WRONG_CODE_DAY_MS = 24 * 60 * 60_000;
/** A registration that is not confirmed with its email code ends after this long. The address is then free again. */
export const UNCONFIRMED_HOURS = 24;
const UNCONFIRMED_MS = UNCONFIRMED_HOURS * 60 * 60_000;
/** Old unconfirmed registrations are removed at most this often, after a response has gone out. */
const SWEEP_EVERY_MS = 10 * 60_000;
/** Stored as the password of an account that has never had one. It is not a hash, so it can never match. */
const NO_PASSWORD_YET = 'EMAIL_VERIFICATION_REQUIRED';

const newCode = () => String(randomInt(0, 10 ** CODE_DIGITS)).padStart(CODE_DIGITS, '0');
/** True for a registration that was never confirmed and is older than the limit. */
const unconfirmedEnded = (user: { createdAt: Date; authProfile?: { pendingPassword: string | null; emailVerifiedAt: Date | null } | null }) =>
  Boolean(user.authProfile?.pendingPassword) && !user.authProfile?.emailVerifiedAt && user.createdAt.getTime() + UNCONFIRMED_MS <= Date.now();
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
  /** Wrong codes per person, kept in this process. Five tries per code is not enough alone: a new code can be asked for every minute. */
  private readonly wrongCodes = new Map<string, { count: number; resetAt: number; dayCount: number; dayResetAt: number }>();
  private sweptAt = 0;

  /** The entry of a person with both counts brought up to date, or undefined when nothing is counted. */
  private wrongCodeEntry(userId: string) {
    const entry = this.wrongCodes.get(userId);
    if (!entry) return undefined;
    const now = Date.now();
    if (entry.dayResetAt <= now) { this.wrongCodes.delete(userId); return undefined; }
    if (entry.resetAt <= now) { entry.count = 0; entry.resetAt = now + WRONG_CODE_WINDOW_MS; }
    return entry;
  }

  /** Codes pause after 10 wrong codes in an hour or 20 in 24 hours. */
  private codesPaused(userId: string) {
    const entry = this.wrongCodeEntry(userId);
    return Boolean(entry && (entry.count >= MAX_WRONG_CODES || entry.dayCount >= MAX_WRONG_CODES_DAY));
  }

  /**
   * Counts a try before the code is looked at, so tries sent at the same moment cannot all slip under the limit.
   * False when codes are paused. A try that turns out not to be a wrong guess is given back with releaseTry.
   */
  private reserveTry(userId: string) {
    if (this.codesPaused(userId)) return false;
    this.recordWrongCode(userId);
    return true;
  }

  private releaseTry(userId: string) {
    const entry = this.wrongCodes.get(userId);
    if (!entry) return;
    if (entry.count > 0) entry.count -= 1;
    if (entry.dayCount > 0) entry.dayCount -= 1;
  }

  private recordWrongCode(userId: string) {
    const now = Date.now();
    if (this.wrongCodes.size > 10_000) for (const [id, entry] of this.wrongCodes) if (entry.dayResetAt <= now) this.wrongCodes.delete(id);
    const entry = this.wrongCodeEntry(userId);
    if (!entry) this.wrongCodes.set(userId, { count: 1, resetAt: now + WRONG_CODE_WINDOW_MS, dayCount: 1, dayResetAt: now + WRONG_CODE_DAY_MS });
    else { entry.count += 1; entry.dayCount += 1; }
  }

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
    // While codes are paused for this person no new code is sent, so guessing cannot simply start again.
    if (this.codesPaused(userId)) return;
    let code = newCode();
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
          code = newCode();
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
    // The password typed here is not stored: it is set in the step that proves the mailbox. Hashing it anyway keeps
    // the answer time the same as before for every address.
    await bcrypt.hash(password,10);
    // The name and the terms time typed here are not stored either: both are saved in the step that proves the mailbox.
    void name;
    let created=await this.createWaiting(email);
    if (created) {
      const user=created;
      this.later('register.code',()=>this.issue(user.id,user.email,'VERIFY'));
    } else {
      this.later('register.existing',async()=>{
        const existing=await this.prisma.user.findUnique({where:{email},include:{authProfile:true}});
        if (!existing) return;
        // An unconfirmed registration older than 24 hours has ended: it is removed and the address starts again.
        if (unconfirmedEnded(existing)) {
          await this.removeEnded(existing.id);
          created=await this.createWaiting(email);
          if (created) await this.issue(created.id,created.email,'VERIFY');
          return;
        }
        // Nothing typed here is kept for an account that already exists. The password is chosen in the step that
        // proves the mailbox (see consume), so it does not matter who registered the address first.
        if (existing.authProfile?.pendingPassword) return this.issue(existing.id,existing.email,'VERIFY');
        const last=this.noticeSentAt.get(existing.id)??0;
        if (Date.now()-last<NOTICE_COOLDOWN_MS) return;
        this.noticeSentAt.set(existing.id,Date.now());
        await this.mail.send(existing.email,{kind:'account-exists'});
      });
    }
    this.sweepEnded();
    return {verificationRequired:true};
  }

  /** A new account that waits for its email code: no password, no name and no terms time yet. Null when the address is taken. */
  private async createWaiting(email: string): Promise<{ id: string; email: string } | null> {
    try {
      return await this.prisma.user.create({data:{
        email,password:NO_PASSWORD_YET,name:null,
        authProfile:{create:{pendingPassword:WAITING_FOR_CODE}},
      },select:{id:true,email:true}});
    } catch(error) {
      if(!(error instanceof Prisma.PrismaClientKnownRequestError && error.code==='P2002')) throw error;
      return null;
    }
  }

  /** Removes one registration, only while it is still unconfirmed and has never had a password. */
  private removeEnded(userId: string) {
    return this.prisma.user.deleteMany({where:{id:userId,password:NO_PASSWORD_YET,authProfile:{is:{pendingPassword:{not:null},emailVerifiedAt:null}}}});
  }

  /**
   * Removes registrations that were never confirmed and ended more than a code's life ago. Runs after the response,
   * at most every 10 minutes. It can only match an account that has never had a password and never confirmed its email.
   */
  private sweepEnded() {
    if (Date.now()-this.sweptAt<SWEEP_EVERY_MS) return;
    this.sweptAt=Date.now();
    const before=new Date(Date.now()-UNCONFIRMED_MS-CODE_MINUTES*60_000);
    this.later('unconfirmed.sweep',()=>this.prisma.user.deleteMany({where:{
      createdAt:{lt:before},password:NO_PASSWORD_YET,authProfile:{is:{pendingPassword:{not:null},emailVerifiedAt:null}},
    }}));
  }

  /** Asks for a code. The answer is the same for every address. */
  async request(email: string,purpose: Purpose) {
    requireAccountFlows();
    this.mail.assertConfigured();
    const normalized=email.trim().toLowerCase();
    this.later('code.request',async()=>{
      const user = await this.prisma.user.findUnique({where:{email:normalized},include:{authProfile:true}});
      if (!user) return;
      const allowed = purpose==='VERIFY' ? Boolean(user.authProfile?.pendingPassword) && !unconfirmedEnded(user) : Boolean(user.authProfile?.emailVerifiedAt);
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
  async consume(email: string, purpose: Purpose, code: string, password?: string, details?: { name?: string; terms?: boolean }) {
    requireAccountFlows();
    // The name and the acceptance of the terms come from the person who enters the code, not from whoever registered the address.
    const name=details?.name?.trim() ?? '';
    if (purpose==='VERIFY' && (name.length<2 || name.length>100)) throw new BadRequestException('A name is required');
    if (purpose==='VERIFY' && details?.terms!==true) throw new BadRequestException('Accept the terms to continue');
    // Confirming an email and resetting a password both set the password, in the same request that carries the code.
    // So the password always comes from the person who can read the mailbox, never from whoever typed the address first.
    const setsPassword=purpose==='RESET' || purpose==='VERIFY';
    if (setsPassword && typeof password!=='string') throw new BadRequestException(purpose==='RESET'?'A new password is required':'A password is required');
    if (setsPassword) this.validatePassword(password!);
    const newHash=setsPassword ? await bcrypt.hash(password!,10) : null;
    const user=await this.prisma.user.findUnique({where:{email:email.trim().toLowerCase()},include:{authProfile:true}});
    if (!user || (purpose==='VERIFY' ? !user.authProfile?.pendingPassword || unconfirmedEnded(user) : !user.authProfile?.emailVerifiedAt)) {
      throw new BadRequestException('Code invalid or expired');
    }
    if (!this.reserveTry(user.id)) throw new BadRequestException('Code invalid or expired');
    const key={userId:user.id,purpose};
    const challenge=await this.prisma.verificationChallenge.findUnique({where:{userId_purpose:key}});
    const now=new Date();
    if (!challenge || challenge.consumedAt || challenge.expiresAt<=now || challenge.attempts>=CODE_MAX_TRIES) {
      // No code was open, so nothing was guessed: this does not count as a wrong code.
      this.releaseTry(user.id);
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
        await tx.user.update({where:{id:user.id},data:{password:newHash!,name,
          authProfile:{update:{pendingPassword:null,emailVerifiedAt:now,termsAcceptedAt:now}}}});
      } else if (purpose==='RESET') {
        await tx.user.update({where:{id:user.id},data:{password:newHash!}});
        await tx.verificationChallenge.deleteMany({where:{userId:user.id,purpose:{not:'RESET'}}});
        // The new password and the end of every old session are one step: either both are saved or neither.
        await this.sessions.endAllIn(tx,user.id);
      }
      return true;
    });
    if (!accepted) {
      // A right code that lost a race is not a wrong guess. A wrong code stays counted.
      if (correct) this.releaseTry(user.id);
      throw new BadRequestException('Code invalid or expired');
    }
    // The hourly count starts again. The count for 24 hours stays, so a right code in between does not buy more guesses.
    const counted=this.wrongCodes.get(user.id);
    if (counted) { counted.count=0; counted.dayCount=Math.max(0,counted.dayCount-1); }
    if (purpose==='RESET') {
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
