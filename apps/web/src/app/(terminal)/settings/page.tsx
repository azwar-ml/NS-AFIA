import { redirect } from 'next/navigation';

/** Settings live on the account page. The old address still works. */
export default function SettingsPage() {
  redirect('/account');
}
