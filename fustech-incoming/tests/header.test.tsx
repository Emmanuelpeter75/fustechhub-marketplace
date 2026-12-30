import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';

function render(path: string) {
  return renderToString(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

describe('header and hero', () => {
  it('header shows the profile icon to visitors, sends them to sign in, and has no Sell button', () => {
    const html = render('/');
    expect(html).toContain('aria-label="Sign in"');
    expect(html).toContain('href="/login"');
    expect(html).not.toContain('>Sell<');
    expect(html).not.toContain('>Dashboard<');
  });
  it('hero keeps Sell on FUSTECHHub and drops the sign-in button', () => {
    const html = render('/');
    expect(html).toContain('Sell on FUSTECHHub');
    expect(html).not.toContain('Sign in / Dashboard');
  });
  it('sign-in page offers buyer and seller', () => {
    const html = render('/login');
    expect(html).toContain('Sign in as a buyer');
    expect(html).toContain('Sign in as a seller');
    expect(html).not.toContain('Sign in as vendor');
  });
  it('buyer sign-in is FUSTECHHub only', () => {
    const html = render('/login/buyer');
    expect(html).toContain('Sign in with FUSTECHHub');
    expect(html).not.toContain('Create vendor account');
  });
  it('seller sign-in offers student seller and vendor, with student selected by default', () => {
    const html = render('/login/seller');
    expect(html).toContain('Student seller');
    expect(html).toContain('Vendor');
    // The student tab is the default choice, so the empty "pick one" state is gone.
    expect(html).not.toContain('Pick one above to continue');
  });
});
