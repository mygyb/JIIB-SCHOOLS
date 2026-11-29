// Schools: a clean list, a fresh page to register one, a profile with the registration details, and one page per topic.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, ChevronRight, CreditCard, Eye, EyeOff, KeyRound, Plus, Power, Receipt, Search, Settings, Smartphone, Trash2, UsersRound, Wallet, Copy, Check } from 'lucide-react';
import { jiibApi } from '@/lib/jiib-api';
import type { Hq, PortfolioSchool } from './shared';
import { useBillingOverview, useRegistrations, STATUS_TONE } from './data';
import { Avatar, btn, btnDanger, btnGhost, DotsMenu, Empty, Field, inputCls, KpiStrip, Meter, Notice, PageHead, Pill, Row, Section, shortDate, Spinner, Surface, td, th, ugx, usePath, relTime } from './ui';
import { InvoicesTable, PaymentsTable, useRun } from './billing-pages';
import { UsersTable } from './users';
import { DevicesPanel } from './security';

function makePassword() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => alphabet[b % alphabet.length]).join('');
}
const suggestCode = (name: string) => { const w = name.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean); return w.length ? (w[0] + w.slice(1).map((x) => x[0]).join('')).slice(0, 10) : ''; };

export function SchoolsRouter({ hq }: { hq: Hq }) {
  const { parts } = usePath();
  if (parts[1] === 'new') return <NewSchool hq={hq} />;
  if (parts[1]) return <SchoolArea hq={hq} id={parts[1]} page={parts[2] ?? ''} />;
  return <SchoolList hq={hq} />;
}

