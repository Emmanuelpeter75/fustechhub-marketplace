import { useState } from 'react';
import { Icon } from './Icon';

// Records the order on the server. The seller gets an email with the private order link,
// and WhatsApp opens with the message filled in.
export function OrderButton({
  listingId,
  type,
  phone,
  className = '',
}: {
  listingId: string;
  type: 'physical' | 'digital' | 'course';
  phone: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = type === 'digital' ? 'Get This Digital Product' : type === 'course' ? 'Enrol / Get Course' : 'Order on WhatsApp';

  async function order() {
    setError(null);
    if (phone.replace(/\D/g, '').length < 10) return setError('Enter the phone number you use on WhatsApp.');
    setBusy(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ listingId, buyerPhone: phone }),
      });
      const json = (await res.json().catch(() => ({}))) as { whatsappUrl?: string; error?: string };
      if (res.status === 401) {
        window.location.href = '/login/buyer';
        return;
      }
      if (!res.ok || !json.whatsappUrl) return setError(json.error ?? 'We could not place your order. Please try again.');
      window.open(json.whatsappUrl, '_blank', 'noopener,noreferrer');
    } catch {
      setError('We could not reach the marketplace. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <button type="button" className="btn-primary w-full" onClick={order} disabled={busy}>
        <Icon name="chat" className="text-[18px]" />
        {busy ? 'Placing order...' : label}
      </button>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </div>
  );
}
