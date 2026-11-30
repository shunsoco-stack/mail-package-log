import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppProvider } from "@/components/app-provider";
import { AppShell } from "@/components/app-shell";
import "./globals.css";
import "./controls.css";
import "./shell.css";
import "./ledger.css";
import "./package-screens.css";
import "./secondary.css";

export const metadata: Metadata = {
  title: "郵便・宅配物の受領簿（とどけカウンター）",
  description:
    "小さな事業所の受付・総務向けに、郵便や宅配物の受領から手渡しまでを記録する受領簿です。",
};

export const viewport: Viewport = { themeColor: "#183c34" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
