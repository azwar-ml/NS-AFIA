'use client';

import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from 'react';

/**
 * A table in an article. It scrolls inside its own box, so a wide table never makes the page scroll
 * sideways. When the table does not fit, a line above it says so and the keyboard can reach the box.
 * Before the browser has measured it, the box is treated as scrollable, so nothing is out of reach.
 */
export function ScrollTable(props: ComponentPropsWithoutRef<'table'>) {
  const box = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState<boolean | null>(null);

  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    // The observer reports once when it starts, and again whenever the box or the table changes size.
    const observer = new ResizeObserver(() => setFits(element.scrollWidth <= element.clientWidth + 1));
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, []);

  if (fits) {
    return (
      <div ref={box} className="ra-table-scroll">
        <table {...props} />
      </div>
    );
  }
  return (
    <>
      {fits === false ? <span className="ra-table-hint" data-testid="table-scroll-hint">Scroll sideways to see more.</span> : null}
      <div ref={box} className="ra-table-scroll" tabIndex={0} role="region" aria-label="Table. Scroll sideways to see every column.">
        <table {...props} />
      </div>
    </>
  );
}
