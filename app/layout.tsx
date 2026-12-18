import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Notule-Hulp",
  description: "Van vergadering-opname na notule – in Afrikaans.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#23485c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="af">
      <body>{children}</body>
    </html>
  );
}
