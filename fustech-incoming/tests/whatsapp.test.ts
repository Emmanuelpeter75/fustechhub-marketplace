import { describe, expect, it } from 'vitest';
import { isValidNigerianWhatsApp, makeReference, orderMessage, whatsappLink } from '../src/lib/whatsapp';

describe('whatsappLink', () => {
  it('strips formatting from the number and encodes the message', () => {
    const url = whatsappLink('+234 800-000-0001', 'Hi there & welcome');
    expect(url).toBe('https://wa.me/2348000000001?text=Hi%20there%20%26%20welcome');
  });
});

describe('orderMessage', () => {
  it('includes the item, price, product ID and reference', () => {
    const text = orderMessage({
      vendorName: 'Crafted by Emmanuel',
      title: 'Heavyweight Campus Tote',
      price: '₦4,500',
      productId: 'heavyweight-campus-tote',
      reference: 'FTH-2026-1234',
    });
    expect(text).toContain('Item: Heavyweight Campus Tote');
    expect(text).toContain('Price: ₦4,500');
    expect(text).toContain('Product ID: heavyweight-campus-tote');
    expect(text).toContain('Reference: FTH-2026-1234');
  });
});

describe('makeReference', () => {
  it('uses the FTH-year-four-digit format', () => {
    expect(makeReference(new Date('2026-12-24'))).toMatch(/^FTH-2026-\d{4}$/);
  });
});

describe('isValidNigerianWhatsApp', () => {
  it('accepts local and international Nigerian numbers', () => {
    expect(isValidNigerianWhatsApp('0803 000 0000')).toBe(true);
    expect(isValidNigerianWhatsApp('+2348030000000')).toBe(true);
    expect(isValidNigerianWhatsApp('08031234567')).toBe(true);
  });
  it('rejects numbers that are too short, non-Nigerian, or empty', () => {
    expect(isValidNigerianWhatsApp('12345')).toBe(false);
    expect(isValidNigerianWhatsApp('+14155552671')).toBe(false);
    expect(isValidNigerianWhatsApp('')).toBe(false);
    expect(isValidNigerianWhatsApp('080')).toBe(false);
  });
});
