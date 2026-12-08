import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { SignInFlow } from '@/components/auth/sign-in-flow';
import { Skeleton } from '@/components/ui';
import { getCurrentUser } from '@/lib/dal';
import { destinationFor } from '@/lib/portal';
import { safeNext } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  return (
    <Suspense fallback={<Skeleton className="h-[420px] w-full" />}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

/** One sign-in for everyone. Afterwards tenants land on /tenant and landlords on /landlord (see lib/portal.ts). */
async function SignIn({ searchParams }: { searchParams: PageProps<'/sign-in'>['searchParams'] }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const user = await getCurrentUser();
  if (user) redirect(destinationFor(user, raw));
  const next = safeNext(raw);
  // Pages that need an account send people here with ?next=…; tell them why. After deleting an account, confirm it.
  const notice = sp.deleted ? 'Your account has been deleted. Thank you for using SkyHaven.' : next ? 'Please sign in to continue.' : undefined;
  return <SignInFlow next={next} notice={notice} />;
}
