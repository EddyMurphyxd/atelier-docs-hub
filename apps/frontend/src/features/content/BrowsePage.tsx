import { useInfiniteQuery, useQueries } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { listContent, searchContent } from './api';
import { listComments } from '../interactions/api/comments';
import { ContentCard } from './ContentCard';
import { EmptyState } from '../../shared/components/EmptyState';
import { useAuth } from '../../shared/auth/auth-context';
import { useSearch } from '../../shared/search/search-context';

export function BrowsePage() {
  const { role } = useAuth();
  const canCreate = role === 'CREATOR' || role === 'ADMIN';
  const { query: q } = useSearch();
  const isSearching = q.length > 0;

  const browseQuery = useInfiniteQuery({
    queryKey: ['content', 'list'],
    queryFn: ({ pageParam }) => listContent(pageParam as string | undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !isSearching,
  });

  const searchQuery = useInfiniteQuery({
    queryKey: ['content', 'search', q],
    queryFn: ({ pageParam }) => searchContent(q, pageParam as string | undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: isSearching,
  });

  const active = isSearching ? searchQuery : browseQuery;
  const { data, fetchNextPage, hasNextPage, isFetching, isError, isLoading } = active;
  const items = data?.pages.flatMap((p) => p.items) ?? [];

  const commentCountQueries = useQueries({
    queries: items.map((item) => ({
      queryKey: ['content', item.id, 'comments'],
      queryFn: () => listComments(item.id),
      staleTime: 60_000,
    })),
  });

  const commentCounts: Record<string, number> = {};
  items.forEach((item, i) => {
    const result = commentCountQueries[i];
    if (result?.data) {
      commentCounts[item.id] = result.data.filter((c) => !c.deletedAt).length;
    }
  });

  return (
    <div className="w-full px-6 py-8">
      {isLoading && <div className="text-ink-muted text-sm">Loading…</div>}
      {isError && <div className="text-terracotta text-sm">Could not load content.</div>}

      {!isLoading && items.length === 0 && (
        <EmptyState
          title={isSearching ? 'No matches' : 'Nothing here yet'}
          description={
            isSearching
              ? 'No content matches your search. Try different terms.'
              : 'When work is published to your teams, it will appear in this space.'
          }
          action={
            !isSearching && canCreate ? (
              <Link to="/upload" className="btn-primary">Upload your first piece</Link>
            ) : undefined
          }
        />
      )}

      {items.length > 0 && (
        <>
          <div className="grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {items.map((c) => (
              <ContentCard key={c.id} content={c} commentCount={commentCounts[c.id]} />
            ))}
          </div>
          {hasNextPage && (
            <div className="mt-12 text-center">
              <button
                onClick={() => fetchNextPage()}
                disabled={isFetching}
                className="btn-ghost border border-line rounded-lg px-6 py-3"
              >
                {isFetching ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
