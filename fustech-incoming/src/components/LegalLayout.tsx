import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';

/**
 * A clean, readable layout for legal pages (Terms of Use, Privacy Policy). Keeps a
 * small header with a back link, a title, and prose content in a comfortable width.
 */
export function LegalLayout({
  title,
  eyebrow,
  icon,
  updated,
  children,
}: {
  title: string;
  eyebrow: string;
  icon: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-8">
        <Link to="/help-support" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-electric-blue hover:underline">
          <Icon name="arrow_back" className="text-[18px]" />
          Back to Help & Support
        </Link>
        <p className="mb-1 font-label text-label-sm font-semibold uppercase tracking-wide text-electric-blue">{eyebrow}</p>
        <h1 className="flex items-center gap-2 font-headline text-[26px] font-semibold md:text-[30px]">
          <Icon name={icon} className="text-[28px] text-electric-blue" />
          {title}
        </h1>
        {updated && <p className="mt-2 text-sm text-on-surface-variant">Last updated: {updated}</p>}
      </header>

      <div className="space-y-8 text-sm leading-relaxed text-on-surface-variant">{children}</div>

      <div className="mt-10 rounded-2xl border border-outline-variant bg-surface-lowest p-5">
        <p className="font-headline text-[15px] font-semibold">Questions about this page?</p>
        <p className="mt-1 text-sm text-on-surface-variant">
          Read the <Link to="/help-support" className="font-semibold text-electric-blue underline">Help & Support</Link> guide or{' '}
          <Link to="/contact" className="font-semibold text-electric-blue underline">contact the Marketplace team</Link>.
        </p>
      </div>
    </div>
  );
}

/** A numbered legal section with a heading. */
export function LegalSection({ num, title, children }: { num?: string; title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 font-headline text-[18px] font-semibold text-on-surface">
        {num && (
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-electric-blue text-xs font-bold text-white">
            {num}
          </span>
        )}
        {title}
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
