import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/playfair-display/600.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/montserrat/600.css";
import "@fontsource/montserrat/700.css";
import "@fontsource/great-vibes/400.css";
import "@fontsource/caveat-brush/400.css";
import "@fontsource/dancing-script/700.css";
import "@fontsource/lora/400.css";
import "@fontsource/lora/600.css";
import "@fontsource/lora/700.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Notule-Hulp · El-Flora",
  description: "Kerkkantoor-hulp: notules, kerkblad en WhatsApp-plakkate – in Afrikaans.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1b3352" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="af">
      <body>{children}</body>
    </html>
  );
}
