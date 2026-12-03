import { DashboardNotFound } from '@/components/dashboard/dashboard-not-found';

/** Missing bookings, listings and pages show inside the tenant dashboard, not on the marketing site. */
export default function TenantNotFound() {
  return <DashboardNotFound portal="tenant" />;
}
