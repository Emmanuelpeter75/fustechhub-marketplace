import { describe, expect, it } from 'vitest';
import { formatNaira } from '../src/lib/format';

describe('formatNaira', () => {
  it('adds the naira sign and comma separators', () => {
    expect(formatNaira(28500)).toBe('₦28,500');
    expect(formatNaira(310000)).toBe('₦310,000');
    expect(formatNaira(2500)).toBe('₦2,500');
  });
  it('handles zero and small amounts', () => {
    expect(formatNaira(0)).toBe('₦0');
    expect(formatNaira(950)).toBe('₦950');
  });
});
