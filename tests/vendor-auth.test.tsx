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
  it('offers the physical categories as the line of business', () => {
    const html = render('/vendor/register');
    expect(html).toContain('Create vendor account');
    expect(html).toContain('Food &amp; Grocery');
    expect(html).toContain('Other Essentials');
    expect(html).not.toContain('Digital Products');
  });
});
