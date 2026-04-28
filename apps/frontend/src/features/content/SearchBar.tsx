import { useEffect, useRef, useState } from 'react';

interface Props {
  onChange: (q: string) => void;
  initial?: string;
  debounceMs?: number;
}

export function SearchBar({ onChange, initial = '', debounceMs = 300 }: Props) {
  const [value, setValue] = useState(initial);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onChange(value.trim()), debounceMs);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [value, debounceMs, onChange]);

  return (
    <div className="mb-6">
      <input
        type="search"
        placeholder="Search title, description, tags…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={200}
        className="w-full md:max-w-md border border-line rounded-md px-4 py-2 text-sm bg-white"
        aria-label="Search content"
      />
    </div>
  );
}
