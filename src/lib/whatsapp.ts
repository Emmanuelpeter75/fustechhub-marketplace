// Orders happen on WhatsApp. FUSTECHHub never handles payment.
// The reference is generated in the browser for now; it moves to the server when orders are stored in D1.

export function makeReference(now: Date = new Date()): string {
  const digits = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `FTH-${now.getFullYear()}-${digits}`;
}

export function orderMessage(input: {
  vendorName: string;
  title: string;
  price: string;
  productId: string;
  reference: string;
}): string {
  return [
    `Hi ${input.vendorName}, I'd like to order from FUSTECHHub Marketplace.`,
    `Item: ${input.title}`,
    `Price: ${input.price}`,
    `Product ID: ${input.productId}`,
    `Reference: ${input.reference}`,
    'Is this still available?',
  ].join('\n');
}

export function whatsappLink(number: string, text: string): string {
  const digits = number.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

// Matches the server rule: a Nigerian number starting with 0 or +234, then 9 to 10 digits.
// Shared by client-side form validation so the same check runs before submission.
export function isValidNigerianWhatsApp(value: string): boolean {
  return /^(\+?234|0)\d{9,10}$/.test(value.replace(/[\s()-]/g, ''));
}
