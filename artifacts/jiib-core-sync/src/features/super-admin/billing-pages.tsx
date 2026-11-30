// Billing for the whole system, as tabbed tables: subscriptions, registrations, payments, invoices, terms and payee settings.
import { SearchBox } from '@/components/search-box';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Check, FilePlus2, Receipt, Search, Wallet, X } from 'lucide-react';
import { jiibApi } from '@/lib/jiib-api';
import type { Hq } from './shared';
import { useBillingOverview, useInvoices, usePayments, useRegistrations, STATUS_TONE, type Row } from './data';
import { Avatar, btn, btnDanger, DotsMenu, Empty, Field, inputCls, KpiStrip, Meter, Modal, Notice, PageHead, Pill, Row as ListRow, Section, shortDate, Spinner, Surface, Tabs, td, th, ugx, usePath } from './ui';

export function useRun() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (job: () => Promise<string | void>) => {
    setBusy(true); setMsg(null);
    try { const text = await job(); await qc.invalidateQueries({ queryKey: ['hq'] }); if (text) setMsg({ ok: true, text }); }
    catch (cause) { setMsg({ ok: false, text: cause instanceof Error ? cause.message : 'That did not work.' }); }
    finally { setBusy(false); }
  };
  return { msg, busy, run, clear: () => setMsg(null) };
}
const Msg = ({ m }: { m: { ok: boolean; text: string } | null }) => (m ? <Notice tone={m.ok ? 'ok' : 'error'}>{m.text}</Notice> : null);
const suits = (n?: number) => (n ? (n <= 150 ? 'Starter' : n <= 500 ? 'Growth' : 'Premium') : '');

