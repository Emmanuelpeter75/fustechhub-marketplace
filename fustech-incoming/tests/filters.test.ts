import { describe, expect, it } from 'vitest';
import { applyFilterPatch, filtersToParams, parseFilters } from '../src/lib/filters';

describe('parseFilters', () => {
  it('falls back to defaults for unknown values', () => {
    const f = parseFilters(new URLSearchParams('vendor=hacker&price=free&sort=random'));
    expect(f.vendor).toBe('all');
    expect(f.price).toBe('any');
    expect(f.sort).toBe('newest');
  });
  it('ignores a category when the type is digital or course', () => {
    expect(parseFilters(new URLSearchParams('cat=food&type=digital')).cat).toBe('all');
    expect(parseFilters(new URLSearchParams('cat=food&type=course')).cat).toBe('all');
    expect(parseFilters(new URLSearchParams('cat=food&type=physical')).cat).toBe('food');
  });
  it('round-trips through the URL', () => {
    const f = parseFilters(new URLSearchParams('cat=food&vendor=business&price=under-5000&sort=price-asc'));
    expect(parseFilters(filtersToParams(f))).toEqual(f);
  });
});

describe('applyFilterPatch', () => {
  it('clears the category when switching to digital products', () => {
    const current = parseFilters(new URLSearchParams('cat=food'));
    const params = applyFilterPatch(current, { type: 'digital' });
    expect(params.get('cat')).toBeNull();
    expect(params.get('type')).toBe('digital');
  });
});
