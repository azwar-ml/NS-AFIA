/**
 * App kit: the small shared parts of the signed-in app. Styles are in ./app.css (class names start "app-").
 * The kit must sit inside <AppShell> (or any element with class "public-site"), which supplies the --site-* tokens.
 *
 * EXPORTS
 *   Layout    PageHeader({ title, description?, actions?, eyebrow? })
 *             Card({ title?, description?, action?, children, as?, className?, flush? })
 *             Grid({ columns?: 2 | 3 | 4, children })            equal columns that stack on small screens
 *             StatTile({ label, value, note? })                  value is a string the caller already formatted
 *   Labels    StatusPill({ status: 'Available' | 'Preview' | 'Planned' })
 *             Badge({ tone?: 'neutral' | 'accent' | 'danger', children })
 *   States    LoadingBlock({ label?, lines? })
 *             EmptyState({ title, text?, action? })
 *             ErrorState({ title?, text?, onRetry? })            a failure looks like a failure
 *             LockedState({ featureName, planName, text? })      "not on your plan", one link to /pricing
 *             PlannedState({ title, text? })                     for parts that are not built
 *   Tables    DataTable({ caption, hideCaption?, minWidth?, fit?, note?, children })   children = <thead> and <tbody>;
 *             the box scrolls sideways when narrow and, unless fit is set, down past 640px with a sticky header
 *             Pagination({ page, pageSize, total, onPage })      page starts at 1
 *   Controls  Button({ variant?, size?, ...button props })       variant: 'primary' | 'secondary' | 'ghost' | 'danger'
 *             LinkButton({ href, variant?, size?, children })    the same look on a Next <Link>
 *             Field({ label, hint?, error?, children })          wraps one control in a <label>
 *             TextInput, Select, Textarea                        plain controls with the app look
 *   Dialog    ConfirmDialog({ open, title, text?, confirmLabel?, cancelLabel?, onConfirm, onCancel, danger?, busy? })
 *
 * Useful classes for page CSS: app-stack (vertical gap), app-row (wrapping row), app-muted, app-small, app-num
 * (tabular numbers, right aligned in tables), app-wide-only (a table column hidden on phones), app-up / app-down (a change against the day before), app-link.
 * No emoji. Icons come from lucide-react.
 */
import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ElementType, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Clock, Inbox, Lock, RotateCw } from 'lucide-react';
import '@/styles/public-site.css';
import './app.css';

export { ConfirmDialog } from './confirm-dialog';
export type { ConfirmDialogProps } from './confirm-dialog';

export type Status = 'Available' | 'Preview' | 'Planned';
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'sm';

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');
const buttonClass = (variant: Variant = 'secondary', size: Size = 'md', extra?: string) =>
  cx('app-button', `app-button-${variant}`, size === 'sm' && 'app-button-sm', extra);

/* Layout */

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return <header className="app-page-header">
    <div className="app-page-header-text">
      {eyebrow && <p className="app-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p className="app-page-description">{description}</p>}
    </div>
    {actions && <div className="app-page-actions">{actions}</div>}
  </header>;
}

export function Card({ title, description, action, children, as: Tag = 'section', className, flush }: {
  title?: ReactNode; description?: ReactNode; action?: ReactNode; children?: ReactNode; as?: ElementType; className?: string;
  /** No padding around the body, for tables that should reach the card's edge. */
  flush?: boolean;
}) {
  return <Tag className={cx('app-card', flush && 'app-card-flush', className)}>
    {(title || action) && <div className="app-card-head">
      <div className="app-card-titles">
        {title && <h2 className="app-card-title">{title}</h2>}
        {description && <p className="app-card-description">{description}</p>}
      </div>
      {action && <div className="app-card-action">{action}</div>}
    </div>}
    <div className="app-card-body">{children}</div>
  </Tag>;
}

export function Grid({ columns = 3, children, className }: { columns?: 2 | 3 | 4; children: ReactNode; className?: string }) {
  return <div className={cx('app-grid', `app-grid-${columns}`, className)}>{children}</div>;
}

export function StatTile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return <div className="app-stat">
    <p className="app-stat-label">{label}</p>
    <p className="app-stat-value">{value}</p>
    {note && <p className="app-stat-note">{note}</p>}
  </div>;
}

/* Labels */

/** Available: works today. Preview: works, with sample or incomplete data. Planned: not built yet. */
export function StatusPill({ status }: { status: Status }) {
  return <span className="app-pill" data-status={status}>{status}</span>;
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'accent' | 'danger'; children: ReactNode }) {
  return <span className="app-badge" data-tone={tone}>{children}</span>;
}

