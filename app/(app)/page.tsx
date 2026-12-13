import { GridIcon } from "@/components/ui/icons";
import PageHeader from "@/components/ui/page-header";
import PondOverview from "@/components/ui/pond-overview";

export default function Home() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader description="Fish pond water quality from the AquaGuard buoy" icon={<GridIcon />} title="Overview" />
      <PondOverview />
    </div>
  );
}
