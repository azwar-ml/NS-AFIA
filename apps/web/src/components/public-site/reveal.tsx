'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Fades and lifts each `[data-reveal]` section into place the first time it scrolls into view.
 * Sections stay visible without JavaScript, when the visitor prefers reduced motion, and when they are
 * already on screen as the page opens.
 */
export function RevealOnScroll() {
  const path = usePathname();
  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.reveal = 'in';
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    for (const section of document.querySelectorAll<HTMLElement>('[data-reveal]')) {
      const state = section.dataset.reveal;
      if (state === 'wait' || state === 'in' || section.getBoundingClientRect().top < window.innerHeight) continue;
      section.dataset.reveal = 'wait';
      observer.observe(section);
    }
    return () => {
      observer.disconnect();
      // A section still waiting when the page changes must not stay hidden.
      for (const section of document.querySelectorAll<HTMLElement>('[data-reveal=wait]')) section.dataset.reveal = 'in';
    };
  }, [path]);
  return null;
}