// ------------------------------------------------------------------ list
function SchoolList({ hq }: { hq: Hq }) {
  const { go } = usePath();
  const billing = useBillingOverview();
  const [search, setSearch] = useState('');
  const [state, setState] = useState<'all' | 'active' | 'suspended'>('all');
  const schools = hq.analytics.data?.schools ?? [];
  const list = schools.filter((s) => (state === 'all' || (state === 'active') === s.active) && `${s.name} ${s.slug}`.toLowerCase().includes(search.toLowerCase()));
  const staffOf = (id: string) => (hq.staff.data ?? []).filter((x) => x.schoolId === id).length;
  const lastSeen = (id: string) => (hq.devices.data ?? []).find((d) => d.schoolId === id)?.lastSeen;
  const planOf = (id: string) => { const b = billing.data?.schools.find((s) => s.id === id)?.billing; return b ? billing.data?.plans[b.plan]?.label ?? b.plan : null; };
  if (hq.analytics.isLoading) return <Spinner />;
  const menu = (s: PortfolioSchool) => [
    { label: 'View profile', icon: <Building2 size={16} />, onClick: () => go(`schools/${s.id}`) },
    { label: 'Billing & subscription', icon: <CreditCard size={16} />, onClick: () => go(`schools/${s.id}/billing`) },
    { label: 'Invoices', icon: <Receipt size={16} />, onClick: () => go(`schools/${s.id}/invoices`) },
    { label: 'Payment receipts', icon: <Wallet size={16} />, onClick: () => go(`schools/${s.id}/receipts`) },
    { label: 'Staff', icon: <UsersRound size={16} />, onClick: () => go(`schools/${s.id}/staff`) },
    { label: 'Devices', icon: <Smartphone size={16} />, onClick: () => go(`schools/${s.id}/devices`) },
    { label: 'Settings', icon: <Settings size={16} />, onClick: () => go(`schools/${s.id}/settings`) },
  ];
  return <div>
    <PageHead title="Schools" subtitle={`${schools.length} school${schools.length === 1 ? '' : 's'} on J-SCHOOLS`} actions={<button type="button" data-testid="hq-register-school" className={btn} onClick={() => go('schools/new')}><Plus size={16} />Register school</button>} />
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <label className="relative min-w-[220px] flex-1"><Search size={15} className="absolute left-3 top-3 text-muted-foreground" aria-hidden="true" /><input aria-label="Search schools" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or code" className={`${inputCls} pl-9`} /></label>
      <div className="flex gap-1.5">{(['all', 'active', 'suspended'] as const).map((s) => <button key={s} type="button" onClick={() => setState(s)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${state === s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>{s}</button>)}</div>
    </div>
    <Surface>{list.length === 0 ? <Empty icon={<Building2 size={22} />} title="No schools found" text={search ? 'Try a different search.' : 'Register your first school to get started.'} action={!search ? <button type="button" className={btn} onClick={() => go('schools/new')}><Plus size={16} />Register school</button> : undefined} /> : <>
      <table className="hidden w-full text-sm md:table"><thead className="border-b border-border bg-muted/40"><tr><th className={th}>School</th><th className={th}>Type</th><th className={th}>Students</th><th className={th}>Staff</th><th className={th}>Plan</th><th className={th}>Last activity</th><th className={th}>Status</th><th className="w-12" /></tr></thead>
        <tbody className="divide-y divide-border">{list.map((s) => <tr key={s.id} data-testid={`hq-school-${s.slug}`} onClick={() => go(`schools/${s.id}`)} className="cursor-pointer transition hover:bg-muted/40">
          <td className={td}><span className="flex items-center gap-3"><Avatar name={s.name} src={s.logoUrl} /><span className="min-w-0"><span className="block truncate font-medium">{s.name}</span><span className="block text-xs text-muted-foreground">/{s.slug}</span></span></span></td>
          <td className={`${td} text-muted-foreground`}>{s.schoolType === 'primary' ? 'Primary' : 'Secondary'}</td><td className={`${td} tabular-nums`}>{s.studentCount}</td><td className={`${td} tabular-nums`}>{staffOf(s.id)}</td>
          <td className={td}>{planOf(s.id) ?? <span className="text-muted-foreground">—</span>}</td><td className={`${td} text-muted-foreground`}>{lastSeen(s.id) ? relTime(lastSeen(s.id)) : '—'}</td>
          <td className={td}>{s.active ? <Pill tone="green">Active</Pill> : <Pill tone="red">Suspended</Pill>}</td><td className="pr-3"><DotsMenu label={`Options for ${s.name}`} items={menu(s)} /></td></tr>)}</tbody></table>
      <ul className="divide-y divide-border md:hidden">{list.map((s) => <li key={s.id}><div onClick={() => go(`schools/${s.id}`)} className="flex cursor-pointer items-center gap-3 px-4 py-3"><Avatar name={s.name} src={s.logoUrl} size={44} /><div className="min-w-0 flex-1"><p className="flex items-center gap-2 truncate text-sm font-semibold">{s.name}{!s.active && <Pill tone="red">Suspended</Pill>}</p><p className="truncate text-xs text-muted-foreground">{s.schoolType === 'primary' ? 'Primary' : 'Secondary'} · {s.studentCount} students · {staffOf(s.id)} staff</p></div><DotsMenu label={`Options for ${s.name}`} items={menu(s)} /></div></li>)}</ul></>}</Surface>
  </div>;
}

// ------------------------------------------------------------------ register a school (its own page)
function NewSchool({ hq }: { hq: Hq }) {
  const { go } = usePath();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: '', code: '', type: '' as '' | 'primary' | 'secondary', adminName: '', email: '', password: '' });
  const [codeTouched, setCodeTouched] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | { id: string; name: string; code: string; email: string; password: string; existing: boolean; fixed?: boolean }>(null);
  const [copied, setCopied] = useState(false);
  void hq;
  const code = codeTouched ? f.code : suggestCode(f.name);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (f.password.length < 8) { setError('Choose a first password of at least 8 characters.'); return; }
    setBusy(true);
    try {
      const r = await jiibApi<{ id: string; existingAccount?: boolean }>('/api/schools', { method: 'POST', body: JSON.stringify({ name: f.name.trim(), slug: code.trim(), schoolType: f.type || 'secondary', initialAdminEmail: f.email.trim(), initialAdminName: f.adminName.trim() || undefined, initialPassword: f.password }) });
      setDone({ id: r.id, name: f.name.trim(), code: code.trim(), email: f.email.trim(), password: f.password, existing: Boolean(r.existingAccount) });
      await qc.invalidateQueries({ queryKey: ['hq'] });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not register this school.'); }
    setBusy(false);
  };
  if (done) {
    const text = `${done.name}\nWebsite: ${window.location.origin}\nSchool code: ${done.code}\nEmail: ${done.email}\nFirst password: ${done.password}\nPlease change the password after your first sign-in.`;
    return <div className="mx-auto max-w-xl">
      <div className="mb-6 text-center"><div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-primary"><Check size={28} /></div><h1 className="font-display text-2xl font-semibold">{done.name} is registered</h1><p className="mt-1 text-sm text-muted-foreground">Give the administrator these sign-in details privately.</p></div>
      {done.existing && !done.fixed && <Notice tone="info"><strong>{done.email}</strong> already had a sign-in account, so the password you typed was not applied. Their old password still works.<button type="button" className="mt-2 block font-semibold underline" onClick={() => void jiibApi(`/api/schools/${encodeURIComponent(done.id)}/admin-password`, { method: 'PUT', body: JSON.stringify({ email: done.email, password: done.password }) }).then(() => setDone({ ...done, fixed: true })).catch((c) => setError(c instanceof Error ? c.message : 'Failed.'))}>Set this password on the account</button></Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <Section><Row label="Website" value={window.location.origin} /><Row label="School code" value={<b className="text-foreground">{done.code}</b>} /><Row label="Email" value={done.email} /><Row label="First password" value={<b className="font-mono text-foreground">{done.password}</b>} /></Section>
      <div className="flex flex-wrap justify-center gap-2"><button type="button" className={btn} onClick={() => { void navigator.clipboard?.writeText(text); setCopied(true); }}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Copied' : 'Copy sign-in details'}</button><button type="button" className={btnGhost} onClick={() => go(`schools/${done.id}`)}>Open school</button><button type="button" className={btnGhost} onClick={() => { setDone(null); setF({ name: '', code: '', type: '', adminName: '', email: '', password: '' }); setCodeTouched(false); }}>Register another</button></div>
    </div>;
  }
  return <div className="mx-auto max-w-2xl">
    <PageHead title="Register a school" subtitle="Create the school and its first administrator account." back={{ label: 'Schools', to: 'schools' }} />
    <form onSubmit={submit}>
      {error && <Notice tone="error">{error}</Notice>}
      <Section title="School"><div className="grid gap-4 p-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="School name"><input required className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Kampala Parents School" /></Field></div>
        <Field label="School type"><select required data-testid="hq-new-school-type" className={inputCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as typeof f.type })}><option value="" disabled>Choose…</option><option value="secondary">Secondary school</option><option value="primary">Primary school</option></select></Field>
        <Field label="School code" hint="Used to sign in. Letters and numbers only."><input required className={inputCls} value={code} onChange={(e) => { setCodeTouched(true); setF({ ...f, code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }); }} /></Field>
      </div></Section>
      <Section title="School administrator" desc="Signs in with this email and password, and can change the password later."><div className="grid gap-4 p-4 sm:grid-cols-2">
        <Field label="Full name"><input required className={inputCls} value={f.adminName} onChange={(e) => setF({ ...f, adminName: e.target.value })} /></Field>
        <Field label="Email"><input required type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <div className="sm:col-span-2"><Field label="First password (at least 8 characters)"><div className="flex gap-2"><input required data-testid="hq-new-school-password" type={show ? 'text' : 'password'} minLength={8} autoComplete="new-password" className={inputCls} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <button type="button" aria-label={show ? 'Hide password' : 'Show password'} className={`${btnGhost} px-3`} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button><button type="button" data-testid="hq-generate-password" className={btnGhost} onClick={() => { setF({ ...f, password: makePassword() }); setShow(true); }}>Generate</button></div></Field></div>
      </div></Section>
      <div className="flex justify-end gap-2"><button type="button" className={btnGhost} onClick={() => go('schools')}>Cancel</button><button className={btn} disabled={busy}>{busy ? 'Creating…' : 'Create school'}</button></div>
    </form>
  </div>;
}

