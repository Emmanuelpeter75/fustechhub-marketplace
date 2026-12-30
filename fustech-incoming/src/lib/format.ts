// Nigerian Naira with comma separators, e.g. ₦28,500.
export function formatNaira(amount: number): string {
  const whole = Math.round(amount).toString();
  return `₦${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}
