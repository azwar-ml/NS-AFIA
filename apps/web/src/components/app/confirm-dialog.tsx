'use client';

import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  text?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** For actions that cannot be undone. */
  danger?: boolean;
  /** Disables both buttons while the action runs. */
  busy?: boolean;
}

/** A yes or no question in the browser's own dialog: it traps focus and closes on Escape by itself. */
export function ConfirmDialog({ open, title, text, confirmLabel = 'Confirm', cancelLabel = 'Cancel', onConfirm, onCancel, danger, busy }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  return <dialog ref={dialog} className="app-dialog" aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}
    onClick={(event) => { if (event.target === dialog.current && !busy) onCancel(); }}>
    <div className="app-dialog-body">
      <h2 id={titleId}>{title}</h2>
      {text && <p>{text}</p>}
      <div className="app-dialog-actions">
        {/* Cancel comes first, so Enter on a dangerous question does nothing harmful. */}
        <button type="button" className="app-button app-button-secondary" autoFocus onClick={onCancel} disabled={busy}>{cancelLabel}</button>
        <button type="button" className={'app-button ' + (danger ? 'app-button-danger' : 'app-button-primary')} onClick={onConfirm} disabled={busy}>{confirmLabel}</button>
      </div>
    </div>
  </dialog>;
}
