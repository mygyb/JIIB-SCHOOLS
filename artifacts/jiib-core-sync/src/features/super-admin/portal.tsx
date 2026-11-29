// Super Admin shell: sidebar on large screens, a bottom bar with the main places plus a "More" sheet on phones, a three-dots menu, dark mode.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { Building2, HardDrive, LayoutDashboard, LogOut, MessageSquareText, Moon, MoreHorizontal, RefreshCw, Settings2, ShieldCheck, Sun, UsersRound, Wallet, MessagesSquare, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { HQ_PROOF_KEY, jiibApi } from '@/lib/jiib-api';
import { useHq } from './shared';
import { BASE, DotsMenu, usePath } from './ui';
import { buildThreads, useInboxPrefs } from './inbox-state';
import { useRegistrations, usePayments } from './data';
import { Dashboard } from './dashboard';
import { SchoolsRouter } from './schools';
import { BillingRouter } from './billing-pages';
import { InboxPage } from './inbox';
import { UsersPage } from './users';
import { SecurityPage } from './security';
import { SmsSection } from './sms-section';
import { StorageSection } from './storage-section';
import { SystemPage } from './system';

const NAV = [
  { key: '', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { key: 'schools', label: 'Schools', icon: Building2, group: 'Overview' },
  { key: 'billing', label: 'Billing', icon: Wallet, group: 'Overview' },
  { key: 'inbox', label: 'Inbox', icon: MessagesSquare, group: 'Overview' },
  { key: 'users', label: 'Users', icon: UsersRound, group: 'Manage' },
  { key: 'security', label: 'Devices & logins', icon: ShieldCheck, group: 'Manage' },
  { key: 'sms', label: 'SMS', icon: MessageSquareText, group: 'Manage' },
  { key: 'storage', label: 'Storage', icon: HardDrive, group: 'Manage' },
  { key: 'system', label: 'System', icon: Settings2, group: 'System' },
] as const;
const BOTTOM = ['', 'schools', 'inbox', 'billing'];
const IDLE_MS = 30 * 60_000;
const DARK_KEY = 'jiib.hq.dark';

async function leave(setLocation: (path: string) => void) {
  try { await supabase?.auth.signOut(); } catch { /* already signed out */ }
  ['jiib.school', 'jiib.role', 'jiib.userName', 'jiib.email'].forEach((key) => localStorage.removeItem(key));
  sessionStorage.removeItem('jiib.launched');
  sessionStorage.removeItem(HQ_PROOF_KEY);
  document.documentElement.classList.remove('dark');
  setLocation('/');
}

function useDark() {
  const [dark, setDark] = useState(() => { try { return localStorage.getItem(DARK_KEY) === '1'; } catch { return false; } });
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); try { localStorage.setItem(DARK_KEY, dark ? '1' : '0'); } catch { /* private mode */ } }, [dark]);
  return [dark, setDark] as const;
}

