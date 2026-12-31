import type { Metadata } from 'next';
import { AuthForm } from '@/components/public-site/auth-form';

export const metadata: Metadata = { title: 'Confirm your email' };
export default function Page() { return <AuthForm mode="verify-email"/>; }
