import type { ReactNode } from 'react';

interface Props {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, actions }: Props) {
  return (
    <div className="flex items-start justify-between mb-10 gap-6">
      <div>
        {eyebrow && <div className="label mb-3">{eyebrow}</div>}
        <h1 className="text-4xl font-serif text-ink tracking-wide">{title}</h1>
        {description && <p className="mt-3 text-ink-muted text-base max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
