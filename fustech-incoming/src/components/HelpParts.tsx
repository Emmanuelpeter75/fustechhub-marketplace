import type { ReactNode } from 'react';
import { Icon } from './Icon';

/**
 * A Help & Support section wrapper. Renders a stable, semantic id, offsets itself from
 * the sticky header via scroll-mt, and briefly emphasizes itself when it is the target
 * of a hash navigation.
 */
export function HelpSection({
  id,
  eyebrow,
  heading,
  intro,
  icon,
  highlight,
  children,
}: {
  id: string;
  eyebrow?: string;
  heading: string;
  intro?: ReactNode;
  icon?: string;
  highlight?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={`scroll-mt-28 border-t border-outline-variant/60 pt-8 first:border-t-0 first:pt-0 ${
        highlight ? 'rounded-2xl bg-sky-tint ring-2 ring-electric-blue/40 transition-all duration-700' : ''
      }`}
    >
      <div className="mb-5">
        {eyebrow && (
          <p className="mb-1 font-label text-label-sm font-semibold uppercase tracking-wide text-electric-blue">{eyebrow}</p>
        )}
        <h2 id={`${id}-heading`} className="flex items-center gap-2 font-headline text-[22px] font-semibold md:text-[24px]">
          {icon && <Icon name={icon} className="text-[24px] text-electric-blue" />}
          {heading}
        </h2>
        {intro && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-on-surface-variant">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

/** A compact card with an icon chip, title and body text. */
export function InfoCard({
  icon,
  title,
  children,
  tone = 'default',
}: {
  icon: string;
  title: string;
  children: ReactNode;
  tone?: 'default' | 'success' | 'warning';
}) {
  const toneClass =
    tone === 'success'
      ? 'bg-success-tint text-success'
      : tone === 'warning'
        ? 'bg-warning-tint text-warning'
        : 'bg-sky-tint text-electric-blue';
  return (
    <div className="card p-5">
      <div className="mb-2 flex items-center gap-2">
        <span className={`grid h-7 w-7 place-items-center rounded-lg ${toneClass}`}>
          <Icon name={icon} className="text-[18px] leading-none" />
        </span>
        <h3 className="font-headline text-[15px] font-semibold">{title}</h3>
      </div>
      <div className="text-sm leading-relaxed text-on-surface-variant">{children}</div>
    </div>
  );
}

/**
 * Two side-by-side boxes that visually distinguish what the Marketplace does from what
 * it does not do. Stacks on mobile.
 */
export function DoesBox({
  does,
  doesNot,
}: {
  does: string[];
  doesNot: string[];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-outline-variant bg-success-tint px-4 py-2">
          <Icon name="check_circle" className="text-[18px] text-success" />
          <span className="font-label text-label-md font-semibold text-success">The Marketplace does</span>
        </div>
        <ul className="space-y-2 p-4 text-sm leading-relaxed text-on-surface-variant">
          {does.map((item, i) => (
            <li key={i} className="flex gap-2">
              <Icon name="check" className="mt-0.5 text-[16px] text-success" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-outline-variant bg-error-container px-4 py-2">
          <Icon name="cancel" className="text-[18px] text-error" />
          <span className="font-label text-label-md font-semibold text-error">The Marketplace does not</span>
        </div>
        <ul className="space-y-2 p-4 text-sm leading-relaxed text-on-surface-variant">
          {doesNot.map((item, i) => (
            <li key={i} className="flex gap-2">
              <Icon name="close" className="mt-0.5 text-[16px] text-error" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A numbered step list for guides. */
export function StepList({ steps }: { steps: { title: string; body?: string }[] }) {
  return (
    <ol className="space-y-4">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-electric-blue font-label text-label-md font-bold text-white">
            {i + 1}
          </span>
          <div>
            <p className="font-headline text-[15px] font-semibold">{step.title}</p>
            {step.body && <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">{step.body}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A soft callout note for important clarifications. */
export function Callout({
  icon = 'info',
  tone = 'info',
  children,
}: {
  icon?: string;
  tone?: 'info' | 'warning' | 'success';
  children: ReactNode;
}) {
  const toneClass =
    tone === 'warning'
      ? 'border-warning/30 bg-warning-tint text-warning'
      : tone === 'success'
        ? 'border-success/30 bg-success-tint text-success'
        : 'border-electric-blue/30 bg-sky-tint text-electric-blue';
  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${toneClass}`}>
      <Icon name={icon} className="mt-0.5 text-[18px] leading-none shrink-0" />
      <div className="text-sm leading-relaxed text-on-surface">{children}</div>
    </div>
  );
}

/** A simple bulleted list with consistent styling. */
export function BulletList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="space-y-2 text-sm leading-relaxed text-on-surface-variant">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2">
          <Icon name="circle" className="mt-1 text-[10px] text-electric-blue" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
