import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Appointify",
  description: "Clinic management plans and portal",
  icons: {
    icon: "/logoAppointify.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full" data-scroll-behavior="smooth">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
