import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBlock, LoadingBlock } from '../components/DataState';
import { postJson, useApi, type ApiState } from '../lib/api';

interface Application {
  id: string;
  kind: 'student' | 'business';
  storeName: string;
  slug: string;
  ownerName: string | null;
  location: string | null;
  whatsapp: string;
  description: string | null;
  status: string;
  createdAt: string;
  email: string;
  lineOfBusiness: string | null;
}

// Approval queue. Nothing a seller submits can list products until it is approved here.
export default function AdminApplicationsPage() {
  const req: ApiState<{ applications: Application[] }> = useApi<{ applications: Application[] }>('/api/admin/applications?status=pending');
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  async function decide(id: string, decision: 'approve' | 'reject', why?: string) {
    setMessage(null);
    const res = await postJson(`/api/admin/vendors/${encodeURIComponent(id)}/decision`, { decision, reason: why });
    if (!res.ok) return setMessage(res.data.error ?? 'Could not save the decision.');
    setRejecting(null);
    setReason('');
    setMessage(decision === 'approve' ? 'Approved. The seller can now list products.' : 'Rejected. The seller will see your reason.');
    req.reload();
  }

  if (req.loading) return <LoadingBlock />;
  if (req.notFound || (req.error && !req.data)) {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <p className="text-on-surface-variant">Admin sign-in is required to see applications.</p>
        <Link to="/admin/login" className="btn-primary">Admin sign-in</Link>
      </div>
    );
  }
  if (req.error) return <ErrorBlock />;

  const apps = req.data?.applications ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Pending approval</h1>
        <p className="text-on-surface-variant">Review every new seller before they can list products.</p>
      </header>
      {message && <p role="status" className="rounded-md bg-sky-tint p-3 text-sm text-navy-deep">{message}</p>}

      {apps.length === 0 ? (
        <p className="card p-6 text-on-surface-variant">Nothing waiting for review.</p>
      ) : (
        <ul className="space-y-4">
          {apps.map((a) => (
            <li key={a.id} className="card space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-headline text-[18px] font-semibold">{a.storeName}</p>
                <span className="rounded-full bg-sky-tint px-3 py-1 text-xs font-semibold">{a.kind === 'student' ? 'Student seller' : 'Business vendor'}</span>
              </div>
              <dl className="grid gap-1 text-sm sm:grid-cols-2">
                <div><dt className="inline text-on-surface-variant">Owner: </dt><dd className="inline">{a.ownerName ?? '-'}</dd></div>
                <div><dt className="inline text-on-surface-variant">Email: </dt><dd className="inline">{a.email}</dd></div>
                <div><dt className="inline text-on-surface-variant">WhatsApp: </dt><dd className="inline">{a.whatsapp}</dd></div>
                <div><dt className="inline text-on-surface-variant">Location: </dt><dd className="inline">{a.location ?? 'Not required for students'}</dd></div>
                <div><dt className="inline text-on-surface-variant">Line of business: </dt><dd className="inline">{a.lineOfBusiness ?? '-'}</dd></div>
                <div><dt className="inline text-on-surface-variant">Applied: </dt><dd className="inline">{a.createdAt.slice(0, 10)}</dd></div>
              </dl>
              {a.description && <p className="text-sm text-on-surface-variant">{a.description}</p>}

              {rejecting === a.id ? (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold">
                    Reason (shown to the seller)
                    <textarea className="field mt-1" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-primary bg-error hover:bg-error" disabled={reason.trim().length < 3} onClick={() => decide(a.id, 'reject', reason)}>Confirm rejection</button>
                    <button type="button" className="btn-secondary" onClick={() => setRejecting(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-primary" onClick={() => decide(a.id, 'approve')}>Approve</button>
                  <button type="button" className="btn-secondary" onClick={() => setRejecting(a.id)}>Reject</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
