// What the Super Admin has read, muted or pinned in the inbox. Kept in this browser only (a personal preference, like in a chat app).
import { useCallback, useEffect, useState } from 'react';
import type { HelpMessage } from './shared';

type Prefs = { read: Record<string, string>; muted: string[]; pinned: string[]; archived: string[] };
const KEY = 'jiib.hq.inbox';
const empty: Prefs = { read: {}, muted: [], pinned: [], archived: [] };
function load(): Prefs { try { return { ...empty, ...(JSON.parse(localStorage.getItem(KEY) || 'null') ?? {}) }; } catch { return empty; } }

export function useInboxPrefs() {
  const [prefs, setPrefs] = useState<Prefs>(load);
  useEffect(() => { const sync = () => setPrefs(load()); window.addEventListener('jiib:hq-inbox', sync); return () => window.removeEventListener('jiib:hq-inbox', sync); }, []);
  const update = useCallback((change: (p: Prefs) => Prefs) => {
    const next = change(load());
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
    setPrefs(next); window.dispatchEvent(new Event('jiib:hq-inbox'));
  }, []);
  const toggle = (list: 'muted' | 'pinned' | 'archived', id: string) => update((p) => ({ ...p, [list]: p[list].includes(id) ? p[list].filter((x) => x !== id) : [...p[list], id] }));
  const markRead = (id: string, at: string) => update((p) => ({ ...p, read: { ...p.read, [id]: at } }));
  return { prefs, toggle, markRead };
}

export type Thread = { schoolId: string; schoolName: string; messages: HelpMessage[]; last: HelpMessage; unread: number };
export const clean = (text: string) => text.replace(/^\[system administrator help\]\s*/i, '');

export function buildThreads(messages: HelpMessage[], read: Record<string, string>): Thread[] {
  const by = new Map<string, HelpMessage[]>();
  for (const m of messages) by.set(m.schoolId, [...(by.get(m.schoolId) ?? []), m]);
  return [...by.entries()].map(([schoolId, list]) => {
    const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const seen = read[schoolId] ?? '';
    return { schoolId, schoolName: sorted[0].schoolName, messages: sorted, last: sorted[sorted.length - 1], unread: sorted.filter((m) => m.direction === 'in' && m.createdAt > seen).length };
  }).sort((a, b) => b.last.createdAt.localeCompare(a.last.createdAt));
}
