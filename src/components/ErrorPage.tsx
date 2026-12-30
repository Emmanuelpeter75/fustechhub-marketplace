import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';

export type ErrorVariant = 'not-found' | 'unauthorized' | 'server' | 'unexpected';

interface ErrorPageProps {
  variant?: ErrorVariant;
  title?: string;
  message?: string;
  children?: ReactNode;
}

const DEFAULTS: Record<ErrorVariant, { icon: string; title: string; message: string }> = {
  'not-found': {
    icon: 'explore_off',
    title: "We couldn't find that page",
    message: 'The link may be out of date, or the content may have been removed.',
  },
  unauthorized: {
    icon: 'lock',
    title: 'Please sign in to continue',
    message: 'You need to be signed in to access this page.',
  },
  server: {
    icon: 'cloud_off',
    title: 'Something went wrong',
    message: 'Our server hit an unexpected problem. Please try again in a moment.',
  },
  unexpected: {
    icon: 'bug_report',
    title: 'Something went wrong',
    message: 'An unexpected error occurred. Please try again.',
  },
};

export function ErrorPage({ variant = 'unexpected', title, message, children }: ErrorPageProps) {
  const d = DEFAULTS[variant];
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-surface-low">
        <Icon name={d.icon} className="text-[32px] text-on-surface-variant" />
      </span>
      <div className="space-y-1">
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">{title ?? d.title}</h1>
        <p className="text-on-surface-variant">{message ?? d.message}</p>
        {children}
      </div>
      <div className="flex w-full flex-col gap-2">
        <Link to="/" className="btn-primary w-full">Back to Home</Link>
        <button
          type="button"
          onClick={() => window.history.back()}
          className="btn-secondary w-full"
        >
          Go back
        </button>
      </div>
    </div>
  );
}
