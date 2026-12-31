'use client';

import { authDestination, useAuth } from '@/context/AuthContext';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { siteFont } from '@/components/public-site/font';
import { ThemeScript } from '@/components/public-site/theme-script';
import { LoadingBlock } from '@/components/app/kit';

/**
 * Sends a visitor without a session to the sign-in page. This is for comfort only:
 * the API checks the session on every request.
 */
export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const needsOnboarding = Boolean(user?.onboardingRequired && pathname !== '/onboarding');

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (!isLoading && needsOnboarding && user) {
      router.replace(authDestination(pathname, user));
    }
  }, [isLoading, isAuthenticated, needsOnboarding, pathname, router, user]);

  if (isLoading) {
    return <div className={`public-site app-gate ${siteFont.variable}`}>
      <ThemeScript/>
      <div><p className="app-small app-muted" style={{ marginBottom: 'var(--space-3)' }}>Checking your sign-in</p><LoadingBlock label="Checking your sign-in" lines={3}/></div>
    </div>;
  }

  if (!isAuthenticated || needsOnboarding) {
    return null;
  }

  return <>{children}</>;
}
