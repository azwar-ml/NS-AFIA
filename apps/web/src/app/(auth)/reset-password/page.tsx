import type { Metadata } from 'next';
import { AuthForm } from '@/components/public-site/auth-form';

export const metadata: Metadata = { title: 'Choose a new password' };
export default function Page() { return <AuthForm mode="reset-password"/>; }
