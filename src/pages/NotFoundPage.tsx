import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';

export default function NotFoundPage() {
  return (
    <EmptyState
      icon="explore_off"
      title="We couldn't find that page"
      body="The link may be out of date, or the listing may have been removed."
      action={<Link to="/" className="btn-primary">Back to Home</Link>}
    />
  );
}
