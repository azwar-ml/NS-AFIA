import type { Metadata } from 'next';
import { AuthForm } from '@/components/public-site/auth-form';

export const metadata: Metadata = { title: 'Sign in with a code' };
export default function Page() { return <AuthForm mode="passwordless"/>; }
