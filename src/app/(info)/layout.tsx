import type { ReactNode } from 'react';

// Delivery terms and contacts come directly from the distributor's cabinet.
export const dynamic = 'force-dynamic';

export default function InfoLayout({ children }: { children: ReactNode }) {
  return <main className="wrap">{children}</main>;
}
