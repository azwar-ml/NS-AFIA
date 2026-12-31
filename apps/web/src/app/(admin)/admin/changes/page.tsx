import type { Metadata } from 'next';
import { ChangesAdmin } from '@/components/app-pages/changes-admin';

export const metadata: Metadata = { title: 'Record of changes', robots: { index: false, follow: false } };

export default function AdminChangesPage() {
  return <ChangesAdmin/>;
}
