import { describe, expect, it } from 'vitest';
import { adminAlertMessage } from '../server/email/admin-alerts';

describe('admin alerts', () => {
  it('names the kind of account or product in the subject', () => {
    const m = adminAlertMessage({ kind: 'seller', summary: 'Tunde Store', lines: [['Store', 'Tunde Store']], reviewUrl: 'https://x/admin' });
    expect(m.subject).toContain('New student seller waiting for approval');
    expect(m.subject).toContain('Tunde Store');
  });
  it('escapes the details in the HTML', () => {
    const m = adminAlertMessage({ kind: 'listing', summary: '<b>x</b>', lines: [['Product', '<img src=x>']], reviewUrl: 'https://x/admin' });
    expect(m.html).not.toContain('<img src=x>');
  });
  it('links to the review page', () => {
    const m = adminAlertMessage({ kind: 'vendor', summary: 'Shop', lines: [], reviewUrl: 'https://market.example/admin?section=applications' });
    expect(m.text).toContain('https://market.example/admin?section=applications');
  });
});
