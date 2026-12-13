import { BellIcon } from "@/components/ui/icons";
import PageHeader from "@/components/ui/page-header";
import PondAlerts from "@/components/ui/pond-alerts";

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader description="System alerts and commands" icon={<BellIcon />} title="Alerts" />
      <PondAlerts />
    </div>
  );
}