/* States */

export function LoadingBlock({ label = 'Loading', lines = 3 }: { label?: string; lines?: number }) {
  return <div className="app-loading" role="status" aria-live="polite">
    <span className="app-visually-hidden">{label}</span>
    {Array.from({ length: Math.max(1, lines) }, (_, index) => <span key={index} className="app-skeleton" aria-hidden="true"/>)}
  </div>;
}

function State({ kind, icon, title, text, children, role }: { kind: string; icon: ReactNode; title: ReactNode; text?: ReactNode; children?: ReactNode; role?: 'alert' | 'status' }) {
  return <div className="app-state" data-kind={kind} role={role}>
    <span className="app-state-icon" aria-hidden="true">{icon}</span>
    <div className="app-state-text">
      <p className="app-state-title">{title}</p>
      {text && <p>{text}</p>}
      {children && <div className="app-state-action">{children}</div>}
    </div>
  </div>;
}

export function EmptyState({ title, text, action }: { title: string; text?: ReactNode; action?: ReactNode }) {
  return <State kind="empty" icon={<Inbox size={20}/>} title={title} text={text}>{action}</State>;
}

export function ErrorState({ title = 'This could not be loaded', text = 'The service did not answer. Nothing is shown in its place.', onRetry }: { title?: string; text?: ReactNode; onRetry?: () => void }) {
  return <State kind="error" role="alert" icon={<AlertTriangle size={20}/>} title={title} text={text}>
    {onRetry && <button type="button" className={buttonClass('secondary', 'sm')} onClick={onRetry}><RotateCw size={15} aria-hidden="true"/>Try again</button>}
  </State>;
}

/** Shown when the API says the plan does not include a feature. Calm: one link, no pressure. */
export function LockedState({ featureName, planName, text }: { featureName: string; planName?: string | null; text?: ReactNode }) {
  return <State kind="locked" icon={<Lock size={20}/>} title={`${featureName} is not part of your plan`}
    text={text ?? (planName ? `It is included in the ${planName} plan.` : 'It is included in a larger plan.')}>
    <Link className="app-link" href="/pricing">See what each plan includes</Link>
  </State>;
}

export function PlannedState({ title, text = 'This part is not built yet. Nothing is shown here until it works.' }: { title: string; text?: ReactNode }) {
  return <State kind="planned" icon={<Clock size={20}/>} title={<>{title} <StatusPill status="Planned"/></>} text={text}/>;
}

/* Tables */

export function DataTable({ caption, hideCaption, minWidth, fit, note, children }: {
  caption: string; hideCaption?: boolean;
  /** Narrowest width of the table in px before the box scrolls sideways. */
  minWidth?: number;
  /** No height limit: the table is as tall as its rows. For short tables inside a card. */
  fit?: boolean; note?: ReactNode; children: ReactNode;
}) {
  return <div className="app-table-wrap">
    {/* A scroll box needs a name and keyboard focus so it can be scrolled without a mouse. */}
    <div className={cx('app-table-scroll', fit && 'is-fit')} role="region" aria-label={caption} tabIndex={0}>
      <table className="app-table" style={minWidth ? { minWidth } : undefined}>
        <caption className={hideCaption ? 'app-visually-hidden' : undefined}>{caption}</caption>
        {children}
      </table>
    </div>
    {note && <p className="app-table-note">{note}</p>}
  </div>;
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return <nav className="app-pagination" aria-label="Pages">
    <p className="app-small app-muted" aria-live="polite">{total === 0 ? 'No results' : `${first} to ${last} of ${total}`}</p>
    <div className="app-row">
      <button type="button" className={buttonClass('secondary', 'sm')} disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={16} aria-hidden="true"/>Previous</button>
      <span className="app-small">Page {page} of {pages}</span>
      <button type="button" className={buttonClass('secondary', 'sm')} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next<ChevronRight size={16} aria-hidden="true"/></button>
    </div>
  </nav>;
}

/* Controls */

export function Button({ variant, size, className, type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest}/>;
}

export function LinkButton({ variant, size, className, ...rest }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest}/>;
}

/** Wraps one control in its label. Put a TextInput, Select or Textarea inside. */
export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: ReactNode; children: ReactNode }) {
  return <label className="app-field">
    <span className="app-field-label">{label}</span>
    {children}
    {hint && <span className="app-field-hint">{hint}</span>}
    {error && <span className="app-field-error" role="alert">{error}</span>}
  </label>;
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx('app-input', className)} {...rest}/>;
}
export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx('app-input', className)} {...rest}/>;
}
export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx('app-input', className)} {...rest}/>;
}
