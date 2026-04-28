import { api } from '../../shared/api/client';
import type { Content, ContentKind, ContentPage, Envelope, PreviewUrl, SearchPage } from '../../shared/types';

export async function listContent(cursor?: string, limit = 20): Promise<ContentPage> {
  const qs = new URLSearchParams();
  if (cursor) qs.set('cursor', cursor);
  qs.set('limit', String(limit));
  const res = await api.get<Envelope<ContentPage>>(`/api/v1/content?${qs.toString()}`);
  return res.data;
}

export async function searchContent(q: string, cursor?: string, limit = 20): Promise<SearchPage> {
  const qs = new URLSearchParams();
  qs.set('q', q);
  if (cursor) qs.set('cursor', cursor);
  qs.set('limit', String(limit));
  const res = await api.get<Envelope<SearchPage>>(`/api/v1/content/search?${qs.toString()}`);
  return res.data;
}

export async function getContent(id: string): Promise<Content> {
  const res = await api.get<Envelope<Content>>(`/api/v1/content/${id}`);
  return res.data;
}

export async function getPreviewUrl(id: string): Promise<PreviewUrl> {
  const res = await api.get<Envelope<PreviewUrl>>(`/api/v1/content/${id}/preview`);
  return res.data;
}

export async function publishContent(id: string): Promise<Content> {
  const res = await api.post<Envelope<Content>>(`/api/v1/content/${id}/publish`);
  return res.data;
}

export async function updateContent(
  id: string,
  patch: { title?: string; description?: string; tags?: string[] },
): Promise<Content> {
  const res = await api.patch<Envelope<Content>>(`/api/v1/content/${id}`, patch);
  return res.data;
}

export interface UploadInput {
  file: File;
  title: string;
  description?: string;
  tags?: string[];
  kind: ContentKind;
  onProgress?: (pct: number) => void;
}

export function uploadContent(input: UploadInput): Promise<Content> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('file', input.file);
    form.append('title', input.title);
    form.append('kind', input.kind);
    if (input.description) form.append('description', input.description);
    if (input.tags?.length) form.append('tags', input.tags.join(','));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/v1/content/upload');
    const token = localStorage.getItem('token');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && input.onProgress) {
        input.onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const env = JSON.parse(xhr.responseText) as Envelope<Content>;
        resolve(env.data);
      } else {
        reject(new Error(xhr.responseText || `Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error'));
    xhr.send(form);
  });
}

export function inferKindFromMime(mime: string): ContentKind {
  if (mime.startsWith('image/')) return 'IMAGE';
  if (mime === 'text/markdown' || mime === 'text/x-markdown') return 'MARKDOWN';
  if (
    mime.startsWith('text/javascript') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    mime.includes('python') ||
    mime.includes('typescript')
  )
    return 'CODE';
  if (mime.startsWith('text/')) return 'TEXT';
  return 'DOCUMENT';
}