export function SuperAdminPortal() {
  const [, setLocation] = useLocation();
  const { parts, go } = usePath();
  const queryClient = useQueryClient();
  const refreshing = useIsFetching({ queryKey: ['hq'] }) > 0;
  const [verified, setVerified] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [dark, setDark] = useDark();
  const hq = useHq();
  const { prefs } = useInboxPrefs();
  const registrations = useRegistrations();
  const pendingPay = usePayments('pending');
  const section = parts[0] ?? '';
  const active = NAV.find((n) => n.key === section) ?? NAV[0];

  const unread = useMemo(() => buildThreads(hq.inbox.data ?? [], prefs.read).filter((t) => !prefs.muted.includes(t.schoolId)).reduce((t, x) => t + x.unread, 0), [hq.inbox.data, prefs]);
  const badges: Record<string, number> = {
    inbox: unread,
    billing: (registrations.data ?? []).filter((r) => r.status === 'pending').length + (pendingPay.data?.length ?? 0),
  };

  useEffect(() => {
    let cancelled = false;
    jiibApi<{ role: string }>('/api/auth/super-admin')
      .then((identity) => { if (identity.role !== 'super_admin') throw new Error('no'); if (!cancelled) setVerified(true); })
      .catch(() => { if (!cancelled) void leave(setLocation); });
    return () => { cancelled = true; };
  }, [setLocation]);

  useEffect(() => {
    if (!verified) return;
    let timer = window.setTimeout(() => void leave(setLocation), IDLE_MS);
    const reset = () => { window.clearTimeout(timer); timer = window.setTimeout(() => void leave(setLocation), IDLE_MS); };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    events.forEach((name) => window.addEventListener(name, reset, { passive: true }));
    return () => { window.clearTimeout(timer); events.forEach((name) => window.removeEventListener(name, reset)); };
  }, [verified, setLocation]);

  useEffect(() => {
    document.title = 'Administration';
    const robots = document.createElement('meta');
    robots.name = 'robots'; robots.content = 'noindex, nofollow';
    document.head.appendChild(robots);
    return () => { robots.remove(); };
  }, []);
  useEffect(() => { setMoreOpen(false); window.scrollTo({ top: 0 }); }, [parts.join('/')]);

  if (!verified) return <div className="min-h-screen bg-background" aria-busy="true" />;

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['hq'] });
  const menu = [
    { label: refreshing ? 'Refreshing…' : 'Refresh data', icon: <RefreshCw size={16} />, onClick: refresh },
    { label: dark ? 'Light mode' : 'Dark mode', icon: dark ? <Sun size={16} /> : <Moon size={16} />, onClick: () => setDark(!dark) },
    { label: 'Sign out', icon: <LogOut size={16} />, onClick: () => void leave(setLocation), danger: true },
  ];
  const fullBleed = section === 'inbox';
  const groups = ['Overview', 'Manage', 'System'] as const;
  const Item = ({ n, onDone }: { n: (typeof NAV)[number]; onDone?: () => void }) => {
    const on = n.key === active.key;
    return <button type="button" data-testid={`hq-nav-${n.key || 'dashboard'}`} aria-current={on ? 'page' : undefined} onClick={() => { go(n.key); onDone?.(); }}
      className={`group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${on ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
      {on && <span className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-primary" />}
      <n.icon size={18} aria-hidden="true" /><span className="flex-1 text-left">{n.label}</span>
      {badges[n.key] > 0 && <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground">{badges[n.key]}</span>}
    </button>;
  };

  return (
    <div className="min-h-screen bg-background text-foreground lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="flex items-center gap-3 px-5 py-5"><img src="/icons/icon-192.png" alt="" width={36} height={36} className="h-9 w-9 rounded-xl" /><div><p className="font-display text-base font-semibold leading-tight">J-SCHOOLS</p><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-muted-foreground">Administration</p></div></div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Administration">
          {groups.map((g) => <div key={g}><p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-muted-foreground/70">{g}</p><div className="space-y-0.5">{NAV.filter((n) => n.group === g).map((n) => <Item key={n.key} n={n} />)}</div></div>)}
        </nav>
        <div className="space-y-0.5 border-t border-border p-3">
          <button type="button" onClick={() => setDark(!dark)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">{dark ? <Sun size={18} /> : <Moon size={18} />}{dark ? 'Light mode' : 'Dark mode'}</button>
          <button type="button" data-testid="hq-signout" onClick={() => void leave(setLocation)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"><LogOut size={18} /> Sign out</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/60 bg-background/70 px-4 backdrop-blur-xl backdrop-saturate-150 sm:px-6">
          <div className="flex items-center gap-2.5 lg:hidden"><img src="/icons/icon-192.png" alt="" width={28} height={28} className="h-7 w-7 rounded-lg" /><span className="font-display text-base font-semibold">{active.label}</span></div>
          <p className="hidden text-sm font-medium text-muted-foreground lg:block">{active.label}</p>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Refresh" onClick={refresh} className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><RefreshCw size={17} className={refreshing ? 'animate-spin' : ''} /></button>
            <DotsMenu items={menu} label="Menu" />
          </div>
        </header>
        <main className={fullBleed ? 'flex-1 lg:pb-0' : 'mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-10'}>
          <Page section={section} hq={hq} />
        </main>
        {!(section === 'inbox' && parts[1]) && <nav aria-label="Administration" className="glass fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-md grid-cols-5 gap-1 rounded-full p-1.5 lg:hidden">
          {BOTTOM.map((key) => { const n = NAV.find((x) => x.key === key)!; const on = active.key === key; return <button key={key} type="button" data-testid={`hq-tab-${key || 'dashboard'}`} onClick={() => go(key)} aria-current={on ? 'page' : undefined} className={`relative flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-semibold transition ${on ? 'glass-chip text-foreground' : 'text-foreground/70'}`}>
            <span className="relative"><n.icon size={22} />{badges[key] > 0 && <span className="absolute -right-3 -top-1.5 min-w-4 rounded-full bg-primary px-1 text-center text-[9px] font-bold leading-4 text-primary-foreground ring-2 ring-card">{badges[key]}</span>}</span>{n.label}</button>; })}
          <button type="button" data-testid="hq-tab-more" onClick={() => setMoreOpen(true)} className={`flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-semibold transition ${BOTTOM.includes(active.key) ? 'text-foreground/70' : 'glass-chip text-foreground'}`}><MoreHorizontal size={22} />More</button>
        </nav>}
      </div>

      {moreOpen && <div className="fixed inset-0 z-50 flex items-end bg-black/40 lg:hidden" onClick={() => setMoreOpen(false)}>
        <div className="glass w-full rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
          <div className="mb-3 flex items-center justify-between"><p className="font-display text-base font-semibold">More</p><button type="button" aria-label="Close" onClick={() => setMoreOpen(false)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-muted"><X size={18} /></button></div>
          <div className="grid grid-cols-3 gap-2">{NAV.filter((n) => !BOTTOM.includes(n.key)).map((n) => <button key={n.key} type="button" onClick={() => { go(n.key); setMoreOpen(false); }} className="flex flex-col items-center gap-1.5 rounded-xl border border-border p-3 text-xs font-semibold hover:bg-muted"><n.icon size={22} className="text-primary" />{n.label}</button>)}</div>
          <div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={() => setDark(!dark)} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold">{dark ? <Sun size={16} /> : <Moon size={16} />}{dark ? 'Light mode' : 'Dark mode'}</button>
            <button type="button" onClick={() => void leave(setLocation)} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-destructive/40 text-sm font-semibold text-destructive"><LogOut size={16} />Sign out</button></div>
        </div>
      </div>}
    </div>
  );
}

function Page({ section, hq }: { section: string; hq: ReturnType<typeof useHq> }): ReactNode {
  switch (section) {
    case 'schools': return <SchoolsRouter hq={hq} />;
    case 'billing': return <BillingRouter hq={hq} />;
    case 'inbox': return <InboxPage hq={hq} />;
    case 'users': return <UsersPage hq={hq} />;
    case 'security': case 'devices': return <SecurityPage hq={hq} />;
    case 'sms': return <SmsSection />;
    case 'storage': return <StorageSection />;
    case 'system': return <SystemPage hq={hq} />;
    default: return <Dashboard hq={hq} />;
  }
}

void BASE;
