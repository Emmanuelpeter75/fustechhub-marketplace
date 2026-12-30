import { useId, useState } from 'react';
import { Icon } from './Icon';

interface AccordionItem {
  id?: string;
  question: string;
  answer: React.ReactNode;
}

interface AccordionProps {
  items: AccordionItem[];
  /** When true, allow more than one item to be open at once. */
  multiple?: boolean;
  /** Initially open item index(es). */
  defaultOpen?: number[];
}

/**
 * A lightweight, accessible accordion built on native <details>/<summary> semantics
 * but styled to match the marketplace. Renders real, focusable controls so it works
 * with keyboard and screen readers. Each item can carry a stable id so it can be
 * linked to from elsewhere.
 */
export function Accordion({ items, multiple = false, defaultOpen = [] }: AccordionProps) {
  const [open, setOpen] = useState<Set<number>>(() => new Set(defaultOpen));
  const baseId = useId();

  function toggle(index: number) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        if (!multiple) next.clear();
        next.add(index);
      }
      return next;
    });
  }

  return (
    <div className="card divide-y divide-outline-variant">
      {items.map((item, index) => {
        const isOpen = open.has(index);
        return (
          <div key={item.id ?? index} id={item.id} className="scroll-mt-28">
            <div className="flex items-start gap-3 px-5 py-4">
              <button
                type="button"
                onClick={() => toggle(index)}
                aria-expanded={isOpen}
                aria-controls={`${baseId}-panel-${index}`}
                id={`${baseId}-trigger-${index}`}
                className="flex flex-1 items-start gap-3 text-left"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors duration-[120ms] ${
                    isOpen ? 'border-electric-blue bg-sky-tint text-electric-blue' : 'border-outline-variant text-on-surface-variant'
                  }`}
                >
                  <Icon name="add" className="text-[18px] leading-none" />
                </span>
                <span className="font-headline text-[15px] font-semibold text-on-surface">{item.question}</span>
              </button>
              <button
                type="button"
                onClick={() => toggle(index)}
                aria-label={isOpen ? 'Collapse' : 'Expand'}
                aria-controls={`${baseId}-panel-${index}`}
                aria-expanded={isOpen}
                className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-on-surface-variant transition-transform duration-[120ms] hover:bg-surface-low"
              >
                <Icon name="expand_more" className={`text-[20px] leading-none transition-transform duration-[120ms] ${isOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
            <div
              id={`${baseId}-panel-${index}`}
              role="region"
              aria-labelledby={`${baseId}-trigger-${index}`}
              hidden={!isOpen}
              className="px-5 pb-4 pl-[46px]"
            >
              <div className="border-l-2 border-outline-variant/60 pl-4 text-sm leading-relaxed text-on-surface-variant">
                {item.answer}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
