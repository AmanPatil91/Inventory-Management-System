import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2, X } from 'lucide-react';
import api from '../../services/apiClient';

function escapeForRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightText({ text, query }) {
  if (!query || !text) return text;
  const escaped = escapeForRegex(query.trim());
  if (!escaped) return text;
  const parts = String(text).split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === query.trim().toLowerCase() ? (
          <mark
            key={idx}
            className="bg-primary-100 text-primary-700 rounded px-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

export default function GlobalSearch() {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [groups, setGroups] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);

  const flatItems = useMemo(
    () => groups.flatMap((group) => group.items.map((item) => ({ ...item, module: group.module }))),
    [groups]
  );

  // Global keyboard shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    const handleShortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced API search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setGroups([]);
      setError('');
      setLoading(false);
      setActiveIndex(-1);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/search', {
          params: { q: trimmed, type: 'all', page: 1, limit: 5 },
        });
        if (!cancelled) {
          setGroups(res.data?.data?.groups || []);
          setActiveIndex(-1);
        }
      } catch (err) {
        if (!cancelled) {
          setGroups([]);
          setError(err?.response?.data?.message || 'Search failed. Please try again.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleSelect = (item) => {
    if (!item?.path) return;
    setOpen(false);
    setQuery('');
    setGroups([]);
    navigate(item.path);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!open || flatItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? flatItems.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && flatItems[activeIndex]) {
      e.preventDefault();
      handleSelect(flatItems[activeIndex]);
    }
  };

  const showDropdown = open && query.trim().length > 0;
  let runningIdx = -1;

  return (
    <div ref={containerRef} className="relative flex-1 max-w-md mx-2 sm:mx-4">
      <div className="relative flex items-center">
        <Search
          className="h-4 w-4 text-neutral-400 absolute left-3 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Global search"
          aria-expanded={showDropdown}
          aria-controls="global-search-results"
          aria-autocomplete="list"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search products, invoices, parties... (Ctrl+K)"
          className="w-full pl-9 pr-8 py-1.5 text-sm rounded-lg border border-neutral-200 bg-neutral-100 text-neutral-900 placeholder:text-neutral-400 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setGroups([]);
              setError('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2.5 text-neutral-400 hover:text-neutral-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          id="global-search-results"
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 rounded-xl border border-neutral-200 bg-white shadow-xl z-50 max-h-96 overflow-y-auto"
        >
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Searching...
            </div>
          ) : error ? (
            <div role="alert" className="p-4 text-sm text-error-600">
              {error}
            </div>
          ) : groups.length === 0 ? (
            <div className="p-4 text-sm text-neutral-500 text-center">
              No results found for &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            <div className="py-2">
              {groups.map((group) => (
                <div key={group.module} className="mb-1 last:mb-0">
                  <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    {group.label}
                  </p>
                  {group.items.map((item) => {
                    runningIdx += 1;
                    const idx = runningIdx;
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={`${group.module}-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleSelect(item)}
                        className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                          isActive
                            ? 'bg-primary-50 text-primary-700'
                            : 'text-neutral-800 hover:bg-neutral-100'
                        }`}
                      >
                        <div className="font-medium truncate">
                          <HighlightText text={item.title} query={query} />
                        </div>
                        {item.subtitle && (
                          <div className="text-xs text-neutral-500 truncate mt-0.5">
                            <HighlightText text={item.subtitle} query={query} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
