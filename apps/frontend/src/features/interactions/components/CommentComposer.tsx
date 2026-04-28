import { useState } from 'react';
import { marked } from 'marked';

const MAX_BODY = 2000;

interface Props {
  onSubmit: (body: string) => Promise<unknown> | void;
  onCancel?: () => void;
  initialBody?: string;
  submitLabel?: string;
  placeholder?: string;
  isSubmitting?: boolean;
  autoFocus?: boolean;
}

export function CommentComposer({
  onSubmit,
  onCancel,
  initialBody = '',
  submitLabel = 'Post',
  placeholder = 'Share your thoughts…',
  isSubmitting = false,
  autoFocus = false,
}: Props) {
  const [body, setBody] = useState(initialBody);
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const trimmed = body.trim();
  const isEmpty = trimmed.length === 0;
  const isTooLong = body.length > MAX_BODY;
  const disabled = isSubmitting || isEmpty || isTooLong;

  const handleSubmit = async (): Promise<void> => {
    if (disabled) return;
    await onSubmit(trimmed);
    setBody('');
    setMode('write');
  };

  const previewHtml = mode === 'preview' ? (marked.parse(body, { async: false }) as string) : '';

  return (
    <div className="space-y-3">
      <div className="flex gap-4 text-xs">
        <button
          type="button"
          onClick={() => setMode('write')}
          className={mode === 'write' ? 'text-ink font-medium' : 'text-ink-muted hover:text-ink'}
        >
          Write
        </button>
        <button
          type="button"
          onClick={() => setMode('preview')}
          disabled={isEmpty}
          className={mode === 'preview' ? 'text-ink font-medium' : 'text-ink-muted hover:text-ink disabled:opacity-40'}
        >
          Preview
        </button>
      </div>

      {mode === 'write' ? (
        <textarea
          className="input min-h-[100px] resize-y"
          placeholder={placeholder}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={MAX_BODY + 200}
          autoFocus={autoFocus}
          aria-label="Comment body"
        />
      ) : (
        <div
          className="prose prose-stone max-w-none bg-surface border border-line rounded-md px-4 py-3 text-sm min-h-[100px]"
          dangerouslySetInnerHTML={{ __html: previewHtml }}
        />
      )}

      <div className="flex items-center justify-between">
        {(body.length >= 1500 || isTooLong) && (
          <span
            className={`text-xs ${isTooLong ? 'text-terracotta' : 'text-ink-faint'}`}
            aria-live="polite"
          >
            {body.length}/{MAX_BODY}
          </span>
        )}
        <div className="flex gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn-ghost">
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={disabled}
            className="btn-primary"
          >
            {isSubmitting ? 'Posting…' : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
