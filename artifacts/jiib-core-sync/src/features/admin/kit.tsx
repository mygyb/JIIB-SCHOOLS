// Small building blocks for the school administrator's list pages (settings, You): a back header and WhatsApp-style rows.
import type { ReactNode } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useLocation } from 'wouter';

export function BackHead({ title, back, actions }: { title: string; back: string; actions?: ReactNode }) {
  const [, go] = useLocation();
  return <div className="mb-5 flex items-center gap-2">
    <button type="button" onClick={() => go(back)} aria-label="Back" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"><ArrowLeft size={20} /></button>
    <h1 className="min-w-0 flex-1 truncate font-display text-xl font-semibold tracking-tight">{title}</h1>
    {actions}
  </div>;
}

export function ListHead({ title }: { title: string }) {
  return <h1 className="mb-5 font-display text-2xl font-semibold tracking-tight">{title}</h1>;
}

export function List({ children, label }: { children: ReactNode; label?: string }) {
  return <section className="mb-5">{label && <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>}<div className="overflow-hidden rounded-2xl border border-border bg-card">{children}</div></section>;
}

export function Item({ icon, title, hint, to, onClick, trailing, tone }: { icon: ReactNode; title: string; hint?: string; to?: string; onClick?: () => void; trailing?: ReactNode; tone?: string }) {
  const [, go] = useLocation();
  const press = onClick ?? (to ? () => go(to) : undefined);
  const body = <>
    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone ?? 'bg-primary/10 text-primary'}`}>{icon}</span>
    <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium leading-tight">{title}</span>{hint && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{hint}</span>}</span>
    {trailing ?? (press ? <ChevronRight size={18} className="shrink-0 text-muted-foreground" /> : null)}
  </>;
  const cls = 'flex w-full items-center gap-3.5 border-b border-border px-4 py-3 text-left last:border-0';
  return press ? <button type="button" onClick={press} className={`${cls} transition hover:bg-muted/50`}>{body}</button> : <div className={cls}>{body}</div>;
}

export function Switch({ on, busy, onChange, label }: { on: boolean; busy?: boolean; onChange: (next: boolean) => void; label: string }) {
  return <span role="switch" aria-checked={on} aria-label={label} tabIndex={0} onClick={(e) => { e.stopPropagation(); if (!busy) onChange(!on); }} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!busy) onChange(!on); } }}
    className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${busy ? 'opacity-60' : ''} ${on ? 'bg-primary' : 'bg-muted-foreground/30'}`}>
    <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[1.4rem]' : 'left-0.5'}`} />
  </span>;
}
