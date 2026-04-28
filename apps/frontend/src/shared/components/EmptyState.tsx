import type { ReactNode } from 'react';

interface Props {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: Props) {
  return (
    <div className="text-center py-20 px-8 bg-surface rounded-lg shadow-soft">
      <h3 className="font-serif text-2xl text-ink mb-2">{title}</h3>
      {description && <p className="text-ink-muted text-sm max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
