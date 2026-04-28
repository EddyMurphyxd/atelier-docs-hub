import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { inferKindFromMime, uploadContent, publishContent } from './api';
import { PageHeader } from '../../shared/components/PageHeader';
import { CenteredPage } from '../../shared/components/CenteredPage';
import type { ContentKind } from '../../shared/types';

const KIND_OPTIONS: ContentKind[] = ['IMAGE', 'DOCUMENT', 'CODE', 'TEXT', 'MARKDOWN'];
const MAX_BYTES = 20 * 1024 * 1024;

export function UploadPage() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [kind, setKind] = useState<ContentKind>('DOCUMENT');
  const [progress, setProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!submitting) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [submitting]);

  function applyFile(f: File) {
    if (f.size > MAX_BYTES) {
      setError('File exceeds the 20 MB upload limit.');
      return;
    }
    setError(null);
    setFile(f);
    setKind(inferKindFromMime(f.type));
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ''));
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) applyFile(f);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) return setError('Choose a file to upload.');
    if (!title.trim()) return setError('Title is required.');

    setSubmitting(true);
    setError(null);
    setProgress(0);
    try {
      const tags = tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const content = await uploadContent({
        file,
        title: title.trim(),
        description: description.trim() || undefined,
        tags,
        kind,
        onProgress: setProgress,
      });
      await publishContent(content.id);
      navigate(`/content/${content.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
      setSubmitting(false);
    }
  }

  return (
    <CenteredPage>
    <div className="py-8">
      <PageHeader
        eyebrow="New piece"
        title="Upload"
        description="Bring something into the library. Files up to 20 MB."
      />

      <form onSubmit={onSubmit} className="space-y-8">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className="border-2 border-dashed border-line rounded-lg p-12 text-center cursor-pointer hover:border-accent transition-colors bg-surface"
        >
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) applyFile(f);
            }}
          />
          {file ? (
            <div>
              <div className="font-serif text-xl text-ink">{file.name}</div>
              <div className="text-xs text-ink-muted mt-2">
                {(file.size / 1024 / 1024).toFixed(2)} MB · {file.type || 'unknown type'}
              </div>
            </div>
          ) : (
            <div>
              <div className="font-serif text-xl text-ink">Drop a file or click to browse</div>
              <div className="text-xs text-ink-muted mt-2">Images, documents, code, markdown — up to 20 MB</div>
            </div>
          )}
        </div>

        {submitting && (
          <div>
            <div className="label mb-2">Uploading {progress}%</div>
            <div className="h-1 bg-line rounded overflow-hidden">
              <div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <div>
          <label className="label block mb-2">Title</label>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            disabled={submitting}
          />
        </div>

        <div>
          <label className="label block mb-2">Description</label>
          <textarea
            className="input min-h-[120px] resize-y"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div>
          <label className="label block mb-2">Tags (comma-separated)</label>
          <input
            className="input"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="prototype, design, q2"
            disabled={submitting}
          />
        </div>

        <div>
          <label className="label block mb-2">Kind</label>
          <select
            className="input"
            value={kind}
            onChange={(e) => setKind(e.target.value as ContentKind)}
            disabled={submitting}
          >
            {KIND_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="text-sm text-terracotta border-l-2 border-terracotta pl-3">{error}</div>
        )}

        <button type="submit" disabled={submitting || !file} className="btn-primary">
          {submitting ? 'Uploading…' : 'Upload & Publish'}
        </button>
      </form>
    </div>
    </CenteredPage>
  );
}
