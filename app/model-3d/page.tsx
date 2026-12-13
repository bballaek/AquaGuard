import type { Metadata } from "next";
import Model3DViewer from "@/components/ui/model-3d-viewer";

export const metadata: Metadata = {
  title: "Model AquaGuard 3D",
  description: "A rotatable 3D model of the buoy.",
};

export default function Model3DPage() {
  return <Model3DViewer />;
}
