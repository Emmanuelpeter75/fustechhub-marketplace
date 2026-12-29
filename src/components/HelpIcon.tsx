import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { helpHref } from '../lib/helpSections';

interface HelpIconProps {
  /** Stable Help & Support section id (e.g. "buyer-payment"). */
  to: string;
  /** Optional accessible label. Defaults to a generic "Help" label. */
  label?: string;
  className?: string;
}

/**
 * A small question-mark help icon that links directly to a Help & Support section.
 * Always renders a real anchor (via react-router Link) so it is keyboard accessible,
 * supports browser back navigation, and produces a bookmarkable URL with the section
 * hash. Use this everywhere a question mark / help affordance is needed.
 */
export function HelpIcon({ to, label, className = '' }: HelpIconProps) {
  return (
    <Link
      to={helpHref(to)}
      aria-label={label ? `Help: ${label}` : 'Help'}
      title={label ? `Help: ${label}` : 'Help'}
      className={`inline-grid place-items-center rounded-full text-on-surface-variant transition-colors duration-[120ms] hover:bg-sky-tint hover:text-electric-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue/40 ${className}`}
    >
      <Icon name="help" className="text-[15px] leading-none" filled />
    </Link>
  );
}
