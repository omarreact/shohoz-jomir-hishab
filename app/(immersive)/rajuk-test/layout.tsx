import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "রাজউক প্লট যাচাই | LandBD",
  robots: { index: false, follow: false },
};

export default function RajukTestLayout({ children }: { children: ReactNode }) {
  return children;
}
