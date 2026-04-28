import { useEffect, type ReactNode } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function SlideOver({ open, onClose, title, children }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-canvas/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <aside className="absolute right-0 top-0 h-full w-[480px] max-w-full bg-surface shadow-lift overflow-y-auto">
        <div className="px-10 py-8 border-b border-line flex items-center justify-between">
          <h2 className="font-serif text-2xl text-ink">{title}</h2>
          <button onClick={onClose} className="btn-ghost" aria-label="Close panel">
            Done
          </button>
        </div>
        <div className="px-10 py-8">{children}</div>
      </aside>
    </div>
  );
}
