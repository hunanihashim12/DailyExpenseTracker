import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Expense & Accounting Dashboard",
  description: "Personal expense tracking with real double-entry accounting.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