// ------------------------------------------------------------------ payments table (also used on a school's receipts page)
export function PaymentsTable({ schoolId }: { schoolId?: string }) {
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const q = usePayments(status);
  const ctl = useRun();
  const [open, setOpen] = useState<Row | null>(null);
  const [expires, setExpires] = useState('');
  const [reason, setReason] = useState('');
  const rows = (q.data ?? []).filter((p) => !schoolId || p.school_id === schoolId);
  const approve = (p: Row) => ctl.run(async () => {
    const r = await jiibApi<{ expiresAt: string | null }>(`/api/storage-admin/payments/${p.id}/approve`, { method: 'POST', body: JSON.stringify({ amount: p.amount, ...(!p.invoice_id && expires ? { expiresAt: `${expires}T23:59:59Z` } : {}) }) });
    setOpen(null); return `Approved. ${p.school_name} is covered until ${r.expiresAt ? shortDate(r.expiresAt) : 'the end of this term'}.`;
  });
  const reject = (p: Row) => ctl.run(async () => { await jiibApi(`/api/storage-admin/payments/${p.id}/reject`, { method: 'POST', body: JSON.stringify({ note: reason }) }); setOpen(null); return 'Payment rejected. The school can see your reason.'; });
  return <>
    <div className="mb-3 flex gap-1.5">{(['pending', 'approved', 'rejected'] as const).map((s) => <button key={s} type="button" onClick={() => setStatus(s)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${status === s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>{s}</button>)}</div>
    <Msg m={ctl.msg} />
    <Surface>{q.isLoading ? <Spinner /> : rows.length === 0 ? <Empty icon={<Receipt size={22} />} title={status === 'pending' ? 'No payments waiting' : `No ${status} payments`} text={status === 'pending' ? 'Payments schools submit will show up here for approval.' : undefined} /> : <>
      <table className="hidden w-full text-sm md:table"><thead className="border-b border-border bg-muted/40"><tr>{!schoolId && <th className={th}>School</th>}<th className={th}>Amount</th><th className={th}>Channel</th><th className={th}>Transaction ID</th><th className={th}>Invoice</th><th className={th}>Paid on</th><th className="w-12" /></tr></thead>
        <tbody className="divide-y divide-border">{rows.map((p) => <tr key={p.id} onClick={() => { setOpen(p); setExpires(''); setReason(''); }} className="cursor-pointer hover:bg-muted/40">
          {!schoolId && <td className={`${td} font-medium`}>{p.school_name}</td>}<td className={`${td} font-semibold tabular-nums`}>{ugx(p.amount)}</td><td className={`${td} uppercase text-muted-foreground`}>{p.channel}</td><td className={`${td} font-mono text-xs`}>{p.transaction_id}</td><td className={`${td} text-muted-foreground`}>{p.invoice_no ?? '—'}</td><td className={`${td} text-muted-foreground`}>{shortDate(p.paid_on)}</td>
          <td className="pr-3"><DotsMenu items={[{ label: 'View details', onClick: () => { setOpen(p); setExpires(''); setReason(''); } }]} /></td></tr>)}</tbody></table>
      <ul className="divide-y divide-border md:hidden">{rows.map((p) => <li key={p.id}><button type="button" onClick={() => { setOpen(p); setExpires(''); setReason(''); }} className="flex w-full items-center gap-3 px-4 py-3 text-left"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p.school_name || ugx(p.amount)}</p><p className="truncate text-xs text-muted-foreground">{p.channel?.toUpperCase()} · {p.transaction_id} · {shortDate(p.paid_on)}</p></div><span className="text-sm font-semibold tabular-nums">{ugx(p.amount)}</span></button></li>)}</ul></>}</Surface>
    {open && <Modal title="Payment" onClose={() => setOpen(null)} footer={open.status === 'pending' ? <><button type="button" className={btnDanger} disabled={ctl.busy} onClick={() => void reject(open)}><X size={15} />Reject</button><button type="button" className={btn} disabled={ctl.busy || (!open.invoice_id && !expires)} onClick={() => void approve(open)}><Check size={15} />Approve</button></> : undefined}>
      <div className="mb-4 flex items-center gap-3"><Avatar name={open.school_name || '?'} size={44} /><div><p className="font-semibold">{open.school_name}</p><p className="text-2xl font-semibold tabular-nums">{ugx(open.amount)}</p></div><span className="ml-auto"><Pill tone={STATUS_TONE[open.status] ?? 'muted'}>{open.status}</Pill></span></div>
      <dl className="divide-y divide-border rounded-xl border border-border text-sm">{([['Channel', String(open.channel ?? '').toUpperCase()], ['Transaction ID', open.transaction_id], ['Paid on', shortDate(open.paid_on)], ['Paid by', open.payer_name || '—'], ['Invoice reference', open.invoice_no ?? 'None'], ['Submitted', shortDate(open.submitted_at)]] as [string, string][]).map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-3 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="break-all text-right font-medium">{v}</dd></div>)}</dl>
      {open.status === 'pending' && <div className="mt-4 space-y-3">
        {!open.invoice_id && <Field label="Subscription runs to" hint="This payment has no invoice, so choose the end date."><input type="date" className={inputCls} value={expires} onChange={(e) => setExpires(e.target.value)} /></Field>}
        <Field label="Reason (only if you reject)"><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Shown to the school" /></Field></div>}
    </Modal>}
  </>;
}

// ------------------------------------------------------------------ invoices table
export function InvoicesTable({ schoolId }: { schoolId?: string }) {
  const q = useInvoices();
  const ctl = useRun();
  const [status, setStatus] = useState('');
  const rows = (q.data ?? []).filter((i) => (!schoolId || i.school_id === schoolId) && (!status || i.status === status));
  const names = useBillingOverview().data?.schools ?? [];
  const nameOf = (id: string) => names.find((s) => s.id === id)?.name ?? '';
  return <>
    <div className="mb-3 flex gap-1.5">{['', 'unpaid', 'paid', 'void'].map((s) => <button key={s} type="button" onClick={() => setStatus(s)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${status === s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>{s || 'All'}</button>)}</div>
    <Msg m={ctl.msg} />
    <Surface>{q.isLoading ? <Spinner /> : rows.length === 0 ? <Empty icon={<Receipt size={22} />} title="No invoices" text="Invoices appear when a school picks a plan, or when you send them to all schools." /> : <>
      <table className="hidden w-full text-sm md:table"><thead className="border-b border-border bg-muted/40"><tr><th className={th}>Invoice</th>{!schoolId && <th className={th}>School</th>}<th className={th}>Amount</th><th className={th}>Status</th><th className={th}>Issued</th><th className={th}>Due</th><th className="w-12" /></tr></thead>
        <tbody className="divide-y divide-border">{rows.map((i) => <tr key={i.id} className="hover:bg-muted/40"><td className={`${td} font-mono text-xs font-semibold`}>{i.invoice_no}</td>{!schoolId && <td className={td}>{nameOf(i.school_id) || '—'}</td>}<td className={`${td} font-semibold tabular-nums`}>{ugx(i.amount)}</td><td className={td}><Pill tone={STATUS_TONE[i.status] ?? 'muted'}>{i.status}</Pill></td><td className={`${td} text-muted-foreground`}>{shortDate(i.issued_at)}</td><td className={`${td} text-muted-foreground`}>{shortDate(i.due_at)}</td>
          <td className="pr-3"><DotsMenu items={[{ label: 'Copy invoice number', onClick: () => void navigator.clipboard?.writeText(i.invoice_no) }, { label: 'Void invoice', icon: <Ban size={16} />, danger: true, hidden: i.status !== 'unpaid', onClick: () => { if (window.confirm(`Void invoice ${i.invoice_no}?`)) void ctl.run(async () => { await jiibApi(`/api/storage-admin/invoices/${i.id}`, { method: 'PUT', body: JSON.stringify({ status: 'void' }) }); return 'Invoice voided.'; }); } }]} /></td></tr>)}</tbody></table>
      <ul className="divide-y divide-border md:hidden">{rows.map((i) => <li key={i.id} className="flex items-center gap-3 px-4 py-3"><div className="min-w-0 flex-1"><p className="font-mono text-xs font-semibold">{i.invoice_no}</p><p className="truncate text-xs text-muted-foreground">{schoolId ? '' : `${nameOf(i.school_id)} · `}due {shortDate(i.due_at)}</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums">{ugx(i.amount)}</p><Pill tone={STATUS_TONE[i.status] ?? 'muted'}>{i.status}</Pill></div></li>)}</ul></>}</Surface>
  </>;
}

// ------------------------------------------------------------------ the tabs
function Subscriptions() {
  const { go } = usePath();
  const q = useBillingOverview();
  const [search, setSearch] = useState('');
  const data = q.data;
  if (q.isLoading) return <Spinner />;
  if (data && !data.ready) return <Notice tone="info">Run the billing SQL (20261127000000_school_billing.sql) in the Supabase SQL editor, then refresh.</Notice>;
  const list = (data?.schools ?? []).filter((s) => s.name.toLowerCase().includes(search.toLowerCase()));
  const count = (st: string) => (data?.schools ?? []).filter((s) => (s.billing?.status ?? 'unbilled') === st).length;
  return <>
    <KpiStrip items={[{ label: 'Paying (active)', value: count('active'), tone: 'text-primary' }, { label: 'On trial', value: count('trial') }, { label: 'Overdue / read-only', value: count('overdue') + count('read_only'), tone: count('overdue') + count('read_only') ? 'text-amber-600' : '' }, { label: 'Suspended', value: count('suspended') }, { label: 'No plan yet', value: count('unbilled') }]} />
    <SearchBox className="mb-3" label="Search schools" value={search} onChange={setSearch} placeholder="Search schools" />
    <Surface>{list.length === 0 ? <Empty title="No schools" /> : <>
      <table className="hidden w-full text-sm md:table"><thead className="border-b border-border bg-muted/40"><tr><th className={th}>School</th><th className={th}>Plan</th><th className={th}>Status</th><th className={th}>Learners</th><th className={th}>Paid until</th><th className="w-12" /></tr></thead>
        <tbody className="divide-y divide-border">{list.map((s) => { const plan = data!.plans[s.billing?.plan ?? '']; const pct = plan ? (s.usage.learners / plan.learners) * 100 : 0; const st = s.billing?.status ?? 'unbilled'; return <tr key={s.id} onClick={() => go(`schools/${s.id}/billing`)} className="cursor-pointer hover:bg-muted/40">
          <td className={td}><span className="flex items-center gap-3"><Avatar name={s.name} size={32} /><span className="font-medium">{s.name}</span></span></td>
          <td className={td}>{plan ? <>{plan.label}<span className="block text-xs capitalize text-muted-foreground">{s.billing!.cycle}</span></> : <span className="text-muted-foreground">—</span>}</td>
          <td className={td}><Pill tone={STATUS_TONE[st] ?? 'muted'}>{st.replace('_', ' ')}</Pill></td>
          <td className={`${td} w-48`}>{plan ? <><div className="mb-1 text-xs tabular-nums text-muted-foreground">{s.usage.learners} / {plan.learners}</div><Meter percent={pct} /></> : <span className="text-muted-foreground">{s.usage.learners}</span>}</td>
          <td className={`${td} text-muted-foreground`}>{shortDate(s.billing?.expires_at ?? s.billing?.trial_ends_at)}</td>
          <td className="pr-3"><DotsMenu items={[{ label: 'Manage subscription', onClick: () => go(`schools/${s.id}/billing`) }, { label: 'Invoices', onClick: () => go(`schools/${s.id}/invoices`) }, { label: 'Payment receipts', onClick: () => go(`schools/${s.id}/receipts`) }]} /></td></tr>; })}</tbody></table>
      <ul className="divide-y divide-border md:hidden">{list.map((s) => { const st = s.billing?.status ?? 'unbilled'; return <li key={s.id}><button type="button" onClick={() => go(`schools/${s.id}/billing`)} className="flex w-full items-center gap-3 px-4 py-3 text-left"><Avatar name={s.name} size={40} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{s.name}</p><p className="text-xs text-muted-foreground">{data!.plans[s.billing?.plan ?? '']?.label ?? 'No plan'} · {s.usage.learners} learners</p></div><Pill tone={STATUS_TONE[st] ?? 'muted'}>{st.replace('_', ' ')}</Pill></button></li>; })}</ul></>}</Surface>
  </>;
}

function Registrations() {
  const q = useRegistrations();
  const ctl = useRun();
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [open, setOpen] = useState<Row | null>(null);
  const [note, setNote] = useState('');
  const rows = (q.data ?? []).filter((r) => r.status === filter);
  const approve = (r: Row) => ctl.run(async () => {
    const out = await jiibApi<{ email?: { ok: boolean; error?: string } }>(`/api/storage-admin/registrations/${r.id}/approve`, { method: 'POST' });
    setOpen(null);
    if (!out.email?.ok) throw new Error(`${r.school_name} is approved, but the welcome e-mail was not sent: ${out.email?.error ?? 'unknown error'}`);
    return `${r.school_name} is approved and the welcome e-mail was sent.`;
  });
  const reject = (r: Row) => ctl.run(async () => { await jiibApi(`/api/storage-admin/registrations/${r.id}/reject`, { method: 'POST', body: JSON.stringify({ note }) }); setOpen(null); return 'Registration rejected.'; });
  return <>
    <div className="mb-3 flex gap-1.5">{(['pending', 'approved', 'rejected'] as const).map((s) => <button key={s} type="button" onClick={() => setFilter(s)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${filter === s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>{s}</button>)}</div>
    <Msg m={ctl.msg} />
    <Surface>{q.isLoading ? <Spinner /> : rows.length === 0 ? <Empty icon={<FilePlus2 size={22} />} title={filter === 'pending' ? 'No registrations waiting' : `No ${filter} registrations`} /> : <ul className="divide-y divide-border">{rows.map((r) => <li key={r.id}><button type="button" onClick={() => { setOpen(r); setNote(''); }} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-muted/50">
      <Avatar name={r.school_name} size={40} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{r.school_name}</p><p className="truncate text-xs text-muted-foreground">{r.school_type === 'primary' ? 'Primary' : 'Secondary'} · about {r.approx_students ?? '?'} students{r.approx_students ? ` · suits ${suits(r.approx_students)}` : ''}</p></div><span className="shrink-0 text-xs text-muted-foreground">{shortDate(r.created_at)}</span></button></li>)}</ul>}</Surface>
    {open && <Modal title="School registration" onClose={() => setOpen(null)} footer={open.status === 'pending' ? <><button type="button" className={btnDanger} disabled={ctl.busy} onClick={() => void reject(open)}>Reject</button><button type="button" className={btn} disabled={ctl.busy} onClick={() => void approve(open)}><Check size={15} />Approve school</button></> : undefined}>
      <div className="mb-4 flex items-center gap-3"><Avatar name={open.school_name} size={48} /><div><p className="font-display text-lg font-semibold">{open.school_name}</p><Pill tone={STATUS_TONE[open.status] ?? 'muted'}>{open.status}</Pill></div></div>
      <dl className="divide-y divide-border rounded-xl border border-border text-sm">{([['School type', open.school_type === 'primary' ? 'Primary school' : 'Secondary school'], ['Approximate students', `${open.approx_students ?? '—'}${open.approx_students ? ` (suits ${suits(open.approx_students)})` : ''}`], ['Administrator', open.admin_name], ['Email', open.email], ['Phone', open.phone], ['Address', open.address || '—'], ['Registered', shortDate(open.created_at)]] as [string, string][]).map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-3 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="break-all text-right font-medium">{v}</dd></div>)}</dl>
      {open.status === 'pending' && <div className="mt-4"><Field label="Reason (only if you reject)"><input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>}
    </Modal>}
  </>;
}

function Terms() {
  const ctl = useRun();
  const [termKey, setTermKey] = useState(''); const [startD, setStartD] = useState(''); const [endD, setEndD] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [report, setReport] = useState<string[]>([]);
  const qc = useQueryClient();
  const [data, setData] = useState<{ schools: Row[]; suggested: string } | null>(null);
  const [loaded, setLoaded] = useState(false);
  if (!loaded) { setLoaded(true); void jiibApi<{ schools: Row[]; suggested: string }>('/api/storage-admin/terms').then(setData).catch(() => undefined); }
  const batches = useQuery({ queryKey: ['term-batches'], queryFn: () => jiibApi<{ batches: Array<{ id: string; at: string; termKey: string; pruneAfter: string; pruned: boolean; undoneAt: string | null; canUndo: boolean; schools: Array<{ name: string; carried: number; deletes: string[] }> }> }>('/api/storage-admin/term-batches'), retry: 0 });
  const undo = (id: string, termKey: string) => { if (window.confirm(`Undo the opening of ${termKey}? Every school goes back to its previous term, and anything entered in ${termKey} is removed.`)) void ctl.run(async () => { const r = await jiibApi<{ results: string[] }>('/api/storage-admin/open-term/undo', { method: 'POST', body: JSON.stringify({ batchId: id }) }); setReport(r.results); await batches.refetch(); return 'Term opening undone.'; }); };
  const key = termKey || data?.suggested || '';
  const ids = picked.length ? picked : (data?.schools ?? []).map((s) => s.id);
  return <>
    <Msg m={ctl.msg} />
    <Section title="Open a new term" desc="Closes each school's current term, opens the next one and brings the students along. The 21-day free trial counts from the date the term starts. The term before the previous one is deleted for good after 3 days; until then you can undo.">
      <div className="grid gap-4 p-4 sm:grid-cols-3"><Field label="Term (for example 2027-T1)"><input className={inputCls} value={key} onChange={(e) => setTermKey(e.target.value)} /></Field><Field label="Term starts"><input type="date" className={inputCls} value={startD} onChange={(e) => setStartD(e.target.value)} /></Field><Field label="Term ends"><input type="date" className={inputCls} value={endD} onChange={(e) => setEndD(e.target.value)} /></Field></div>
      <div className="border-t border-border px-4 py-3"><p className="mb-2 text-xs font-semibold text-muted-foreground">Schools ({picked.length ? `${picked.length} chosen` : 'all'})</p><div className="flex flex-wrap gap-2">{(data?.schools ?? []).map((s) => <button key={s.id} type="button" onClick={() => setPicked((x) => x.includes(s.id) ? x.filter((i) => i !== s.id) : [...x, s.id])} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${picked.includes(s.id) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{s.name} · {s.activeTerm || 'none'}</button>)}</div></div>
      <div className="flex justify-end border-t border-border p-4"><button type="button" className={btn} disabled={ctl.busy || !key || !startD || !endD} onClick={() => { if (window.confirm(`Open ${key} for ${picked.length ? picked.length : 'ALL'} school(s)?`)) void ctl.run(async () => { const r = await jiibApi<{ results: Row[] }>('/api/storage-admin/open-term', { method: 'POST', body: JSON.stringify({ termKey: key, schoolIds: ids, startDate: `${startD}T00:00:00Z`, endDate: `${endD}T23:59:59Z` }) }); setReport(r.results.map((x) => `${(data?.schools ?? []).find((sc) => sc.id === x.schoolId)?.name ?? x.schoolId}: ${x.result}`)); await qc.invalidateQueries({ queryKey: ['hq'] }); await batches.refetch(); return 'Term opened.'; }); }}>{ctl.busy ? 'Opening…' : 'Open term'}</button></div>
    </Section>
    <Section title="Recent openings" desc="Undo works until the old term is deleted.">
      <Surface>
        {(batches.data?.batches ?? []).map((b) => <ListRow key={b.id} label={`${b.termKey} · ${shortDate(b.at)}`} hint={b.undoneAt ? 'Undone' : b.pruned ? 'Old term deleted, cannot be undone' : `${b.schools.length} school(s) · ${b.schools.reduce((t, x) => t + x.carried, 0)} students brought over · old term deleted ${shortDate(b.pruneAfter)}`} action={b.canUndo ? <button type="button" className={btnDanger} disabled={ctl.busy} onClick={() => undo(b.id, b.termKey)}>Undo</button> : undefined} />)}
        {!batches.isLoading && !(batches.data?.batches ?? []).length && <Empty title="No term has been opened yet" />}
      </Surface>
    </Section>
    {report.length > 0 && <Section title="Result">{report.map((r) => <ListRow key={r} label={r} />)}</Section>}
    <Section title="Send invoices to all schools" desc="Optional. Schools normally pick a plan themselves and get their own reference. Use this to send everyone an invoice before a term. Schools that already have an invoice for that term are skipped."><InvoiceIssuer /></Section>
  </>;
}

function InvoiceIssuer() {
  const ctl = useRun();
  const [termKey, setTermKey] = useState(''); const [start, setStart] = useState('');
  return <div className="p-4"><Msg m={ctl.msg} /><div className="grid gap-4 sm:grid-cols-3"><Field label="Term"><input className={inputCls} placeholder="2027-T1" value={termKey} onChange={(e) => setTermKey(e.target.value)} /></Field><Field label="Term starts"><input type="date" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
    <div className="flex items-end"><button type="button" className={btn} disabled={ctl.busy || !termKey || !start} onClick={() => { if (window.confirm(`Issue ${termKey} invoices to all schools?`)) void ctl.run(async () => { const r = await jiibApi<{ issued: Row[] }>('/api/storage-admin/invoices/issue', { method: 'POST', body: JSON.stringify({ termKey, startDate: `${start}T00:00:00Z` }) }); return `${r.issued.length} invoice(s) issued, ${r.issued.filter((x) => x.sent).length} sent.`; }); }}>Issue invoices</button></div></div></div>;
}

function PayeeSettings() {
  const ctl = useRun();
  const [data, setData] = useState<Record<string, string> | null>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const plans = useBillingOverview().data?.plans;
  if (!loaded) { setLoaded(true); void jiibApi<Record<string, string>>('/api/storage-admin/billing-settings').then(setData).catch(() => undefined); }
  const v = { ...(data ?? {}), ...edit };
  const labels: Record<string, string> = { mtnNumber: 'MTN MoMo number', mtnName: 'MTN registered name', airtelNumber: 'Airtel Money number', airtelName: 'Airtel registered name', bankName: 'Bank', accountName: 'Account name', accountNumber: 'Account number', whatsapp: 'WhatsApp (e.g. 256762971094)', note: 'Extra note' };
  return <>
    <Msg m={ctl.msg} />
    <Section title="Where schools pay" desc="Shown to schools on their billing page.">
      <div className="grid gap-4 p-4 sm:grid-cols-2">{Object.keys(labels).filter((k) => data && k in data).map((k) => <Field key={k} label={labels[k]}><input className={inputCls} value={v[k] ?? ''} onChange={(e) => setEdit((x) => ({ ...x, [k]: e.target.value }))} /></Field>)}</div>
      <div className="flex justify-end border-t border-border p-4"><button type="button" className={btn} disabled={ctl.busy} onClick={() => void ctl.run(async () => { await jiibApi('/api/storage-admin/billing-settings', { method: 'PUT', body: JSON.stringify(v) }); return 'Saved.'; })}>Save</button></div>
    </Section>
    {plans && <Section title="Plans">{Object.entries(plans).map(([k, p]) => <ListRow key={k} label={p.label} hint={`Up to ${p.learners} learners · ${p.teachers ? `${p.teachers} teachers` : 'unlimited teachers'}`} value={<span className="text-foreground">{ugx(p.termFee)} / term<span className="block text-xs text-muted-foreground">{ugx(p.yearFee)} / year</span></span>} />)}</Section>}
  </>;
}

export function BillingRouter({ hq }: { hq: Hq }) {
  const { parts, go } = usePath();
  const regs = useRegistrations();
  const pay = usePayments('pending');
  const tab = parts[1] ?? 'subscriptions';
  void hq;
  return <div>
    <PageHead title="Billing" subtitle="Subscriptions, payments and invoices for every school" actions={<span className="hidden text-muted-foreground sm:inline"><Wallet size={18} /></span>} />
    <Tabs active={tab} onPick={(k) => go(`billing/${k}`)} tabs={[
      { key: 'subscriptions', label: 'Subscriptions' },
      { key: 'registrations', label: 'Registrations', count: (regs.data ?? []).filter((r) => r.status === 'pending').length || '' },
      { key: 'payments', label: 'Payments', count: pay.data?.length || '' },
      { key: 'invoices', label: 'Invoices' }, { key: 'terms', label: 'Terms' }, { key: 'settings', label: 'Settings' },
    ]} />
    {tab === 'subscriptions' && <Subscriptions />}{tab === 'registrations' && <Registrations />}{tab === 'payments' && <PaymentsTable />}{tab === 'invoices' && <InvoicesTable />}{tab === 'terms' && <Terms />}{tab === 'settings' && <PayeeSettings />}
  </div>;
}
