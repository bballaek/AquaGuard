import Image from "next/image";
import { cn } from "@/lib/utils";

const sizes = { sm: "size-7", lg: "size-10", xl: "size-16" };

/**
 * The product's mark, with a transparent background: a dark buoy on the light
 * theme and a white one on the dark theme. It says nothing to a screen reader,
 * so write the name beside it.
 */
export default function Logo({ size = "sm" }: { size?: keyof typeof sizes }) {
  const shared = cn("shrink-0", sizes[size]);
  return (
    <>
      <Image alt="" className={cn(shared, "dark:hidden")} height={64} src="/logo-light.svg" unoptimized width={64} />
      <Image alt="" className={cn(shared, "hidden dark:block")} height={64} src="/logo.svg" unoptimized width={64} />
    </>
  );
}
