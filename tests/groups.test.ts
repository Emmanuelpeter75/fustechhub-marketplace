import { describe, expect, it } from 'vitest';
import { groupListings } from '../src/lib/groups';

// Small made-up items, only to test the grouping rules.
const items = [
  { id: 'a', type: 'physical', categorySlug: 'food' },
  { id: 'b', type: 'physical', categorySlug: 'food' },
  { id: 'c', type: 'physical', categorySlug: 'books' },
  { id: 'd', type: 'digital', categorySlug: null },
  { id: 'e', type: 'course', categorySlug: null },
];

describe('groupListings', () => {
  const groups = groupListings(items);

  it('puts every item in exactly one group', () => {
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(items.length);
  });
  it('orders physical categories first, then digital and courses', () => {
    const keys = groups.map((g) => g.key);
    expect(keys.indexOf('food')).toBeLessThan(keys.indexOf('digital'));
    expect(keys.indexOf('digital')).toBeLessThan(keys.indexOf('course'));
  });
  it('leaves out empty groups', () => {
    expect(groups.every((g) => g.items.length > 0)).toBe(true);
    expect(groups.find((g) => g.key === 'electronics')).toBeUndefined();
  });
  it('each group links to show only that group', () => {
    expect(groups.find((g) => g.key === 'food')?.href).toBe('/shop?cat=food');
    expect(groups.find((g) => g.key === 'digital')?.href).toBe('/shop?type=digital');
  });
});
