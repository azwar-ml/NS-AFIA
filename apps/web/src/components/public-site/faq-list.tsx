'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent, ToggleEvent } from 'react';
import { ChevronDown } from 'lucide-react';

export type FaqItem = [question: string, answer: string];

type FaqListProps = {
  items: FaqItem[];
  /** Level of the heading that wraps each question. Use 2 where the list sits directly under the page title. */
  headingLevel?: 2 | 3;
};

/** Which question an arrow, Home or End key moves focus to, or null for any other key. */
function focusTarget(key: string, index: number, last: number): number | null {
  switch (key) {
    case 'ArrowDown':
      return Math.min(index + 1, last);
    case 'ArrowUp':
      return Math.max(index - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return null;
  }
}

/**
 * Questions and answers, one answer open at a time.
 * Built on <details name>, so it also works before the page script has loaded.
 */
export function FaqList({ items, headingLevel = 3 }: FaqListProps) {
  const groupName = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  // A visitor may open an answer before React takes over the page. Start from what is on screen.
  useEffect(() => {
    const details = Array.from(listRef.current?.querySelectorAll('details') ?? []);
    const openedEarly = details.findIndex((item) => item.open);
    if (openedEarly === -1) return;
    // A browser without <details name> may have let several open. Keep the first, as the state does.
    details.forEach((item, index) => {
      if (index !== openedEarly) item.open = false;
    });
    setOpenIndex(openedEarly);
  }, []);

  if (items.length === 0) return null;

  const Heading = headingLevel === 2 ? 'h2' : 'h3';

  function handleSummaryClick(index: number, event: MouseEvent<HTMLElement>) {
    // React opens and closes the answers, so browsers without <details name> behave the same.
    event.preventDefault();
    setOpenIndex((current) => (current === index ? null : index));
  }

  // The browser can also open or close an answer by itself: find-in-page, a link to text inside
  // an answer, or the name group closing the previous one. Follow it. Setting the value React
  // already holds renders nothing, so this cannot loop.
  function handleToggle(index: number, event: ToggleEvent<HTMLDetailsElement>) {
    const isOpen = event.currentTarget.open;
    setOpenIndex((current) => {
      if (isOpen) return index;
      return current === index ? null : current;
    });
  }

  function handleSummaryKeyDown(index: number, event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = focusTarget(event.key, index, items.length - 1);
    if (target === null) return;
    event.preventDefault();
    listRef.current?.querySelectorAll<HTMLElement>('summary')[target]?.focus();
  }

  return (
    <div className="faq-list" ref={listRef}>
      {items.map(([question, answer], index) => (
        // The visitor may have opened this before hydration, so "open" can differ from the server HTML.
        <details
          key={question}
          className="faq-item"
          name={groupName}
          open={index === openIndex}
          onToggle={(event) => handleToggle(index, event)}
          suppressHydrationWarning
        >
          <summary
            className="faq-summary"
            onClick={(event) => handleSummaryClick(index, event)}
            onKeyDown={(event) => handleSummaryKeyDown(index, event)}
          >
            <Heading className="faq-question">{question}</Heading>
            <ChevronDown className="faq-icon" size={20} aria-hidden="true" />
          </summary>
          <p className="faq-answer">{answer}</p>
        </details>
      ))}
    </div>
  );
}
