import { DashboardShell } from '@/components/dashboard/dashboard-shell';

/** The tenant dashboard. Pages guard themselves with `requireTenant`; this only lays them out. */
export default function TenantLayout({ children }: LayoutProps<'/tenant'>) {
  return <DashboardShell portal="tenant">{children}</DashboardShell>;
}
