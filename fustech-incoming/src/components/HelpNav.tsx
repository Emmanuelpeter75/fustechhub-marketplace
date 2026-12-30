import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { HELP_SECTIONS, helpHref } from '../lib/helpSections';

/** Desktop: a compact, sticky sidebar listing every Help & Support section. */
export function HelpSidebar({ activeId }: { activeId: string }) {
  return (
    <nav aria-label="Help sections" className="sticky top-24 hidden lg:block">
      <p className="mb-3 px-2 font-label text-label-sm font-semibold uppercase tracking-wide text-on-surface-variant">
        On this page
      </p>
      <ul className="space-y-1 border-l border-outline-variant">
        {HELP_SECTIONS.map((section) => {
          const isActive = section.id === activeId;
          return (
            <li key={section.id}>
              <Link
                to={helpHref(section.id)}
                aria-current={isActive ? 'true' : undefined}
                className={`-ml-px flex items-center gap-2 border-l-2 py-1.5 pl-3 text-sm transition-colors duration-[120ms] ${
                  isActive
                    ? 'border-electric-blue font-semibold text-electric-blue'
                    : 'border-transparent text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Icon name={section.icon} className="text-[16px] leading-none" />
                {section.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Mobile / PWA: a compact expandable selector that navigates to a section. */
export function HelpDropdown({ activeId }: { activeId: string }) {
  const [open, setOpen] = useState(false);
  const active = HELP_SECTIONS.find((s) => s.id === activeId);

  return (
    <div className="relative lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="btn-secondary w-full justify-between"
      >
        <span className="flex items-center gap-2 truncate">
          <Icon name="menu" className="text-[18px] leading-none" />
          <span className="truncate">
            {open ? 'Select a section' : active ? active.label : 'Navigate to a section'}
          </span>
        </span>
        <Icon name={open ? 'expand_less' : 'expand_more'} className="text-[20px] leading-none" />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close section navigation"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setOpen(false)}
            tabIndex={-1}
          />
          <ul
            role="listbox"
            aria-label="Help sections"
            className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-outline-variant bg-surface-lowest shadow-lg"
          >
            {HELP_SECTIONS.map((section) => {
              const isActive = section.id === activeId;
              return (
                <li key={section.id} role="option" aria-selected={isActive}>
                  <Link
                    to={helpHref(section.id)}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-2 px-4 py-3 text-sm ${
                      isActive ? 'bg-sky-tint font-semibold text-electric-blue' : 'text-on-surface hover:bg-surface-low'
                    }`}
                  >
                    <Icon name={section.icon} className="text-[18px] leading-none" />
                    {section.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
