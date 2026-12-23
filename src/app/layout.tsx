import type { Metadata } from "next";
import "./globals.css";
import { Snowfall } from "@/components/Snowfall";

export const metadata: Metadata = {
  title: "North Pole Secret Santa | Private Email-Only Gift Exchange",
  description:
    "Create a live Secret Santa room for mobile and laptop. Set your budget, share gift preferences, and send matches privately via email — no peeking on screen!",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col relative overflow-x-hidden font-sans">
        <Snowfall />
        <div className="candy-border h-2 w-full shrink-0 relative z-10" />
        <main className="flex-1 relative z-10">{children}</main>
      </body>
    </html>
  );
}
