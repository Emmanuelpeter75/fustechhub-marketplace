import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';
import StudentDashboardPage from '../src/pages/StudentDashboardPage';
import VendorDashboardPage from '../src/pages/VendorDashboardPage';

function render(path: string) {
  return renderToString(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

describe('entry points', () => {
  it('home page links to sell and sign-in', () => {
    const html = render('/');
    // The Sell CTA is now status-aware; a guest is sent to the account-type chooser.
    expect(html).toContain('Sell on FUSTECHHub');
    expect(html).toContain('href="/login"');
  });
  it('sell page separates students from business vendors', () => {
    const html = render('/sell');
    expect(html).toContain("I&#x27;m a FUSTECH student");
    expect(html).toContain('Create vendor account');
    expect(html).toContain('Go to vendor dashboard');
  });
  it('student dashboard asks for a business name and no location', () => {
    const html = renderToString(<MemoryRouter><StudentDashboardPage /></MemoryRouter>);
    expect(html).toContain('Business name');
    expect(html).toContain('No business location needed');
    expect(html).not.toContain('Business location');
  });
  it('vendor route waits for the signed-in session', () => {
    expect(render('/vendor')).toContain('skeleton');
  });
});
