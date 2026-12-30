import type { Metadata } from 'next';
import { SystemAdmin } from '@/components/app-pages/system-admin';

export const metadata: Metadata = { title: 'System', robots: { index: false, follow: false } };

export default function AdminSystemPage() {
  return <SystemAdmin/>;
}