// ------------------------------------------------------------------ one school
function SchoolArea({ hq, id, page }: { hq: Hq; id: string; page: string }) {
  const { go } = usePath();
  const school = (hq.analytics.data?.schools ?? []).find((s) => s.id === id);
  if (hq.analytics.isLoading) return <Spinner />;
  if (!school) return <div><PageHead title="School not found" back={{ label: 'Schools', to: 'schools' }} /><Empty title="This school no longer exists" /></div>;
  const titles: Record<string, string> = { billing: 'Billing & subscription', invoices: 'Invoices', receipts: 'Payment receipts', staff: 'Staff', devices: 'Devices', settings: 'Settings' };
  if (page && titles[page]) {
    return <div>
      <PageHead title={titles[page]} subtitle={school.name} back={{ label: school.name, to: `schools/${id}` }} />
      {page === 'billing' && <SchoolBilling school={school} />}
      {page === 'invoices' && <InvoicesTable schoolId={id} />}
      {page === 'receipts' && <PaymentsTable schoolId={id} />}
      {page === 'staff' && <UsersTable hq={hq} schoolId={id} />}
      {page === 'devices' && <DevicesPanel hq={hq} schoolId={id} />}
      {page === 'settings' && <SchoolSettings school={school} hq={hq} />}
    </div>;
  }
  return <Profile school={school} hq={hq} go={go} />;
}

