export interface ContentSummary {
  id: string;
  title: string;
  description: string | null;
  kind: string;
  tags: string[];
  ownerId: string;
  visibility: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SearchResult {
  items: ContentSummary[];
  nextCursor: string | null;
}

export interface PreviewUrlResult {
  url: string;
  expiresAt: string;
}

export interface ExchangeResponse {
  token: string;
  expiresAt: string;
  user: { id: string; email: string; role: string };
}

export interface ConversationalSearchHit {
  id: string;
  title: string;
  kind: string;
  ownerId: string;
  publishedAt: string | null;
  score: number;
}

export interface UploadUrlResult {
  contentId: string;
  s3Key: string;
  uploadUrl: string;
  expiresAt: string;
}

export interface AnalysisResult {
  status: 'pending' | 'processing' | 'complete' | 'failed' | 'unavailable';
  result: { description: string; tags: string[]; suggestedTitle: string } | null;
  reason?: string;
}

export interface ConversationalSearchResult {
  turnId: string;
  results: ConversationalSearchHit[];
  clarification: string | null;
  nextCursor: string | null;
  fallback: boolean;
  summary: string | null;
}
