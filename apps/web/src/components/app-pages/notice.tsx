import type { ReactNode } from 'react';
import { CheckCircle2, Info } from 'lucide-react';

/** A calm one-line message under a form or a table. "done" confirms a change; "info" explains a refusal. */
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'done'; children: ReactNode }) {
  return <p className="ap-notice" data-tone={tone} role="status" aria-live="polite">
    {tone === 'done' ? <CheckCircle2 size={18} aria-hidden="true"/> : <Info size={18} aria-hidden="true"/>}
    <span>{children}</span>
  </p>;
}
