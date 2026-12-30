import type { Metadata } from 'next';
import { AuthForm } from '@/components/public-site/auth-form';

export const metadata: Metadata = { title: 'Sign in' };
export default function Page() { return <AuthForm mode="login"/>; }
