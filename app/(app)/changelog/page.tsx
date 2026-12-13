import { ChangelogIcon } from "@/components/ui/icons";
import PageHeader from "@/components/ui/page-header";

export default function Page() {
  return <PageHeader description="Latest changes to the system" icon={<ChangelogIcon />} title="Changelog" />;
}
