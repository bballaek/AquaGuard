import { ClockIcon } from "@/components/ui/icons";
import PageHeader from "@/components/ui/page-header";

export default function Page() {
  return <PageHeader description="Activity and past readings" icon={<ClockIcon />} title="History" />;
}
