import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';

function render(path: string) {
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('sign-in pages', () => {
  it('the profile entry point asks buyer or seller', () => {
    const html = render('/login');
    expect(html).toContain('Sign in as a buyer');
    expect(html).toContain('Sign in as a seller');
  });
  it('the seller page lets a seller choose student or vendor, with student selected by default', () => {
    const html = render('/login/seller');
    expect(html).toContain('Student seller');
    expect(html).toContain('Vendor');
    // Student is the default tab; the empty "pick one" state is gone.
    expect(html).not.toContain('Pick one above to continue');
  });
});

describe('vendor sign-up page', () => {
  it('Step 1 collects the account only and explains the two steps', () => {
    const html = render('/vendor/register');
    expect(html).toContain('Create vendor account');
    // Step 1 is account creation; business details (categories) are collected in Step 2.
    expect(html).toContain('Step 1 of 2');
    expect(html).toContain('Full name');
    expect(html).toContain('Confirm password');
    expect(html).not.toContain('Food &amp; Grocery');
    expect(html).not.toContain('Line of business');
  });
});
