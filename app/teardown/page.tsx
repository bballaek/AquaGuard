import type { Metadata } from "next";
import TeardownViewer from "@/components/ui/teardown-viewer";
import "./teardown.css";

export const metadata: Metadata = {
  title: "Model AquaGuard",
  description: "A concept drawing of the buoy, part by part.",
};

export default function TeardownPage() {
  return <TeardownViewer backHref="/" />;
}
