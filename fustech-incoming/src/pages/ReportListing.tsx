import { useState } from 'react';
import { Link } from 'react-router-dom';
import { postJson } from '../lib/api';
import { HelpIcon } from '../components/HelpIcon';
import { useSession } from '../lib/session';

const REASONS = [
  'Prohibited or unsafe item',
  'Misleading price or description',
  'Seller asked for payment outside WhatsApp',
  'Copied or stolen content',
  'Other',
];

// A small, quiet link at the bottom of a product page. Buyers must be signed in.
export default function ReportListing({ listingId }: { listingId: string }) {
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!session) {
    return <p className="text-xs text-on-surface-variant"><Link to="/login/buyer" className="underline">Sign in</Link> to report this product.</p>;
  }

  async function send() {
    setBusy(true);
    const res = await postJson(`/api/listings/${encodeURIComponent(listingId)}/report`, { reason, details });
    setBusy(false);
    setMessage(res.ok ? 'Thanks. Our team will review this.' : res.data.error ?? 'Could not send the report.');
    if (res.ok) setOpen(false);
  }

  if (!open) {
    return (
      <div>
        <button type="button" className="text-xs text-on-surface-variant underline" onClick={() => setOpen(true)}>Report this product</button>
        {message && <p role="status" className="mt-2 text-xs text-on-surface-variant">{message}</p>}
      </div>
    );
  }

  return (
    <div className="card space-y-3 p-4">
      <p className="flex items-center gap-1 text-sm font-semibold">Report this product<HelpIcon to="reporting-a-seller" label="How reporting works" /></p>
      <label className="flex items-center gap-1 block text-sm">
        Reason
        <HelpIcon to="prohibited-products" label="Prohibited products and rules" />
        <select className="field mt-1" value={reason} onChange={(e) => setReason(e.target.value)} required>
          <option value="" disabled>Choose a reason</option>
          {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        Message (optional)
        <textarea className="field mt-1" rows={2} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} />
      </label>
      <div className="flex gap-2">
        <button type="button" className="btn-primary px-3 py-2 text-sm" disabled={!reason || busy} onClick={send}>Send report</button>
        <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {message && <p role="alert" className="text-xs text-error">{message}</p>}
    </div>
  );
}
