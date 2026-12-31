import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { externalProvidersDisabled } from '../../config/external-providers';
import { buildMail, type Mail } from './mail-templates';

@Injectable()
export class MailService {
  assertConfigured() {
    const mode = process.env.AUTH_MAIL_MODE;
    const local = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';
    if (mode === 'outbox' && local && isAbsolute(process.env.AUTH_MAIL_OUTBOX ?? '')) return;
    if (mode === 'resend' && !externalProvidersDisabled() && process.env.AUTH_MAIL_API_KEY && process.env.AUTH_MAIL_FROM) return;
    throw new ServiceUnavailableException('Email delivery is unavailable');
  }

  /** Sends one account email. The text of an email is never logged: it can hold a code. */
  async send(to: string, mail: Mail) {
    this.assertConfigured();
    const { subject, text, html } = buildMail(mail);
    try {
      if (process.env.AUTH_MAIL_MODE === 'outbox') {
        // Local runs only: the "email" is a file in a private folder, so a test can read the code.
        const dir = process.env.AUTH_MAIL_OUTBOX!;
        await mkdir(dir, { recursive: true, mode: 0o700 });
        await writeFile(join(dir, Date.now() + '-' + randomUUID() + '.json'), JSON.stringify({to, subject, text, html}), {flag:'wx',mode:0o600});
      } else {
        const response = await fetch('https://api.resend.com/emails', {
          method:'POST', signal:AbortSignal.timeout(8000),
          headers:{Authorization:'Bearer '+process.env.AUTH_MAIL_API_KEY,'Content-Type':'application/json'},
          body:JSON.stringify({from:process.env.AUTH_MAIL_FROM,to,subject,text,html}),
        });
        if (!response.ok) throw new Error('provider delivery refused');
      }
    } catch {
      throw new ServiceUnavailableException('Email delivery failed');
    }
  }
}
