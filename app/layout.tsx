import type { Metadata } from "next";
import { Anuphan, Geist_Mono, Inter } from "next/font/google";
import Toaster from "@/components/ui/toast";
import { themeScript } from "@/lib/theme";
import "./globals.css";

// Same font stack as w-components: Inter for Latin, Anuphan for Thai.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const anuphan = Anuphan({ variable: "--font-anuphan", subsets: ["thai", "latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AquaGuard",
  description: "W dashboard",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${anuphan.variable} ${geistMono.variable} h-full antialiased`}
      // The head script sets data-theme before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