function Profile({ school, hq, go }: { school: PortfolioSchool; hq: Hq; go: (to: string) => void }) {
  const billing = useBillingOverview();
  const regs = useRegistrations();
  const reg = (regs.data ?? []).find((r) => r.school_id === school.id);
  const staff = (hq.staff.data ?? []).filter((s) => s.schoolId === school.id);
  const admin = staff.find((s) => s.role === 'admin');
  const b = billing.data?.schools.find((s) => s.id === school.id);
  const plan = b?.billing ? billing.data?.plans[b.billing.plan] : undefined;
  const online = (hq.devices.data ?? []).filter((d) => d.schoolId === school.id && d.online).length;
  const items = [
    { to: 'billing', icon: <CreditCard size={18} />, label: 'Billing & subscription', hint: plan ? `${plan.label} · ${b!.billing!.status.replace('_', ' ')}` : 'No plan yet' },
    { to: 'invoices', icon: <Receipt size={18} />, label: 'Invoices' }, { to: 'receipts', icon: <Wallet size={18} />, label: 'Payment receipts' },
    { to: 'staff', icon: <UsersRound size={18} />, label: 'Staff', hint: `${staff.length} account${staff.length === 1 ? '' : 's'}` },
    { to: 'devices', icon: <Smartphone size={18} />, label: 'Devices', hint: online ? `${online} online now` : undefined },
    { to: 'settings', icon: <Settings size={18} />, label: 'Settings', hint: 'Type, administrator password, suspend, delete' },
  ];
  return <div data-testid="hq-school-profile">
    <PageHead title="" back={{ label: 'Schools', to: 'schools' }} />
    <div className="-mt-6 mb-6 flex flex-wrap items-center gap-4"><Avatar name={school.name} src={school.logoUrl} size={72} />
      <div className="min-w-0 flex-1"><h1 className="font-display text-2xl font-semibold tracking-tight">{school.name}</h1><div className="mt-1.5 flex flex-wrap items-center gap-2">{school.active ? <Pill tone="green">Active</Pill> : <Pill tone="red">Suspended</Pill>}<Pill tone="blue">{school.schoolType === 'primary' ? 'Primary school' : 'Secondary school'}</Pill><span className="text-xs text-muted-foreground">/{school.slug}</span></div></div>
      <DotsMenu label="School options" items={items.map((i) => ({ label: i.label, icon: i.icon, onClick: () => go(`schools/${school.id}/${i.to}`) }))} /></div>
    <KpiStrip items={[{ label: 'Students', value: school.studentCount }, { label: 'Classes', value: school.classCount }, { label: 'Staff', value: staff.length }, { label: 'Online now', value: online, tone: online ? 'text-primary' : '' }]} />
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <Section title="Registration details" desc={reg ? 'As entered when the school registered' : 'Registered by the system administrator'}>
          <Row label="School name" value={reg?.school_name ?? school.name} /><Row label="School type" value={(reg?.school_type ?? school.schoolType) === 'primary' ? 'Primary school' : 'Secondary school'} />
          {reg && <Row label="Approximate students" value={reg.approx_students ?? '—'} />}
          <Row label="Administrator" value={reg?.admin_name ?? admin?.displayName ?? '—'} /><Row label="Email" value={reg?.email ?? admin?.email ?? '—'} />
          {reg && <><Row label="Phone" value={reg.phone || '—'} /><Row label="Address" value={reg.address || '—'} /><Row label="Registered" value={shortDate(reg.created_at)} /><Row label="Approved" value={shortDate(reg.decided_at)} /></>}
          <Row label="School code" value={b?.billing?.school_code ?? school.slug} />
        </Section>
      </div>
      <div><Section title="Manage">{items.map((i) => <Row key={i.to} label={<span className="flex items-center gap-3"><span className="text-primary">{i.icon}</span>{i.label}</span>} hint={i.hint ? <span className="pl-[30px]">{i.hint}</span> : undefined} action={<ChevronRight size={16} className="text-muted-foreground" />} onClick={() => go(`schools/${school.id}/${i.to}`)} />)}</Section></div>
    </div>
  </div>;
}

