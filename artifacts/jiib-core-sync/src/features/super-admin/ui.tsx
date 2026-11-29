// Building blocks of the new Super Admin: lists, tables, menus, tabs, charts. Everything follows the theme (light and dark).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, MoreVertical } from 'lucide-react';
import { useLocation } from 'wouter';

export const BASE = '/super-admin';
export function usePath() {
  const [location, setLocation] = useLocation();
  const parts = location.replace(/^\/super-admin\/?/, '').split('/').filter(Boolean);
  return { parts, go: (to: string) => setLocation(`${BASE}${to ? `/${to.replace(/^\//, '')}` : ''}`), location };
}

export const btn = 'inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50';
export const btnGhost = 'inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-semibold transition hover:bg-muted disabled:opacity-50';
export const btnDanger = 'inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-destructive/40 px-3.5 text-sm font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50';
export const inputCls = 'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20';
export const th = 'px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground';
export const td = 'px-4 py-3 align-middle';

export const ugx = (n: number) => `UGX ${Math.round(Number(n) || 0).toLocaleString('en-US')}`;
export const num = (n: number) => Math.round(Number(n) || 0).toLocaleString('en-US');
export const shortDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

// ------------------------------------------------------------------ page chrome
export function PageHead({ title, subtitle, back, actions }: { title: string; subtitle?: ReactNode; back?: { label: string; to: string }; actions?: ReactNode }) {
  const { go } = usePath();
  return <div className="mb-6">
    {back && <button type="button" onClick={() => go(back.to)} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft size={15} />{back.label}</button>}
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0"><h1 className="font-display text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>{subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  </div>;
}

export function Tabs({ tabs, active, onPick }: { tabs: Array<{ key: string; label: string; count?: number | string }>; active: string; onPick: (key: string) => void }) {
  return <div role="tablist" className="-mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0">
    {tabs.map((tab) => <button key={tab.key} role="tab" type="button" aria-selected={active === tab.key} onClick={() => onPick(tab.key)} className={`relative shrink-0 px-3.5 py-2.5 text-sm font-semibold transition ${active === tab.key ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
      {tab.label}{tab.count !== undefined && tab.count !== '' && <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">{tab.count}</span>}
      {active === tab.key && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}</button>)}
  </div>;
}

export function Surface({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`overflow-hidden rounded-xl border border-border bg-card ${className}`}>{children}</div>;
}

/** A titled group, like a settings screen: heading on top, rows below separated by lines. */
export function Section({ title, desc, action, children, className = '' }: { title?: string; desc?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`mb-6 ${className}`}>
    {(title || action) && <div className="mb-2 flex items-end justify-between gap-3 px-1"><div>{title && <h2 className="text-sm font-semibold">{title}</h2>}{desc && <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>}</div>{action}</div>}
    <Surface>{children}</Surface>
  </section>;
}

export function Row({ label, value, hint, action, onClick }: { label: ReactNode; value?: ReactNode; hint?: ReactNode; action?: ReactNode; onClick?: () => void }) {
  const inner = <>
    <div className="min-w-0 flex-1"><div className="text-sm font-medium">{label}</div>{hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}</div>
    {value !== undefined && <div className="max-w-[60%] break-words text-right text-sm text-muted-foreground">{value}</div>}{action}
  </>;
  return onClick
    ? <button type="button" onClick={onClick} className="flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition last:border-0 hover:bg-muted/50">{inner}</button>
    : <div className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">{inner}</div>;
}

export function KpiStrip({ items }: { items: Array<{ label: string; value: ReactNode; hint?: ReactNode; tone?: string }> }) {
  return <div className="mb-6 grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-3 lg:grid-cols-[repeat(var(--n),minmax(0,1fr))] lg:divide-y-0" style={{ ['--n' as string]: items.length }}>
    {items.map((item) => <div key={item.label} className="min-w-0 p-4"><p className="text-xs font-medium text-muted-foreground">{item.label}</p><p className={`mt-1 truncate font-display text-2xl font-semibold tracking-tight ${item.tone ?? ''}`}>{item.value}</p>{item.hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.hint}</p>}</div>)}
  </div>;
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return <div className="flex flex-col items-center px-6 py-12 text-center">{icon && <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">{icon}</div>}<p className="text-sm font-semibold">{title}</p>{text && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>}{action && <div className="mt-4">{action}</div>}</div>;
}

export function Pill({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'green' | 'red' | 'amber' | 'blue' | 'violet' }) {
  const tones = { muted: 'bg-muted text-muted-foreground', green: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300', red: 'bg-red-500/15 text-red-700 dark:text-red-300', amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', blue: 'bg-sky-500/15 text-sky-700 dark:text-sky-300', violet: 'bg-violet-500/15 text-violet-700 dark:text-violet-300' };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${tones[tone]}`}>{children}</span>;
}

const HUES = [152, 200, 262, 24, 340, 48, 180, 290];
export function Avatar({ name, src, size = 36 }: { name: string; src?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const initials = (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const hue = HUES[Array.from(name || '?').reduce((t, c) => t + c.charCodeAt(0), 0) % HUES.length];
  if (src && !broken) return <img src={src} alt="" onError={() => setBroken(true)} style={{ width: size, height: size }} className="shrink-0 rounded-full bg-white object-contain ring-1 ring-border" />;
  return <span style={{ width: size, height: size, fontSize: size * 0.36, background: `hsl(${hue} 55% 42%)` }} className="grid shrink-0 place-items-center rounded-full font-semibold text-white" aria-hidden="true">{initials}</span>;
}

// ------------------------------------------------------------------ the three-dots menu
export type MenuItem = { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean; hidden?: boolean };
export function DotsMenu({ items, label = 'More options', align = 'right' }: { items: MenuItem[]; label?: string; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const esc = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const shown = items.filter((item) => !item.hidden);
  return <div ref={box} className="relative" onClick={(event) => event.stopPropagation()}>
    <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"><MoreVertical size={18} /></button>
    {open && <div role="menu" className={`absolute z-50 mt-1 min-w-[200px] overflow-hidden rounded-xl border border-border bg-card py-1 shadow-xl ${align === 'right' ? 'right-0' : 'left-0'}`}>
      {shown.map((item) => <button key={item.label} role="menuitem" type="button" onClick={() => { setOpen(false); item.onClick(); }} className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition hover:bg-muted ${item.danger ? 'text-destructive' : ''}`}>{item.icon && <span className="text-muted-foreground">{item.icon}</span>}{item.label}</button>)}
    </div>}
  </div>;
}

export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => { const esc = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); }; document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc); }, [onClose]);
  return <div className="fixed inset-0 z-[70] grid place-items-end bg-black/50 sm:place-items-center" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
    <div className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-2xl bg-card shadow-2xl sm:rounded-2xl" onClick={(event) => event.stopPropagation()}>
      <div className="flex items-center justify-between border-b border-border px-5 py-4"><h2 className="font-display text-lg font-semibold">{title}</h2><button type="button" onClick={onClose} className="rounded-lg px-2.5 py-1 text-sm font-medium text-muted-foreground hover:bg-muted">Close</button></div>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-border px-5 py-3">{footer}</div>}
    </div>
  </div>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-semibold text-muted-foreground">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}</label>;
}

export function Notice({ tone, children }: { tone: 'ok' | 'error' | 'info'; children: ReactNode }) {
  const t = { ok: 'border-emerald-500/40 bg-emerald-500/10', error: 'border-destructive/40 bg-destructive/10 text-destructive', info: 'border-border bg-muted/60' };
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`mb-4 rounded-xl border px-4 py-3 text-sm ${t[tone]}`}>{children}</p>;
}

export function Spinner() { return <div className="flex justify-center py-16" aria-busy="true"><span className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-primary" /></div>; }

// ------------------------------------------------------------------ charts (plain SVG, no library)
export const PALETTE = ['#16a34a', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ef4444', '#14b8a6', '#64748b'];

export function Donut({ data, center, sub }: { data: Array<{ label: string; value: number; color?: string }>; center?: ReactNode; sub?: string }) {
  const total = data.reduce((t, d) => t + d.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let offset = 0;
  return <div className="flex flex-wrap items-center gap-5">
    <div className="relative h-36 w-36 shrink-0"><svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label={data.map((d) => `${d.label} ${d.value}`).join(', ')}>
      <circle cx="70" cy="70" r={R} fill="none" strokeWidth="16" className="stroke-muted" />
      {total > 0 && data.map((d, i) => { const len = (d.value / total) * C; const el = <circle key={d.label} cx="70" cy="70" r={R} fill="none" strokeWidth="16" stroke={d.color ?? PALETTE[i % PALETTE.length]} strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-offset} />; offset += len; return el; })}
    </svg><div className="absolute inset-0 grid place-items-center text-center"><div><p className="font-display text-2xl font-semibold leading-none">{center ?? total}</p>{sub && <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{sub}</p>}</div></div></div>
    <ul className="min-w-[140px] flex-1 space-y-1.5 text-sm">{data.map((d, i) => <li key={d.label} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color ?? PALETTE[i % PALETTE.length] }} />{d.label}</span><span className="font-semibold tabular-nums">{d.value}</span></li>)}</ul>
  </div>;
}

export function Columns({ data, format = num, height = 150 }: { data: Array<{ label: string; value: number }>; format?: (n: number) => string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return <div role="img" aria-label={data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}>
    <div className="flex items-end gap-2" style={{ height }}>{data.map((d) => <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
      <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">{d.value ? format(d.value) : ''}</span>
      <div className="w-full max-w-[44px] rounded-t-md bg-primary/85 transition-all" style={{ height: `${Math.max(d.value ? 4 : 1, (d.value / max) * 100)}%`, opacity: d.value ? 1 : 0.2 }} /></div>)}</div>
    <div className="mt-1.5 flex gap-2">{data.map((d) => <span key={d.label} className="min-w-0 flex-1 truncate text-center text-[11px] text-muted-foreground">{d.label}</span>)}</div>
  </div>;
}

export function HBars({ data, format = num }: { data: Array<{ label: string; value: number; hint?: string }>; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return <ul className="space-y-3">{data.map((d) => <li key={d.label}>
    <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate font-medium">{d.label}</span><span className="shrink-0 tabular-nums text-muted-foreground">{format(d.value)}{d.hint ? ` · ${d.hint}` : ''}</span></div>
    <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(d.value / max) * 100}%` }} /></div></li>)}</ul>;
}

export function Meter({ percent, tone }: { percent: number; tone?: string }) {
  const color = tone ?? (percent >= 100 ? 'bg-red-500' : percent >= 80 ? 'bg-amber-500' : 'bg-primary');
  return <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} /></div>;
}

export function relTime(iso: string | null | undefined): string {
  if (!iso) return 'never';
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 90) return 'just now';
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  if (seconds < 86400 * 30) return `${Math.round(seconds / 86400)} d ago`;
  return shortDate(iso);
}
