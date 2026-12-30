// Email wording is a draft for review. Every value is escaped before it goes into HTML.

export function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Served from the live site once deployed. A 404 here just means a broken image icon, nothing else breaks.
const LOGO_URL = 'https://market.fustechhub.com.ng/logo.png';

function shell(title: string, bodyHtml: string): string {
  return `<!doctype html><html><body style="margin:0;background:#EEF1F6;font-family:Arial,sans-serif;color:#1B1B1E">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#0E1726;color:#fff;padding:18px 20px;border-radius:12px 12px 0 0;display:flex;align-items:center;gap:10px">
<img src="${LOGO_URL}" width="28" height="28" alt="" style="border-radius:6px;display:block" />
<span style="font-weight:600;font-size:15px">FUSTECHHub Marketplace</span>
</div>
<div style="background:#fff;border:1px solid #C4C6CF;border-top:3px solid #295BFF;border-radius:0 0 16px 16px;padding:24px">
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>${bodyHtml}
</div>
<p style="font-size:12px;color:#44474E;margin-top:16px">FUSTECHHub is an independent platform for FUSTECH students. It is not an official university website. FUSTECHHub does not process payments.</p>
</div></body></html>`;
}

export function passwordResetEmail(resetUrl: string): { subject: string; html: string; text: string } {
  return {
    subject: 'Reset your FUSTECHHub Marketplace password',
    html: shell(
      'Reset your password',
      `<p>We received a request to reset your password. This link works for 30 minutes.</p>
       <p><a href="${esc(resetUrl)}" style="display:inline-block;background:#295BFF;color:#fff;padding:12px 18px;border-radius:12px;text-decoration:none;font-weight:600">Reset password</a></p>
       <p style="font-size:13px;color:#44474E">If you did not ask for this, you can ignore this email.</p>`,
    ),
    text: `Reset your password (valid for 30 minutes): ${resetUrl}\nIf you did not ask for this, ignore this email.`,
  };
}

export function applicationDecisionEmail(input: {
  name: string;
  approved: boolean;
  reason?: string;
}): { subject: string; html: string; text: string } {
  const name = esc(input.name);
  if (input.approved) {
    return {
      subject: 'Your Student Vendor application was approved',
      html: shell('Application approved', `<p>Hi ${name}, your Student Vendor application is approved. You can now add listings from your dashboard.</p>`),
      text: `Hi ${input.name}, your Student Vendor application is approved. You can now add listings from your dashboard.`,
    };
  }
  const reason = input.reason ? esc(input.reason) : 'Please review your application and resubmit.';
  return {
    subject: 'Action needed on your Student Vendor application',
    html: shell('Application not approved yet', `<p>Hi ${name}, your application needs changes.</p><p><strong>Reason:</strong> ${reason}</p><p>You can edit and resubmit it from your dashboard.</p>`),
    text: `Hi ${input.name}, your application needs changes. Reason: ${input.reason ?? 'Please review and resubmit.'} You can edit and resubmit it from your dashboard.`,
  };
}

export function listingDecisionEmail(input: {
  title: string;
  approved: boolean;
  reason?: string;
}): { subject: string; html: string; text: string } {
  const title = esc(input.title);
  if (input.approved) {
    return {
      subject: `Your listing is live: ${input.title}`,
      html: shell('Listing approved', `<p>"${title}" is now visible on the marketplace.</p>`),
      text: `"${input.title}" is now visible on the marketplace.`,
    };
  }
  const reason = input.reason ? esc(input.reason) : 'Please update the listing and submit it again.';
  return {
    subject: `Listing not approved: ${input.title}`,
    html: shell('Listing not approved', `<p>"${title}" was not approved.</p><p><strong>Reason:</strong> ${reason}</p>`),
    text: `"${input.title}" was not approved. Reason: ${input.reason ?? 'Please update and resubmit.'}`,
  };
}

export function verifyEmailEmail(input: { name: string; verifyUrl: string }): { subject: string; html: string; text: string } {
  const name = esc(input.name);
  return {
    subject: 'Confirm your email for FUSTECHHub Marketplace',
    html: shell(
      'Confirm your email',
      `<p>Hi ${name}, please confirm this email address to finish setting up your vendor account. This link works for 24 hours.</p>
       <p><a href="${esc(input.verifyUrl)}" style="display:inline-block;background:#295BFF;color:#fff;padding:12px 18px;border-radius:12px;text-decoration:none;font-weight:600">Confirm email</a></p>
       <p style="font-size:13px;color:#44474E">Our team reviews your account only after this is confirmed.</p>`,
    ),
    text: `Confirm your email (valid for 24 hours): ${input.verifyUrl}\nOur team reviews your account only after this is confirmed.`,
  };
}
