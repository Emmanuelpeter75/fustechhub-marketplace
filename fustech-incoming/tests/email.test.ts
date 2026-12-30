import { describe, expect, it, vi } from 'vitest';
import { sendEmail } from '../server/email/resend';
import { esc, listingDecisionEmail, passwordResetEmail } from '../server/email/templates';

const base = { EMAIL_FROM: 'FUSTECHHub Marketplace <onboarding@resend.dev>' };
const msg = { to: 'student@example.com', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' };

describe('sendEmail', () => {
  it('does not send and does not throw when no API key is set', async () => {
    const fetchSpy = vi.fn();
    const result = await sendEmail(base, msg, fetchSpy as unknown as typeof fetch);
    expect(result.sent).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('posts to Resend with bearer auth and the expected body', async () => {
    const fetchSpy = vi.fn(async () => new Response(JSON.stringify({ id: 'em_123' }), { status: 200 }));
    const result = await sendEmail({ ...base, RESEND_API_KEY: 're_test_key', EMAIL_REPLY_TO: 'help@example.com' }, msg, fetchSpy as unknown as typeof fetch);
    expect(result).toEqual({ sent: true, id: 'em_123' });
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer re_test_key');
    const body = JSON.parse(String(init.body));
    expect(body.to).toEqual(['student@example.com']);
    expect(body.reply_to).toBe('help@example.com');
  });

  it('reports provider failures by status only, without the response body', async () => {
    const fetchSpy = vi.fn(async () => new Response('secret detail', { status: 422 }));
    await expect(
      sendEmail({ ...base, RESEND_API_KEY: 're_x' }, msg, fetchSpy as unknown as typeof fetch),
    ).rejects.toThrow('HTTP 422');
  });
});

describe('templates', () => {
  it('escapes user-supplied text in HTML', () => {
    expect(esc('<script>"x"&')).toBe('&lt;script&gt;&quot;x&quot;&amp;');
    const e = listingDecisionEmail({ title: '<img src=x>', approved: false, reason: '<b>bad</b>' });
    expect(e.html).not.toContain('<img src=x>');
    expect(e.html).toContain('&lt;b&gt;bad&lt;/b&gt;');
  });
  it('puts the reset link in both HTML and text', () => {
    const e = passwordResetEmail('https://market.fustechhub.com.ng/reset?t=abc');
    expect(e.html).toContain('href="https://market.fustechhub.com.ng/reset?t=abc"');
    expect(e.text).toContain('https://market.fustechhub.com.ng/reset?t=abc');
  });
});
