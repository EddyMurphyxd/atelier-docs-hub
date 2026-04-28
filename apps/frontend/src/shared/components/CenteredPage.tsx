import type { ReactNode } from 'react';

export function CenteredPage({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-4xl mx-auto w-full px-6">
      {children}
    </div>
  );
}
