import { useQuery } from '@tanstack/react-query';
import { getAnalysis, type AnalysisResponse } from '../api';

export function useAnalysis(contentId: string) {
  return useQuery<AnalysisResponse>({
    queryKey: ['analysis', contentId],
    queryFn: () => getAnalysis(contentId),
    enabled: !!contentId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'pending' || status === 'processing' ? 3000 : false;
    },
    retry: false,
  });
}
