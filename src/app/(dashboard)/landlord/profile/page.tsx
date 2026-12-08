import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProfileSkeleton, ProfileView } from '@/components/profile/profile-view';

export const metadata: Metadata = { title: 'Profile', robots: { index: false } };

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileView portal="landlord" />
    </Suspense>
  );
}
