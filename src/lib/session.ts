import { useApi } from './api';

// The signed-in user, from the server. Nothing is stored in the browser.
export type Role = 'buyer' | 'student' | 'vendor' | 'admin';

export interface SessionVendor {
  kind: 'student' | 'business';
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  storeName: string;
  slug: string;
}

export interface Session {
  role: Role;
  name: string;
  email: string;
  vendor: SessionVendor | null;
}

interface MeResponse {
  user: {
    id: string;
    role: string;
    name: string;
    email: string;
    fustechLinked: boolean;
    vendor: SessionVendor | null;
  } | null;
}

// Last known signed-in state. Kept so a temporary error doesn't make a signed-in user look signed out.
let lastKnown: { session: Session | null } | null = null;

export function useSession(): { loading: boolean; session: Session | null; reload: () => void; unavailable: boolean } {
  const req = useApi<MeResponse>('/api/me');
  if (req.data) {
    const u = req.data.user;
    const session: Session | null = u
      ? {
          // Map the raw DB role. A business_vendor with no vendor row yet (Step 1 done, Step 2
      // pending) is still a vendor account, not a buyer, so they can reach the dashboard.
      role: u.role === 'admin' ? 'admin'
        : u.role === 'business_vendor' ? 'vendor'
        : u.role === 'student_vendor' ? 'student'
        : 'buyer',
          name: u.name,
          email: u.email,
          vendor: u.vendor,
        }
      : null;
    lastKnown = { session };
    return { loading: false, session, reload: req.reload, unavailable: false };
  }
  if (req.error && lastKnown) {
    return { loading: false, session: lastKnown.session, reload: req.reload, unavailable: true };
  }
  return { loading: req.loading, session: null, reload: req.reload, unavailable: req.error };
}

export function isSeller(session: Session | null): boolean {
  return session?.role === 'student' || session?.role === 'vendor';
}

export async function signOut(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST' });
}
