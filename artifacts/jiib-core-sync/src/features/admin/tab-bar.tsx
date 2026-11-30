// The administrator's floating glass bar. It slides away while the menu is open and slides back when it closes.
import { Link } from 'wouter';
import { CreditCard, LayoutDashboard, LifeBuoy, School } from 'lucide-react';

const TABS = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { key: 'settings', label: 'School', href: '/school-settings', icon: School },
  { key: 'billing', label: 'Billing', href: '/billing', icon: CreditCard },
  { key: 'support', label: 'Support', href: '/support', icon: LifeBuoy },
] as const;

export function activeTab(location: string): string {
  if (location.startsWith('/school-settings') || location === '/settings') return 'settings';
  if (location.startsWith('/billing')) return 'billing';
  if (location.startsWith('/support')) return 'support';
  if (location.startsWith('/you') || location === '/account-settings' || location === '/system-settings') return 'you';
  return 'dashboard';
}

export function AdminTabBar({ location, hidden, userName, logoUrl }: { location: string; hidden: boolean; userName: string; logoUrl?: string | null }) {
  const active = activeTab(location);
  const initials = userName.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
  const item = (on: boolean) => `relative flex flex-col items-center gap-0.5 rounded-full px-1 py-2 text-[10px] font-semibold transition ${on ? 'glass-chip text-foreground' : 'text-foreground/60'}`;
  return <nav aria-label="Main" aria-hidden={hidden} data-testid="admin-tab-bar" className={`glass fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-lg grid-cols-5 gap-1 rounded-full p-1.5 transition-all duration-200 ease-out ${hidden ? 'pointer-events-none translate-y-[160%] opacity-0' : 'translate-y-0 opacity-100'}`}>
    {TABS.map(({ key, label, href, icon: Icon }) => <Link key={key} href={href} data-testid={`tab-${key}`} tabIndex={hidden ? -1 : 0} aria-current={active === key ? 'page' : undefined} className={item(active === key)}><Icon size={22} strokeWidth={active === key ? 2.4 : 1.9} />{label}</Link>)}
    <Link href="/you" data-testid="tab-you" tabIndex={hidden ? -1 : 0} aria-current={active === 'you' ? 'page' : undefined} className={item(active === 'you')}>
      {logoUrl ? <img src={logoUrl} alt="" className="h-[22px] w-[22px] rounded-full bg-white object-contain" /> : <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">{initials}</span>}You
    </Link>
  </nav>;
}
