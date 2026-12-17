import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { searchMenu } from '../../constants/navigation';
import { cn } from '../../lib/utils';
import ThemeToggle from '../ui/ThemeMenu';
import ProfileMenu from '../ui/ProfileMenu';

// Topbar (GLOBAL LOCK RULES #1): hanya search, theme menu, dan avatar.
export default function Topbar() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const activeOptionRef = useRef(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const results = searchMenu(query);
  const showPopup = open && query.trim() !== '';
  const showOptions = showPopup && results.length > 0;
  const optionId = (index) => `${listId}-${results[index].id}`;
  const isApple = /Mac|iPhone|iPad|iPod/i.test(globalThis.navigator?.platform ?? '');

  useEffect(() => {
    function focusSearch(event) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    }

    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  useEffect(() => {
    activeOptionRef.current?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  function closePopup() {
    setOpen(false);
    setActiveIndex(-1);
  }

  function openResult(result) {
    setQuery('');
    closePopup();
    navigate(result.to);
  }

  function handleSearchKey(event) {
    if (event.nativeEvent.isComposing) return;

    if (event.key === 'Escape' && showPopup) {
      event.preventDefault();
      closePopup();
    } else if (event.key === 'Enter' && showOptions) {
      event.preventDefault();
      openResult(results[activeIndex] ?? results[0]);
    } else if (results.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => {
        if (event.key === 'ArrowDown') return (index + 1) % results.length;
        return index <= 0 ? results.length - 1 : index - 1;
      });
    }
  }

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-card px-6">
      <div className="relative w-full max-w-md">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          autoComplete="off"
          placeholder="Cari menu atau halaman..."
          aria-label="Cari menu atau halaman"
          aria-autocomplete="list"
          aria-expanded={showOptions}
          aria-controls={showOptions ? listId : undefined}
          aria-activedescendant={showOptions && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          aria-keyshortcuts="Control+K Meta+K"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={closePopup}
          onKeyDown={handleSearchKey}
          className="h-10 w-full rounded-lg border border-line bg-search-bg pl-9 pr-16 text-sm text-ink outline-none transition-colors placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
        <kbd aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-md border border-line-strong bg-chip-bg px-1.5 py-0.5 font-mono text-xs font-medium leading-4 text-muted">
          {isApple ? '⌘K' : 'Ctrl+K'}
        </kbd>

        {showPopup && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 rounded-lg border border-line bg-elevated shadow-lg">
            {showOptions ? (
              <ul id={listId} role="listbox" aria-label="Hasil pencarian menu" className="max-h-72 overflow-y-auto p-1">
                {results.map(({ id, label, description, icon: Icon }, index) => (
                  <li
                    key={id}
                    id={optionId(index)}
                    ref={activeIndex === index ? activeOptionRef : null}
                    role="option"
                    aria-selected={activeIndex === index}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => openResult(results[index])}
                    className={cn(
                      'flex cursor-pointer items-start gap-2 rounded-md px-3 py-2 text-sm',
                      activeIndex === index ? 'bg-brand-tint text-brand' : 'text-ink hover:bg-line',
                    )}
                  >
                    <Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block font-medium">{label}</span>
                      <span className="block text-xs text-muted">{description}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status" className="px-3 py-3 text-sm text-muted">Menu tidak ditemukan</p>
            )}
          </div>
        )}
      </div>

      <div className="ml-auto flex items-center gap-3">
        <ThemeToggle />
        <ProfileMenu trigger="avatar" align="right" />
      </div>
    </header>
  );
}
