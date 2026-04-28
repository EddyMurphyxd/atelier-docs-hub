import { api } from '../../shared/api/client';

export type AnalysisStatus = 'pending' | 'processing' | 'complete' | 'failed' | 'unavailable';

export interface AnalysisResult {
  description: string;
  tags: string[];
  suggestedTitle: string;
}

export interface AnalysisResponse {
  status: AnalysisStatus;
  result: AnalysisResult | null;
  reason?: string;
}

export async function getAnalysis(contentId: string): Promise<AnalysisResponse> {
  const res = await api.get<{ data: AnalysisResponse }>(`/api/v1/content/${contentId}/analysis`);
  return res.data;
}
