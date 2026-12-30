import type { ReactNode } from 'react';
import { Icon } from './Icon';

export function VendorBadge({ vendor, size }: { vendor: { kind: 'student' | 'business' }; size?: 'sm' }) {
  const student = vendor.kind === 'student';
  // The compact variant is used inside fixed-height product card rows; it stays on one
  // line with tight padding so it never overflows or overlaps the adjacent type tag.
  const compact = size === 'sm';
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-semibold ${
        compact
          ? 'px-1.5 py-[1px] text-[9px] leading-[15px]'
          : 'px-2.5 py-1 text-[12px]'
      } ${student ? 'bg-secondary-container text-[#003351]' : 'bg-sky-tint text-navy-deep'}`}
    >
      <Icon name={student ? 'school' : 'verified'} className={compact ? 'text-[10px]' : 'text-[14px]'} />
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
