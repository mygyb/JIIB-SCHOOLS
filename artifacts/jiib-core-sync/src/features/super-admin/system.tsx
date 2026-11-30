// System: name, version and build, health, what the system can do, and the administrator's activity log.
import { useHealthCheck, getHealthCheckQueryKey } from '@workspace/api-client-react';
import { Boxes, CheckCircle2, CircleAlert } from 'lucide-react';
import type { Hq } from './shared';
import { KpiStrip, PageHead, Pill, Row, Section, Spinner } from './ui';

export const FEATURES = [
  ['Marks & report cards', 'Termly marks, grading, class lists and printable report cards'], ['Primary and secondary portals', 'Each school uses the portal that fits its level'],
  ['Fees & receipts', 'Bursar finance records, receipts, balances and defaulters'], ['SchoolPay integration', 'Payments through SchoolPay are recorded automatically'],
  ['SMS', 'Announcements and fee reminders from assigned SMS credits'], ['Parent portal', 'Parents follow results, fees and chat with the school'],
  ['Push notifications', 'Phone alerts for staff, bursars and parents'], ['Billing & plans', 'Trials, plans, invoices, payments and read-only locking'],
  ['Installable app', 'Works on phones and computers, and updates itself'], ['Device & login control', 'See devices, sign people out, block accounts'],
] as const;
export const VERSION = '8.2.1';

export function SystemPage({ hq }: { hq: Hq }) {
  const health = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey() } });
  const ok = health.isSuccess;
  const built = typeof document !== 'undefined' ? new Date(document.lastModified).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  return <div data-testid="hq-system">
    <PageHead title="System" subtitle="About this installation" />
    <div className="mb-6 flex items-center gap-4 rounded-xl border border-border bg-card p-5">
      <img src="/icons/icon-192.png" alt="" width={64} height={64} className="h-16 w-16 rounded-2xl" />
      <div className="min-w-0 flex-1"><h2 className="font-display text-xl font-semibold">J-SCHOOLS</h2><p className="text-sm text-muted-foreground">School management for Uganda · by JIIB Technologies</p><div className="mt-2 flex flex-wrap gap-2"><Pill tone="blue">Version {VERSION}</Pill><Pill tone={ok ? 'green' : health.isError ? 'red' : 'muted'}>{ok ? 'All systems running' : health.isError ? 'Server not responding' : 'Checking…'}</Pill></div></div>
    </div>
    <KpiStrip items={[
      { label: 'Server', value: ok ? 'Healthy' : health.isError ? 'Down' : '…', tone: ok ? 'text-primary' : health.isError ? 'text-destructive' : '' },
      { label: 'Device tracking', value: hq.devices.isSuccess ? 'On' : 'Not set up', tone: hq.devices.isSuccess ? 'text-primary' : 'text-amber-600' },
      { label: 'Devices recorded', value: hq.devices.data?.length ?? 0 }, { label: 'Schools', value: hq.analytics.data?.schoolCount ?? 0 },
    ]} />
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="About"><Row label="System name" value="J-SCHOOLS" /><Row label="Version" value={VERSION} /><Row label="Last updated" value={built || '—'} /><Row label="Owner" value="JIIB Technologies" /><Row label="Contact" value="jschools.ug@gmail.com" /><Row label="Location" value="Wakiso, Uganda" /><Row label="Environment" value={window.location.hostname} /></Section>
      <Section title="Features">{FEATURES.map(([name, text]) => <Row key={name} label={<span className="flex items-center gap-2"><CheckCircle2 size={15} className="text-primary" />{name}</span>} hint={<span className="pl-[23px]">{text}</span>} />)}</Section>
    </div>
    <Section title="Activity log" desc="What you changed as administrator">
      {hq.audit.isLoading ? <Spinner /> : (hq.audit.data ?? []).length === 0 ? <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground"><Boxes size={16} />Nothing recorded yet.</p>
        : (hq.audit.data ?? []).slice(0, 60).map((a, i) => <Row key={i} label={a.action} hint={<span className="break-all">{a.target}{a.detail ? ` — ${a.detail}` : ''}</span>} value={new Date(a.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })} />)}
    </Section>
    {hq.audit.isError && <p className="flex items-center gap-2 text-sm text-amber-600"><CircleAlert size={15} />The activity log needs hq-setup.sql to be run once.</p>}
  </div>;
}
