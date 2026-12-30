import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { useSession, type Session } from '../lib/session';

// Resolves the "Sell on FUSTECHHub" destination from the real auth + seller status,
// so the CTA never sends everyone to the student registration.
function sellDestination(session: Session | null): string {
  // Guest (not signed in): account-type chooser where they pick student or business vendor.
  if (!session) return '/login';

  const v = session.vendor;

  // Admin: no selling; send to the marketplace.
  if (session.role === 'admin') return '/shop';

  // Business vendor: route by application status.
  if (v && v.kind === 'business') {
    if (v.status === 'approved') return '/dashboard';       // approved -> vendor dashboard
    if (v.status === 'pending') return '/vendor';           // pending -> application/setup status
    if (v.status === 'rejected') return '/vendor/register'; // rejected -> resubmission flow
    return '/vendor'; // suspended or unknown -> vendor status page
  }

  // Existing student seller: their seller dashboard.
  if (v && v.kind === 'student') {
    if (v.status === 'approved') return '/dashboard';
    if (v.status === 'rejected') return '/dashboard';       // status + resubmission lives in the dashboard
    if (v.status === 'pending') return '/dashboard';
    return '/dashboard';
  }

  // Signed-in buyer/student with no vendor record: student seller registration.
  return '/student/register';
}

export function SellCTA() {
  const { session } = useSession();
  const to = sellDestination(session);
  return (
    <Link to={to} className="btn-secondary w-full md:w-auto">
      <Icon name="storefront" className="text-[18px]" />
      Sell on FUSTECHHub
    </Link>
  );
}
