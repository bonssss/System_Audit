import { RESET_LINK_MINUTES } from './auth';
import { logger } from './logger';

const RESEND_URL = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 10_000;
const isProduction = () => process.env.NODE_ENV === 'production';

/**
 * The address used in emailed links. It never comes from the request, because a forged Host
 * header could then point the link, and the code in it, at another site.
 */
function siteUrl(): string | null {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  // Set by Vercel to the project's main address
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return isProduction() ? null : 'http://localhost:3000';
}

const isResendSetUp = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Without Resend, links are written to the log during development only */
export function canSendEmail(): boolean {
  return siteUrl() !== null && (isResendSetUp() || !isProduction());
}

export async function sendPasswordResetEmail(to: string, token: string): Promise<void> {
  // After the #, so that browsers don't send the code to servers, where it would end up in logs
  const link = `${siteUrl()}/reset-password#${token}`;
  if (!isResendSetUp()) {
    if (isProduction()) throw new Error('RESEND_API_KEY and EMAIL_FROM must be set to send email');
    logger.info(`Email is not set up. Password reset link: ${link}`);
    return;
  }

  const intro = 'Someone asked to reset the password of your System Audit account. To choose a new one, open this link:';
  const outro = `The link works once, for ${RESET_LINK_MINUTES} minutes. If this wasn't you, ignore this email. Your password stays the same.`;
  const res = await fetch(RESEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      subject: 'Reset your System Audit password',
      text: `${intro}\n\n${link}\n\n${outro}\n`,
      html: `<div style="max-width:480px;margin:0 auto;padding:24px;font:16px/1.5 sans-serif;color:#131313">
<p>${intro}</p>
<p style="margin:28px 0"><a href="${link}" style="display:inline-block;padding:14px 24px;border-radius:12px;background:#0050f0;color:#ffffff;font-weight:600;text-decoration:none">Choose a new password</a></p>
<p>${outro}</p>
</div>`,
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}
