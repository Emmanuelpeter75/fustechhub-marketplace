import type { ReactNode } from 'react';
import { Icon } from './Icon';

export function VendorBadge({ vendor, size }: { vendor: { kind: 'student' | 'business' }; size?: 'sm' }) {
  const student = vendor.kind === 'student';
  // Card grids have a fixed 24px row; the compact variant keeps the label on one line.
  // The default (detail page) keeps the original sizing.
  const compact = size === 'sm';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full ${compact ? 'px-2 py-[1px] text-[10px] leading-[16px]' : 'px-2.5 py-1 text-[12px]'} font-semibold ${
        student ? 'bg-secondary-container text-[#003351]' : 'bg-sky-tint text-navy-deep'
      }`}
    >
      <Icon name={student ? 'school' : 'verified'} className={compact ? 'text-[11px]' : 'text-[14px]'} />
      {student ? 'Student Seller' : 'Business Vendor'}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <Icon name={icon} className="text-5xl text-on-surface-variant" />
      <h2 className="font-headline text-[20px] font-semibold">{title}</h2>
      <p className="max-w-md text-on-surface-variant">{body}</p>
      {action}
    </div>
  );
}
