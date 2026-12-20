import type { Metadata, Viewport } from "next";
import "@fontsource/bricolage-grotesque/latin-500.css";
import "@fontsource/bricolage-grotesque/latin-700.css";
import "@fontsource/bricolage-grotesque/latin-800.css";
import "@fontsource/figtree/latin-400.css";
import "@fontsource/figtree/latin-500.css";
import "@fontsource/figtree/latin-600.css";
import "@fontsource/figtree/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./globals.css";
import { getSessionUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { RegisterSW } from "@/components/RegisterSW";

export const metadata: Metadata = {
  title: "Prep Ledger",
  description: "Plan meal prep, count macros, and track your daily targets.",
  applicationName: "Prep Ledger",
  appleWebApp: { capable: true, title: "Prep Ledger", statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2C6A4D" },
    { media: "(prefers-color-scheme: dark)", color: "#111613" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSessionUser();
  const theme = s ? (await prisma.user.findUnique({ where: { id: s.id }, select: { theme: true } }))?.theme : undefined;
  return (
    <html lang="en" data-theme={theme && theme !== "system" ? theme : undefined}>
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
