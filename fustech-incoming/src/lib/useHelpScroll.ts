import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Drives Help & Support navigation behaviour:
 *  - Tracks which main section is currently in view (scroll spy) for the sidebar/dropdown
 *    active highlight.
 *  - On navigation (link click, back/forward, or page load with a hash), scrolls the
 *    target section into view and briefly emphasizes it so the user can identify it.
 *  - Relies on `scroll-mt` on the section elements to offset the sticky header.
 *
 * Returns the active section id and the id currently being highlighted.
 */
export function useHelpScroll(mainSectionIds: string[]): { activeId: string; highlightId: string | null } {
  const [activeId, setActiveId] = useState<string>(mainSectionIds[0] ?? '');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const location = useLocation();

  // Scroll spy: highlight the section crossing the upper part of the viewport.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) {
          const top = [...visible].sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
          if (top.target.id) setActiveId(top.target.id);
        }
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 },
    );
    const els = mainSectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [mainSectionIds]);

  // Hash navigation: scroll to target + emphasize. Runs on mount, on link clicks,
  // and on back/forward (location.key changes for every navigation).
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    const el = document.getElementById(hash);
    if (!el) return;

    setHighlightId(hash);
    const clear = window.setTimeout(() => setHighlightId(null), 2200);

    // Use the next frame so layout is ready before scrolling.
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    return () => window.clearTimeout(clear);
  }, [location.key, location.hash]);

  return { activeId, highlightId };
}
