'use client';

import { PageHeader } from '@/components/app/kit';
import { InquiriesList } from '@/components/app-pages/inquiries-list';
import { useAdminInquiries } from '@/hooks/useApi';
import { apiErrorStatus } from '@/lib/api';

/** /admin/inquiries: messages sent through the public contact form. People now have their own screen at /admin/users. */
export default function Inquiries() {
  const inquiries = useAdminInquiries();
  const refused = apiErrorStatus(inquiries.error) === 403;
  return <div className="app-stack">
    <PageHeader eyebrow="Administration" title="Inquiries" description="Messages people sent through the contact form, newest first."/>
    <InquiriesList inquiries={inquiries.data ?? []}
      status={inquiries.isPending ? 'loading' : inquiries.isError ? 'error' : 'ready'}
      errorTitle={refused ? 'You do not have access to this screen' : undefined}
      errorText={refused ? 'Only an administrator can see these messages.' : undefined}
      onRetry={refused ? undefined : () => { void inquiries.refetch(); }}/>
  </div>;
}
