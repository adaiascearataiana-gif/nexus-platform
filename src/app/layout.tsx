import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "NEXUS — Control Plane",
    template: "%s · NEXUS",
  },
  description:
    "Plataforma central de gestão de organizações, aplicações e operações.",
  applicationName: "NEXUS",
};

export const viewport: Viewport = {
  themeColor: "#090d18",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
