import { Navigate } from 'react-router-dom';
import { LoadingBlock } from '../components/DataState';
import { useSession } from '../lib/session';
import StudentDashboardPage from './StudentDashboardPage';
import VendorDashboardPage from './VendorDashboardPage';

// One Dashboard entry point: students go to the student dashboard, vendors to the vendor dashboard.
export default function DashboardPage() {
  const { loading, session } = useSession();
  if (loading) return <LoadingBlock />;
  if (!session) return <Navigate to="/login" replace />;
  if (session.role === 'student') return <StudentDashboardPage />;
  if (session.role === 'vendor') return <VendorDashboardPage />;
  if (session.role === 'admin') return <Navigate to="/admin" replace />;
  return <Navigate to="/account" replace />;
}
