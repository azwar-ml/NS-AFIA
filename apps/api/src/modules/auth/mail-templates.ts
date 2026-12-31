/**
 * The account emails, as plain text and simple HTML. One place, so the words and the look stay the same.
 * Nothing here reads the environment or sends anything: mail.service.ts does that.
 */
export type CodePurpose = 'VERIFY' | 'SIGN_IN' | 'RESET';

export type Mail =
  | { kind: 'code'; purpose: CodePurpose; code: string; minutes: number }
  | { kind: 'welcome' }
  | { kind: 'password-changed' }
  | { kind: 'new-sign-in'; device: string; when: Date }
  | { kind: 'account-exists' };

export interface BuiltMail {
  subject: string;
  text: string;
  html: string;
}

const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));

/** Karachi time, because the people who get these emails read PSX hours. */
const when = (date: Date) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(date) + ' PKT';

function parts(mail: Mail): { subject: string; heading: string; lines: string[]; code?: string } {
  switch (mail.kind) {
    case 'code': {
      const action = { VERIFY: 'confirm your email address', SIGN_IN: 'sign in', RESET: 'reset your password' }[mail.purpose];
      return {
        subject: 'Your NS-AFIA code',
        heading: 'Your code',
        code: mail.code,
        lines: [
          `Use this code to ${action}.`,
          `It works once and ends after ${mail.minutes} minutes.`,
          'If you did not ask for it, ignore this email. Nobody can sign in without this code.',
        ],
      };
    }
    case 'welcome':
      return {
        subject: 'Welcome to NS-AFIA',
        heading: 'Your email is confirmed',
        lines: ['Your NS-AFIA account is ready.', 'NS-AFIA is for research and education. It gives no buy or sell advice and places no trades.'],
      };
    case 'password-changed':
      return {
        subject: 'Your NS-AFIA password was changed',
        heading: 'Password changed',
        lines: ['The password of your NS-AFIA account was changed, and other devices were signed out.', 'If this was not you, reset your password now and contact us.'],
      };
    case 'new-sign-in':
      return {
        subject: 'New sign-in to your NS-AFIA account',
        heading: 'New sign-in',
        lines: [`Your account was opened with ${mail.device} on ${when(mail.when)}.`, 'If this was you, there is nothing to do.', 'If it was not you, open your account page, choose "Sign out everywhere" and change your password.'],
      };
    case 'account-exists':
      return {
        subject: 'You already have an NS-AFIA account',
        heading: 'You already have an account',
        lines: ['Someone tried to create an NS-AFIA account with this email address.', 'You already have one. Sign in, or use "Forgot password" if you do not remember your password.', 'If this was not you, ignore this email. Your account has not changed.'],
      };
  }
}

export function buildMail(mail: Mail): BuiltMail {
  const { subject, heading, lines, code } = parts(mail);
  const text = ['NS-AFIA', '', heading, '', ...(code ? [code, ''] : []), ...lines, '', 'NS-AFIA: research for the Pakistan Stock Exchange.'].join('\n');
  const paragraph = (line: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5;color:#22352c;">${escape(line)}</p>`;
  const html = [
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>',
    '<body style="margin:0;padding:0;background:#f3f6ef;font-family:Arial,Helvetica,sans-serif;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6ef;"><tr><td align="center" style="padding:24px 12px;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #d5ddd3;border-radius:12px;">',
    '<tr><td style="padding:20px 24px;background:#06120f;border-radius:12px 12px 0 0;font-size:18px;font-weight:bold;color:#9cf0b4;">NS-AFIA</td></tr>',
    '<tr><td style="padding:24px;">',
    `<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#12241c;">${escape(heading)}</h1>`,
    code ? `<p style="margin:0 0 16px;padding:14px;background:#f3f6ef;border-radius:8px;font-size:28px;font-weight:bold;letter-spacing:6px;text-align:center;color:#12241c;">${escape(code)}</p>` : '',
    ...lines.map(paragraph),
    '</td></tr>',
    '<tr><td style="padding:16px 24px;border-top:1px solid #d5ddd3;font-size:12px;line-height:1.5;color:#466053;">NS-AFIA: research for the Pakistan Stock Exchange. For research and education only.</td></tr>',
    '</table></td></tr></table></body></html>',
  ].join('');
  return { subject, text, html };
}
