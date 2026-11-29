// A rounded search field with a magnifier and, once something is typed, an x that clears it (like a phone's own search).
import { useRef } from 'react';
import { Search, X } from 'lucide-react';

export function SearchBox({ value, onChange, placeholder = 'Search', label = 'Search', testId, className = '' }: { value: string; onChange: (value: string) => void; placeholder?: string; label?: string; testId?: string; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return <div className={`relative ${className}`}>
    <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
    <input ref={input} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label={label} data-testid={testId} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
      className="h-11 w-full rounded-full border border-border bg-muted/60 pl-10 pr-11 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:bg-background focus:ring-2 focus:ring-primary/20" />
    {value && <button type="button" aria-label="Clear search" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(''); input.current?.focus(); }} className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-muted-foreground/70 text-background transition hover:bg-muted-foreground"><X size={14} strokeWidth={3} /></button>}
  </div>;
}
