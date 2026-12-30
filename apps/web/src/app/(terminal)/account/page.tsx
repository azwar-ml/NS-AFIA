import type { Metadata } from 'next';
import { AccountView } from '@/components/app-pages/account-view';

export const metadata: Metadata = { title: 'Your account' };

export default function AccountPage() {
  return <AccountView/>;
}
