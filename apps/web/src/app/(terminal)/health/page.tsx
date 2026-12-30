import { redirect } from 'next/navigation';

/** System status moved to the admin area. The old address still works. */
export default function HealthPage() {
  redirect('/admin/system');
}
