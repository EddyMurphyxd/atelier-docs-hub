import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { searchContent } from '../../features/content/api';
import { useSearchInput } from '../search/search-context';

export function HeaderSearch() {
  const { value, handleChange } = useSearchInput(250);
  const [focused, setFocused] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const containerRef = useRef<HTMLDivElement>(null);

  const showSuggestions = focused && value.trim().length >= 2;

  const suggestionsQ = useQuery({
    queryKey: ['content', 'search-suggest', value.trim()],
    queryFn: () => searchContent(value.trim(), undefined, 5),
    enabled: showSuggestions,
    staleTime: 10_000,
  });

  const suggestions = suggestionsQ.data?.items ?? [];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function handleSelect(id: string) {
    setFocused(false);
    navigate(`/content/${id}`);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && value.trim()) {
      setFocused(false);
      if (!location.pathname.startsWith('/content') && location.pathname !== '/') {
        navigate('/');
      }
    }
    if (e.key === 'Escape') setFocused(false);
  }

  return (
    <div ref={containerRef} className="relative w-full max-w-xs lg:max-w-sm">
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none text-sm">
          ⌕
        </span>
        <input
          type="search"
          placeholder="Search…"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          maxLength={200}
          className="w-full bg-sand/60 border border-line rounded-full pl-8 pr-4 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent focus:bg-surface transition-all"
          aria-label="Search content"
          aria-autocomplete="list"
          aria-expanded={showSuggestions && suggestions.length > 0}
        />
      </div>

      {showSuggestions && (
        <div className="absolute top-full mt-1.5 left-0 right-0 z-50 bg-surface border border-line rounded-xl shadow-lift overflow-hidden">
          {suggestionsQ.isLoading && (
            <div className="px-4 py-3 text-sm text-ink-muted">Searching…</div>
          )}
          {!suggestionsQ.isLoading && suggestions.length === 0 && (
            <div className="px-4 py-3 text-sm text-ink-muted">No results for "{value}"</div>
          )}
          {suggestions.map((item) => (
            <button
              key={item.id}
              type="button"
              onMouseDown={() => handleSelect(item.id)}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-sand/50 transition-colors text-left group"
            >
              <span className="text-xs font-medium text-ink-faint capitalize shrink-0 w-16 truncate">
                {item.kind.toLowerCase()}
              </span>
              <span className="text-sm text-ink truncate flex-1 group-hover:text-accent-deep">
                {item.title}
              </span>
            </button>
          ))}
          {suggestions.length > 0 && (
            <div className="px-4 py-2 border-t border-line text-xs text-ink-faint">
              Press Enter to search all results
            </div>
          )}
        </div>
      )}
    </div>
  );
}
