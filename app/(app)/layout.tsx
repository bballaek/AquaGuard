import DashboardShell from "@/components/ui/dashboard-shell";
import PondToasts from "@/components/ui/pond-toasts";
import { BellIcon, ChipIcon, GridIcon, InfoIcon, UserIcon } from "@/components/ui/icons";

const NAV = [
  { href: "/", label: "Overview", icon: <GridIcon /> },
  { href: "/detail", label: "Detail", icon: <InfoIcon /> },
  { href: "/devices", label: "Devices", icon: <ChipIcon /> },
  { href: "/alerts", label: "Alerts", icon: <BellIcon /> },
  { href: "/team", label: "Team", icon: <UserIcon /> },
];

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <DashboardShell items={NAV}>
      {children}
      <PondToasts />
    </DashboardShell>
  );
}
