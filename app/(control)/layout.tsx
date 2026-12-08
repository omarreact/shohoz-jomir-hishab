import type { Metadata } from "next";
import type { ReactNode } from "react";

// Admin is never indexed, whatever the public indexing setting is.
export const metadata: Metadata = { robots: { index: false, follow: false, nocache: true } };

/** Admin has its own RBAC-protected dashboard layout and sidebar. */
export default function ControlLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
