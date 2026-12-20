import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";
import { WinterVibes } from "@/components/WinterVibes";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: "Aspiro Academy LMS",
  description:
    "Aspiro Academy o'quv markazi uchun zamonaviy, mobilga moslashtirilgan gamifikatsiyali LMS tizimi.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.jpg",
    apple: "/logo.jpg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Aspiro LMS",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#4f46e5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz">
      <body className="font-sans">
        <WinterVibes />
        <ToastProvider>{children}</ToastProvider>
        <Analytics />
      </body>
    </html>
  );
}
