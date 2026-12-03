import { DashboardNotFound } from '@/components/dashboard/dashboard-not-found';

/** Missing bookings, listings and pages show inside the landlord dashboard, not on the marketing site. */
export default function LandlordNotFound() {
  return <DashboardNotFound portal="landlord" />;
}
