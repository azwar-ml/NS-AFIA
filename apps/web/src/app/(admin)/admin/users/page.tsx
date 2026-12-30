import type { Metadata } from 'next';
import { UsersAdmin } from '@/components/app-pages/users-admin';

export const metadata: Metadata = { title: 'Users', robots: { index: false, follow: false } };

export default function AdminUsersPage() {
  return <UsersAdmin/>;
}
