// The overview of the whole system: key numbers, charts, and what needs the administrator's attention.
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import type { Hq } from './shared';
import { useBillingOverview, usePayments, useRegistrations } from './data';
import { Columns, Donut, HBars, KpiStrip, Meter, PageHead, Section, Spinner, Surface, num, ugx, usePath } from './ui';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function Dashboard({ hq }: { hq: Hq }) {
  const { go } = usePath();
  const totals = hq.analytics.data;
  const billing = useBillingOverview();
  const approved = usePayments('approved');
  const pending = usePayments('pending');
  const regs = useRegistrations();
  const devices = hq.devices.data ?? [];
  if (hq.analytics.isLoading) return <Spinner />;

  // Money collected in the last six months, from approved payments.
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1); return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: MONTHS[d.getMonth()], value: 0 }; });
  let yearTotal = 0;
  for (const p of approved.data ?? []) {
    const key = String(p.paid_on ?? p.submitted_at ?? '').slice(0, 7);
    const m = months.find((x) => x.key === key);
    if (m) m.value += Number(p.amount) || 0;
    if (key.startsWith(String(now.getFullYear()))) yearTotal += Number(p.amount) || 0;
  }

  const schools = billing.data?.schools ?? [];
  const status = new Map<string, number>();
  const plans = new Map<string, number>();
  for (const s of schools) { const k = s.billing?.status ?? 'unbilled'; status.set(k, (status.get(k) ?? 0) + 1); if (s.billing) plans.set(s.billing.plan, (plans.get(s.billing.plan) ?? 0) + 1); }
  const statusColor: Record<string, string> = { active: '#16a34a', trial: '#0ea5e9', overdue: '#f59e0b', read_only: '#f97316', suspended: '#ef4444', unbilled: '#94a3b8' };
  const planColor = ['#16a34a', '#0ea5e9', '#8b5cf6', '#f59e0b'];

  const pendingRegs = (regs.data ?? []).filter((r) => r.status === 'pending');
  const over = schools.filter((s) => { const p = billing.data?.plans[s.billing?.plan ?? '']; return p && (s.usage.learners > p.learners || (p.teachers !== null && s.usage.teachers > p.teachers)); });
  const dueSoon = schools.filter((s) => s.billing && ['overdue', 'read_only'].includes(s.billing.status));
  const attention = [
    pendingRegs.length > 0 && { text: `${pendingRegs.length} school${pendingRegs.length > 1 ? 's' : ''} waiting for approval`, to: 'billing/registrations' },
    (pending.data?.length ?? 0) > 0 && { text: `${pending.data!.length} payment${pending.data!.length > 1 ? 's' : ''} to approve`, to: 'billing/payments' },
    dueSoon.length > 0 && { text: `${dueSoon.length} school${dueSoon.length > 1 ? 's' : ''} overdue or read-only`, to: 'billing/subscriptions' },
    over.length > 0 && { text: `${over.length} school${over.length > 1 ? 's' : ''} over their plan limit`, to: 'billing/subscriptions' },
    (hq.blocked.data?.length ?? 0) > 0 && { text: `${hq.blocked.data!.length} blocked account${hq.blocked.data!.length > 1 ? 's' : ''}`, to: 'users' },
  ].filter(Boolean) as Array<{ text: string; to: string }>;

  const top = [...(totals?.schools ?? [])].sort((a, b) => b.studentCount - a.studentCount).slice(0, 7);
  const primary = (totals?.schools ?? []).filter((s) => s.schoolType === 'primary').length;
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';

  return <div data-testid="hq-dashboard">
    <PageHead title={greeting} subtitle={`${now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · here is how J-SCHOOLS is doing`} />
    <KpiStrip items={[
      { label: 'Schools', value: num(totals?.schoolCount ?? 0), hint: `${totals?.activeSchoolCount ?? 0} active · ${totals?.suspendedSchoolCount ?? 0} suspended` },
      { label: 'Students', value: num(totals?.studentCount ?? 0), hint: `${primary} primary · ${(totals?.schoolCount ?? 0) - primary} secondary` },
      { label: 'Staff accounts', value: num(totals?.staffCount ?? 0) },
      { label: `Collected ${now.getFullYear()}`, value: ugx(yearTotal), hint: 'Approved payments' },
      { label: 'Online now', value: num(devices.filter((d) => d.online).length), hint: hq.devices.isSuccess ? 'People signed in' : 'Tracking not set up', tone: 'text-primary' },
    ]} />

    {attention.length > 0
      ? <Section title="Needs your attention">{attention.map((a) => <button key={a.text} type="button" onClick={() => go(a.to)} className="flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left text-sm transition last:border-0 hover:bg-muted/50"><AlertCircle size={17} className="shrink-0 text-amber-500" /><span className="flex-1 font-medium">{a.text}</span><ArrowRight size={15} className="text-muted-foreground" /></button>)}</Section>
      : <Surface className="mb-6"><div className="flex items-center gap-3 px-4 py-3 text-sm"><CheckCircle2 size={17} className="text-primary" /><span className="font-medium">Everything is in order. Nothing needs your attention.</span></div></Surface>}

    <div className="grid gap-6 lg:grid-cols-5">
      <Section title="Money collected" desc="Approved payments, last 6 months" className="lg:col-span-3"><div className="p-5">{approved.isLoading ? <Spinner /> : <Columns data={months} format={(n) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : `${Math.round(n / 1000)}K`)} />}</div></Section>
      <Section title="Subscriptions" desc="Schools by status" className="lg:col-span-2"><div className="p-5">{billing.isLoading ? <Spinner /> : <Donut sub="schools" center={schools.length} data={[...status.entries()].map(([label, value]) => ({ label: label.replace('_', ' '), value, color: statusColor[label] }))} />}</div></Section>
    </div>
    <div className="grid gap-6 lg:grid-cols-5">
      <Section title="Largest schools" desc="By number of students" className="lg:col-span-3"><div className="p-5">{top.length ? <HBars data={top.map((s) => ({ label: s.name, value: s.studentCount }))} /> : <p className="text-sm text-muted-foreground">No schools yet.</p>}</div></Section>
      <Section title="Plans in use" className="lg:col-span-2"><div className="p-5">{billing.isLoading ? <Spinner /> : plans.size ? <Donut sub="plans" center={[...plans.values()].reduce((a, b) => a + b, 0)} data={[...plans.entries()].map(([k, value], i) => ({ label: billing.data?.plans[k]?.label ?? k, value, color: planColor[i % 4] }))} /> : <p className="text-sm text-muted-foreground">No school has picked a plan yet.</p>}</div></Section>
    </div>

    {schools.length > 0 && <Section title="Plan usage" desc="Learners against each school's plan limit">
      {[...schools].filter((s) => s.billing).sort((a, b) => b.usage.learners / (billing.data!.plans[b.billing!.plan]?.learners || 1) - a.usage.learners / (billing.data!.plans[a.billing!.plan]?.learners || 1)).slice(0, 6).map((s) => {
        const limit = billing.data!.plans[s.billing!.plan]?.learners || 1;
        return <button key={s.id} type="button" onClick={() => go(`schools/${s.id}/billing`)} className="flex w-full items-center gap-4 border-b border-border px-4 py-3 text-left transition last:border-0 hover:bg-muted/50"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{s.name}</p><div className="mt-1.5"><Meter percent={(s.usage.learners / limit) * 100} /></div></div><span className="shrink-0 text-xs tabular-nums text-muted-foreground">{s.usage.learners} / {limit}</span></button>;
      })}
    </Section>}
  </div>;
}