// ------------------------------------------------------------------ billing for one school
function SchoolBilling({ school }: { school: PortfolioSchool }) {
  const q = useBillingOverview();
  const ctl = useRun();
  const data = q.data;
  const entry = data?.schools.find((s) => s.id === school.id);
  const b = entry?.billing;
  const [plan, setPlan] = useState<string>('');
  const [cycle, setCycle] = useState('');
  const [status, setStatus] = useState('');
  const [trial, setTrial] = useState<string | null>(null);
  const [paid, setPaid] = useState<string | null>(null);
  if (q.isLoading || !data || !entry) return <Spinner />;
  const planKey = plan || b?.plan || 'starter';
  const cyc = cycle || b?.cycle || 'termly';
  const st = status || b?.status || 'trial';
  const info = data.plans[planKey];
  const day = (v?: string | null) => (v ? v.slice(0, 10) : '');
  const trialV = trial ?? day(b?.trial_ends_at); const paidV = paid ?? day(b?.expires_at);
  const over = entry.usage.learners > info.learners || (info.teachers !== null && entry.usage.teachers > info.teachers);
  return <>
    <Msg2 m={ctl.msg} />
    <KpiStrip items={[{ label: 'Status', value: <Pill tone={STATUS_TONE[b?.status ?? ''] ?? 'muted'}>{(b?.status ?? 'No plan').replace('_', ' ')}</Pill> }, { label: 'Paid until', value: shortDate(b?.expires_at) }, { label: 'Trial ends', value: shortDate(b?.trial_ends_at) }, { label: 'Learners', value: `${entry.usage.learners} / ${info.learners}`, tone: entry.usage.learners > info.learners ? 'text-destructive' : '' }]} />
    <Section title="Plan" desc="Pick the plan this school is on.">{Object.entries(data.plans).map(([key, p]) => <button key={key} type="button" onClick={() => setPlan(key)} className={`flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition last:border-0 hover:bg-muted/50 ${planKey === key ? 'bg-primary/5' : ''}`}>
      <span className={`grid h-5 w-5 place-items-center rounded-full border-2 ${planKey === key ? 'border-primary bg-primary' : 'border-border'}`}>{planKey === key && <Check size={12} className="text-primary-foreground" />}</span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{p.label}</span><span className="block text-xs text-muted-foreground">Up to {p.learners} learners · {p.teachers ? `${p.teachers} teachers` : 'unlimited teachers'}</span></span><span className="text-right text-sm tabular-nums">{ugx(p.termFee)}<span className="block text-xs text-muted-foreground">per term</span></span></button>)}</Section>
    <Section title="Subscription"><div className="grid gap-4 p-4 sm:grid-cols-2">
      <Field label="Billing cycle"><select className={inputCls} value={cyc} onChange={(e) => setCycle(e.target.value)}><option value="termly">Termly ({ugx(info.termFee)})</option><option value="yearly">Yearly ({ugx(info.yearFee)})</option></select></Field>
      <Field label="Status"><select className={inputCls} value={st} onChange={(e) => setStatus(e.target.value)}>{['trial', 'active', 'overdue', 'read_only', 'suspended'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select></Field>
      <Field label="Trial ends"><input type="date" className={inputCls} value={trialV} onChange={(e) => setTrial(e.target.value)} /></Field>
      <Field label="Paid until"><input type="date" className={inputCls} value={paidV} onChange={(e) => setPaid(e.target.value)} /></Field>
    </div>
      <div className="border-t border-border px-4 py-3"><div className="mb-1 flex justify-between text-xs"><span>Learners</span><span className="tabular-nums">{entry.usage.learners} / {info.learners}</span></div><Meter percent={(entry.usage.learners / info.learners) * 100} />
        <div className="mb-1 mt-3 flex justify-between text-xs"><span>Teachers</span><span className="tabular-nums">{entry.usage.teachers} / {info.teachers ?? 'no limit'}</span></div><Meter percent={info.teachers ? (entry.usage.teachers / info.teachers) * 100 : 0} />
        {over && <p className="mt-3 text-xs text-destructive">This school is already over the limits of this plan. It cannot add more until it upgrades or removes some.</p>}{!b && <p className="mt-3 text-xs text-muted-foreground">Saving starts the {data.trialDays}-day trial for this school.</p>}</div>
    </Section>
    <div className="flex justify-end"><button type="button" className={btn} disabled={ctl.busy} onClick={() => void ctl.run(async () => { await jiibApi(`/api/storage-admin/billing/${school.id}`, { method: 'PUT', body: JSON.stringify({ plan: planKey, cycle: cyc, status: st, trialEndsAt: trialV ? `${trialV}T23:59:59Z` : null, expiresAt: paidV ? `${paidV}T23:59:59Z` : null }) }); return 'Saved.'; })}>{ctl.busy ? 'Saving…' : 'Save changes'}</button></div>
  </>;
}
const Msg2 = ({ m }: { m: { ok: boolean; text: string } | null }) => (m ? <Notice tone={m.ok ? 'ok' : 'error'}>{m.text}</Notice> : null);

// ------------------------------------------------------------------ settings for one school
function SchoolSettings({ school, hq }: { school: PortfolioSchool; hq: Hq }) {
  const { go } = usePath();
  const ctl = useRun();
  const admins = (hq.staff.data ?? []).filter((s) => s.schoolId === school.id && s.role === 'admin');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [shown, setShown] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const [deleting, setDeleting] = useState(false);
  const target = email || admins[0]?.email || '';
  const isActive = school.active;
  return <>
    <Msg2 m={ctl.msg} />
    <Section title="General">
      <Row label="School type" hint="Decides whether this school uses the primary or secondary portal. It can only be changed before the school has students." action={<select aria-label="School type" data-testid="hq-school-type" className={`${inputCls} w-auto`} value={school.schoolType ?? 'secondary'} onChange={(e) => { const t = e.target.value; if (t !== (school.schoolType ?? 'secondary') && window.confirm(`Change ${school.name} to a ${t} school?`)) void ctl.run(async () => { await jiibApi(`/api/schools/${encodeURIComponent(school.id)}/type`, { method: 'PATCH', body: JSON.stringify({ schoolType: t }) }); return 'School type changed.'; }); }}><option value="secondary">Secondary</option><option value="primary">Primary</option></select>} />
      <Row label={isActive ? 'Suspend school' : 'Reactivate school'} hint={isActive ? 'Staff and parents cannot use the system while it is suspended. Records are kept.' : 'Lets staff and parents use the system again.'} action={<button type="button" data-testid="hq-toggle-school" className={isActive ? btnDanger : btn} onClick={() => { if (window.confirm(isActive ? `Suspend ${school.name}?` : `Reactivate ${school.name}?`)) void ctl.run(async () => { await jiibApi(`/api/schools/${encodeURIComponent(school.id)}/status`, { method: 'PATCH', body: JSON.stringify({ active: !isActive }) }); return isActive ? 'School suspended.' : 'School reactivated.'; }); }}><Power size={15} />{isActive ? 'Suspend' : 'Reactivate'}</button>} />
    </Section>
    {admins.length > 0 && <Section title="Administrator password" desc="Set a new password for an administrator who cannot sign in. Give it to them privately.">
      <div className="space-y-3 p-4" data-testid="hq-admin-password">
        {admins.length > 1 ? <select aria-label="Administrator" className={inputCls} value={target} onChange={(e) => setEmail(e.target.value)}>{admins.map((a) => <option key={a.email} value={a.email}>{a.displayName ? `${a.displayName} · ${a.email}` : a.email}</option>)}</select> : <p className="break-all text-sm font-medium">{admins[0].email}</p>}
        <div className="flex gap-2"><input data-testid="hq-admin-password-input" type={shown ? 'text' : 'password'} minLength={8} autoComplete="new-password" placeholder="New password (at least 8 characters)" className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} /><button type="button" className={btnGhost} onClick={() => { setPw(makePassword()); setShown(true); }}><KeyRound size={15} />Generate</button></div>
        <button type="button" data-testid="hq-admin-password-save" className={btn} disabled={pw.length < 8 || ctl.busy} onClick={() => void ctl.run(async () => { await jiibApi(`/api/schools/${encodeURIComponent(school.id)}/admin-password`, { method: 'PUT', body: JSON.stringify({ email: target, password: pw }) }); const text = `New password set for ${target}: ${pw}`; setPw(''); return text; })}>Set password</button>
      </div></Section>}
    <Section title="Danger zone" desc="Deleting removes the school with all its pupils, marks, fees, staff access and settings. This cannot be undone.">
      <div className="p-4" data-testid="hq-delete-zone">{!deleting ? <button type="button" data-testid="hq-delete-school" className={btnDanger} onClick={() => setDeleting(true)}><Trash2 size={15} />Delete this school…</button>
        : <div className="space-y-3"><Field label={`Type "${school.name}" to confirm`}><input data-testid="hq-delete-confirm" className={inputCls} value={confirmName} onChange={(e) => setConfirmName(e.target.value)} autoComplete="off" /></Field>
          <div className="flex gap-2"><button type="button" data-testid="hq-delete-confirm-button" className="inline-flex h-9 items-center gap-2 rounded-lg bg-destructive px-4 text-sm font-semibold text-destructive-foreground disabled:opacity-50" disabled={ctl.busy || confirmName.trim().toLowerCase() !== school.name.trim().toLowerCase()} onClick={() => void ctl.run(async () => { await jiibApi(`/api/schools/${encodeURIComponent(school.id)}`, { method: 'DELETE', body: JSON.stringify({ confirmName }) }); go('schools'); })}>Delete permanently</button><button type="button" className={btnGhost} onClick={() => setDeleting(false)}>Cancel</button></div></div>}</div>
    </Section>
  </>;
}

