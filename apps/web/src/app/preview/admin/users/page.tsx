import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { UsersPreview } from '@/components/app-pages/users-preview';

export const metadata: Metadata = { title: 'Users', robots: { index: false, follow: false } };

/** The admin users screen with invented people. The app frame comes from preview/layout.tsx. Not served in production. */
export default function PreviewAdminUsersPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <UsersPreview/>;
}
