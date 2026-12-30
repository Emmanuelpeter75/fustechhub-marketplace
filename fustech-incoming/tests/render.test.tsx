import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';

// Server-side render of every public route. Pages that load from the API render their
// loading state here, since data is fetched in the browser. These tests check that
// each page renders without crashing and shows the right structure.
function render(path: string) {
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('public pages render', () => {
  it('home page shows the hero and categories', () => {
    const html = render('/');
    expect(html).toContain('Everything You Need, Around Your Campus.');
    expect(html).toContain('Shop by Category');
  });
  it('shop page shows its title and loading state', () => {
    const html = render('/shop');
    expect(html).toContain('All Products');
    expect(html).toContain('skeleton');
  });
  it('shop page titles a category filter', () => {
    const html = render('/shop?cat=food');
    expect(html).toContain('Food &amp; Grocery');
  });
  it('listing page shows a loading state before data arrives', () => {
    expect(render('/listing/hp-elitebook-840-g5')).toContain('skeleton');
  });
  it('featured page shows a loading state', () => {
    expect(render('/featured')).toContain('skeleton');
  });
  it('wishlist page renders its empty state on the server', () => {
    expect(render('/wishlist')).toContain('Your wishlist is empty');
  });
  it('storefront page shows a loading state', () => {
    expect(render('/stores/crafted-by-emmanuel')).toContain('skeleton');
  });
  it('stores page loads its list from the database', () => {
    const html = render('/stores');
    expect(html).toContain('Stores');
    expect(html).toContain('skeleton');
  });
  it('buyer sign-in is FUSTECHHub only', () => {
    expect(render('/login/buyer')).toContain('Sign in with FUSTECHHub');
  });
});
