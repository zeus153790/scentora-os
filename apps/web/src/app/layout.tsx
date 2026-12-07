import type { Metadata } from "next";

import { AppProviders } from "@/components/providers/app-providers";
import { ThemeBootstrapScript } from "@/components/providers/theme-provider";

import "./globals.css";

export const metadata: Metadata = {
  description: "Secure business operations foundation for Scentora by Zeus.",
  title: {
    default: "Scentora OS",
    template: "%s · Scentora OS",
  },
};

export default function RootLayout({ children }: Readonly<React.PropsWithChildren>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeBootstrapScript />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
