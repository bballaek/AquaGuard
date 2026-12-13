import { ChipIcon } from "@/components/ui/icons";
import PageHeader from "@/components/ui/page-header";
import PondDevices from "@/components/ui/pond-devices";

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader description="All devices in the system" icon={<ChipIcon />} title="Devices" />
      <PondDevices />
    </div>
  );
}
