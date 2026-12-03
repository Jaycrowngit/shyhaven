import { DashboardShell } from '@/components/dashboard/dashboard-shell';

/** The landlord dashboard. Pages guard themselves with `requireLandlord`; this only lays them out. */
export default function LandlordLayout({ children }: LayoutProps<'/landlord'>) {
  return <DashboardShell portal="landlord">{children}</DashboardShell>;
}
