'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell } from './shell';
import { PREVIEW_KINDS, previewHref, samplePerson } from './preview-links';
import type { PreviewKind } from './preview-links';

/** The real shell around a preview, with a sample person chosen by the address: /preview/free, /investor or /admin. */
export function PreviewShell({ lastPriceUpdate, pages, children }: { lastPriceUpdate: string | null; pages: string[]; children: ReactNode }) {
  const segment = usePathname().split('/')[2] as PreviewKind;
  const kind = PREVIEW_KINDS.includes(segment) ? segment : 'free';
  return <AppShell preview user={samplePerson(kind)} variant={kind === 'admin' ? 'admin' : 'customer'} lastPriceUpdate={lastPriceUpdate}
    resolveHref={href => previewHref(kind, pages, href)}>{children}</AppShell>;
}
