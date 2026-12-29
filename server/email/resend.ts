// Sends transactional email through Resend (https://resend.com/docs/api-reference/emails/send-email).
// Set RESEND_API_KEY as a secret. Without it, emails are logged (without content) and not sent.

export interface EmailEnv {
  RESEND_API_KEY?: string;
  EMAIL_FROM: string;
  EMAIL_REPLY_TO?: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendResult {
  sent: boolean;
  id?: string;
}

export class EmailError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`Email provider returned HTTP ${status}`);
    this.name = 'EmailError';
    this.status = status;
  }
}

export async function sendEmail(
  env: EmailEnv,
  message: EmailMessage,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  if (!env.RESEND_API_KEY) {
    // Never log the recipient's address or the message body.
    console.warn('[email] RESEND_API_KEY not set; email not sent');
    return { sent: false };
  }

  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(env.EMAIL_REPLY_TO ? { reply_to: env.EMAIL_REPLY_TO } : {}),
    }),
  });

  if (!res.ok) throw new EmailError(res.status);
  const body = (await res.json().catch(() => ({}))) as { id?: unknown };
  return { sent: true, id: typeof body.id === 'string' ? body.id : undefined };
}
