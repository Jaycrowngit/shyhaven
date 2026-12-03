import { notFound } from 'next/navigation';

// This page only ever shows "not found", so there is no instant navigation to validate.
export const instant = false;

/** Any unknown /landlord/… URL: show the dashboard's own not-found page instead of the public one. */
export default function Missing() {
  notFound();
}
