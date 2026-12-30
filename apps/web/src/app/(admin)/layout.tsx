import type { ReactNode } from 'react';
import TerminalLayout from '../(terminal)/layout';
import { AdminGate } from '@/components/auth/AdminGate';

// Rendered on request for the signed-in person. The build makes no PSX reading for these pages.
export const dynamic = 'force-dynamic';
export const metadata = { robots:{index:false,follow:false} };
export default function AdminLayout({ children }: { children: ReactNode }) {
 return <TerminalLayout><AdminGate>{children}</AdminGate></TerminalLayout>;
}
