import { DashboardView } from "@/components/dashboard/DashboardView";
import { PageHeader } from "@/components/ui/PageHeader";

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Stock health, alerts and the latest movements at a glance." />
      <DashboardView />
    </>
  );
}
