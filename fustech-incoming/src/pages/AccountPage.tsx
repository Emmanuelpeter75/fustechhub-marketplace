import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { LoadingBlock } from '../components/DataState';
import { isSeller, signOut, useSession } from '../lib/session';

const ROLE_LABEL = { buyer: 'Buyer', student: 'Student seller', vendor: 'Business vendor', admin: 'Admin' } as const;

export default function AccountPage() {
  const { loading, session } = useSession();

  if (loading) return <LoadingBlock />;

  if (!session) {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <h1 className="font-headline text-[26px] font-semibold">You're not signed in</h1>
        <Link to="/login" className="btn-primary w-full">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-sky-tint">
          <Icon name="person" className="text-[28px] text-navy-deep" />
        </span>
        <div>
          <h1 className="font-headline text-[22px] font-semibold">{session.name || session.email}</h1>
          <p className="text-sm text-on-surface-variant">{ROLE_LABEL[session.role]}</p>
        </div>
      </header>
      <div className="card divide-y divide-outline-variant">
        <Link to="/orders" className="flex items-center gap-3 p-4 font-semibold">
          <Icon name="receipt_long" className="text-electric-blue" /> My Orders
        </Link>
        {isSeller(session) && (
          <Link to="/dashboard" className="flex items-center gap-3 p-4 font-semibold">
            <Icon name="space_dashboard" className="text-electric-blue" /> Dashboard
          </Link>
        )}
      </div>
      <button
        type="button"
        className="btn-secondary w-full"
        onClick={async () => {
          await signOut();
          window.location.href = '/';
        }}
      >
        Sign out
      </button>
    </div>
  );
}
