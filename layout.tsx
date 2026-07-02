import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Subscriber Portal",
  description: "Subscriber and billing management",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
