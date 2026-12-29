import { esc } from './templates';
import type { EmailEnv } from './resend';
import { notify } from './notify';

// Alerts sent to the admin address (ADMIN_NOTIFY_EMAIL) when something needs a decision.
export interface AdminAlert {
  kind: 'account' | 'seller' | 'vendor' | 'listing';
  summary: string;
  lines: [string, string][];
  reviewUrl: string;
}

const SUBJECT: Record<AdminAlert['kind'], string> = {
  account: 'New account on FUSTECHHub Marketplace',
  seller: 'New student seller waiting for approval',
  vendor: 'New business vendor waiting for approval',
  listing: 'New product waiting for approval',
};

export function adminAlertMessage(a: AdminAlert) {
  const rows = a.lines.map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#44474E">${esc(k)}</td><td style="padding:4px 0"><strong>${esc(v)}</strong></td></tr>`).join('');
  const text = a.lines.map(([k, v]) => `${k}: ${v}`).join('\n');
  return {
    subject: `${SUBJECT[a.kind]}: ${a.summary}`,
    html: `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#1B1B1E;background:#EEF1F6;margin:0"><div style="max-width:560px;margin:0 auto;padding:24px">
      <div style="background:#0E1726;color:#fff;padding:18px 20px;border-radius:12px 12px 0 0;display:flex;align-items:center;gap:10px">
        <img src="https://market.fustechhub.com.ng/logo.png" width="28" height="28" alt="" style="border-radius:6px;display:block" />
        <span style="font-weight:600;font-size:15px">FUSTECHHub Marketplace: admin</span>
      </div>
      <div style="background:#fff;border:1px solid #C4C6CF;border-top:3px solid #295BFF;border-radius:0 0 16px 16px;padding:24px">
        <h1 style="font-size:20px;margin:0 0 12px">${esc(SUBJECT[a.kind])}</h1>
        <table style="border-collapse:collapse;font-size:14px">${rows}</table>
        <p style="margin-top:18px"><a href="${esc(a.reviewUrl)}" style="display:inline-block;background:#295BFF;color:#fff;padding:12px 18px;border-radius:12px;text-decoration:none;font-weight:600">Open in admin</a></p>
      </div></div></body></html>`,
    text: `${SUBJECT[a.kind]}: ${a.summary}\n${text}\nOpen in admin: ${a.reviewUrl}`,
  };
}

// Sends the alert to the admin address. If no admin address is set, nothing is sent and nothing breaks.
export async function alertAdmin(env: EmailEnv & { ADMIN_NOTIFY_EMAIL?: string }, alert: AdminAlert): Promise<void> {
  if (!env.ADMIN_NOTIFY_EMAIL) return;
  await notify(env, env.ADMIN_NOTIFY_EMAIL, adminAlertMessage(alert));
}
