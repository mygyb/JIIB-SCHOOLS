// School side of billing: what is owed, how to pay, submit a payment, and download invoices and receipts.
import { useState } from 'react';
import { Check, Copy, Download, FileText, Landmark, MessageCircle, CreditCard, Receipt, Gauge, Wallet } from 'lucide-react';
import { useLocation } from 'wouter';
import { DotsMenu, Empty, KpiStrip, Meter, PageHead, Pill, Section, Row, Surface, Tabs, btn, btnGhost, type MenuItem } from '@/features/super-admin/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { jiibApi } from '@/lib/jiib-api';
import { downloadPdf } from '@/features/report-studio/report-output';
import { JSCHOOLS_SEAL } from '@/lib/jschools-seal';

export type BillingStatus = { state: string; locked: boolean; expiresAt?: string | null; trialEndsAt?: string | null; dueAt?: string | null; daysLeft?: number | null; invoiceNo?: string | null };
type Invoice = { id: string; invoice_no: string; term_key: string; plan: string; cycle: string; amount: number; status: string; issued_at: string; due_at: string; paid_amount: number; runs_to: string };
type Payment = { id: string; invoice_id: string | null; channel: string; transaction_id: string; amount: number; paid_on: string; status: string; submitted_at: string; receipt_no: string | null; note: string | null };
type Payee = { bankName: string; accountName: string; accountNumber: string; mtnNumber: string; mtnName: string; airtelNumber: string; airtelName: string; note: string };
type Overview = {
  schoolName: string; billing: null | { school_code: string | null; plan: string; cycle: string; expires_at: string | null };
  access: BillingStatus; payee: Payee; termKey: string; plans: Record<string, { label: string; learners: number; teachers: number | null; termFee: number; yearFee: number }>;
  usage: { learners: number; teachers: number }; invoices: Invoice[]; payments: Payment[];
};

const ugx = (n: number) => `UGX ${Number(n).toLocaleString('en-US')}`;
const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const CHANNEL: Record<string, string> = { bank: 'Bank', mtn: 'MTN MoMo', airtel: 'Airtel Money' };
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function useBillingStatus(schoolId: string | undefined, enabled: boolean) {
  return useQuery({ queryKey: ['billing-status', schoolId], enabled: enabled && Boolean(schoolId), refetchInterval: 120_000, retry: false,
    queryFn: () => jiibApi<BillingStatus>(`/api/schools/${schoolId}/billing/status`) });
}

export function BillingBanner({ status, privileged }: { status?: BillingStatus; privileged: boolean }) {
  if (!status) return null;
  const { state, daysLeft } = status;
  let tone = '', text = '';
  if (status.locked) { tone = 'bg-red-50 text-red-800'; const why = state === 'trial_ended' ? 'Your free trial has ended' : 'Your subscription has expired'; text = privileged ? `${why}, so the portal is read-only. You can view records but cannot add students, record payments, enter marks or create reports. Tap here to subscribe.` : 'The school subscription has ended, so records are read-only. Please tell your school administrator or bursar to subscribe.'; }
  else if (!privileged) return null;
  else if (state === 'trial') { tone = 'bg-blue-50 text-blue-800'; text = `Free trial for this term: ${daysLeft ?? 0} day${daysLeft === 1 ? '' : 's'} left (ends ${day(status.trialEndsAt)}). Subscribe before it ends to avoid interruption.`; }
  else if (state === 'trial_ended') { tone = 'bg-amber-50 text-amber-900'; text = 'Your free trial has ended. Subscribe to keep using the portal.'; }
  else if (state === 'invoice_due') { tone = 'bg-amber-50 text-amber-900'; text = `Invoice ${status.invoiceNo ?? ''} is due on ${day(status.dueAt)}. Open Billing to pay.`; }
  else if (state === 'overdue') { tone = 'bg-red-50 text-red-800'; text = `Invoice ${status.invoiceNo ?? ''} is overdue (was due ${day(status.dueAt)}). The portal becomes read-only soon. Open Billing to pay.`; }
  else if (state === 'paid' && status.expiresAt) { tone = 'bg-emerald-50 text-emerald-800'; text = `Subscription active until ${day(status.expiresAt)}.`; }
  else return null;
  return <a href="/billing" className={`mb-4 block rounded-lg px-4 py-2.5 text-sm font-medium ${tone}`} data-testid="billing-banner">{text}</a>;
}

const sheet = (title: string, body: string) => `<div style="width:794px;min-height:1000px;box-sizing:border-box;padding:56px;font-family:Arial,sans-serif;color:#1a2b5c;background:#fff;position:relative">
<div style="display:flex;align-items:center;gap:14px;border-bottom:3px solid #1a2b5c;padding-bottom:16px"><img src="${JSCHOOLS_SEAL}" style="width:64px;height:64px"/><div><div style="font-size:26px;font-weight:700">J-SCHOOLS</div><div style="font-size:12px;color:#555">School management platform</div></div><div style="margin-left:auto;font-size:24px;font-weight:700">${title}</div></div>${body}
<div style="position:absolute;left:56px;right:56px;bottom:30px;font-size:11px;color:#777;text-align:center">This document was generated by J-SCHOOLS.</div></div>`;
const row = (a: string, b: string) => `<tr><td style="padding:8px 0;color:#555;width:200px">${a}</td><td style="padding:8px 0;font-weight:600">${b}</td></tr>`;

async function invoicePdf(o: Overview, i: Invoice) {
  const p = o.payee;
  const html = sheet('INVOICE', `<table style="width:100%;margin-top:28px;font-size:14px;border-collapse:collapse">${row('Invoice no.', esc(i.invoice_no))}${row('School', esc(o.schoolName))}${row('School code', esc(o.billing?.school_code))}${row('Term', esc(i.term_key))}${row('Plan', esc(o.plans[i.plan]?.label ?? i.plan))}${row('Issued', day(i.issued_at))}${row('Covers', i.cycle === 'yearly' ? 'Full year' : 'One term')}${row('Runs until (once paid)', day(i.runs_to))}${row('Amount', `<span style="font-size:20px">${ugx(i.amount)}</span>`)}${row('Paid so far', ugx(i.paid_amount))}</table>
<div style="margin-top:28px;padding:16px;background:#eef2f9;border-radius:8px;font-size:13px;line-height:1.7"><b>How to pay</b><br/>Use <b>${esc(i.invoice_no)}</b> as the reason or reference.<br/>${p.bankName ? `Bank: ${esc(p.bankName)} · ${esc(p.accountName)} · ${esc(p.accountNumber)}<br/>` : ''}${p.mtnNumber ? `MTN MoMo: ${esc(p.mtnNumber)} (${esc(p.mtnName)})<br/>` : ''}${p.airtelNumber ? `Airtel Money: ${esc(p.airtelNumber)} (${esc(p.airtelName)})<br/>` : ''}${p.note ? `${esc(p.note)}<br/>` : ''}Then open Billing in your portal and press Submit payment.</div>`);
  await downloadPdf([html], `Invoice-${i.invoice_no}.pdf`);
}
async function receiptPdf(o: Overview, pay: Payment) {
  const inv = o.invoices.find((i) => i.id === pay.invoice_id);
  const html = sheet('RECEIPT', `<table style="width:100%;margin-top:28px;font-size:14px;border-collapse:collapse">${row('Receipt no.', esc(pay.receipt_no))}${row('School', esc(o.schoolName))}${row('School code', esc(o.billing?.school_code))}${inv ? row('For invoice', esc(inv.invoice_no)) : ''}${row('Paid via', CHANNEL[pay.channel] ?? pay.channel)}${row('Transaction ID', esc(pay.transaction_id))}${row('Date paid', day(pay.paid_on))}${row('Amount received', `<span style="font-size:20px">${ugx(pay.amount)}</span>`)}${row('Subscription runs until', day(o.billing?.expires_at))}</table><p style="margin-top:36px;font-size:14px">Thank you for your payment.</p>`);
  await downloadPdf([html], `Receipt-${pay.receipt_no}.pdf`);
}

// Pull the transaction id and amount out of a pasted mobile-money or bank confirmation SMS.
function readSms(sms: string) {
  const id = /(?:TID|Trans(?:action)?\s*(?:ID|Id|No)?|Ref(?:erence)?|Txn\s*ID)[:\s.]*([A-Z0-9]{6,})/i.exec(sms)?.[1] ?? /\b(\d{9,12})\b/.exec(sms)?.[1] ?? '';
  const amount = /(?:UGX|Ugx|USh)\s*([\d,]+)/i.exec(sms)?.[1] ?? /([\d,]{4,})\s*(?:UGX|Ugx|USh)/i.exec(sms)?.[1] ?? '';
  const channel = /airtel/i.test(sms) ? 'airtel' : /mtn|momo|mobile money/i.test(sms) ? 'mtn' : /bank/i.test(sms) ? 'bank' : '';
  return { id: id.toUpperCase(), amount: amount.replace(/,/g, ''), channel };
}

export function Logo({ kind, size = 'md' }: { kind: string; size?: 'sm' | 'md' }) {
  const h = size === 'sm' ? 'h-7 text-[11px]' : 'h-9 text-xs';
  if (kind === 'mtn' || kind === 'airtel') return <img src={`/pay/${kind}.png`} alt={kind === 'mtn' ? 'MTN MoMo' : 'Airtel Money'} className={`${size === 'sm' ? 'h-8' : 'h-11'} w-auto rounded-md`} />;
  return <span className={`inline-flex ${h} items-center gap-1.5 rounded-full bg-[#1a2b5c] px-3 font-bold text-white`}><Landmark size={size === 'sm' ? 12 : 14} />Bank</span>;
}

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" onClick={() => void navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold hover:bg-muted">{done ? <Check size={13} /> : <Copy size={13} />}{done ? 'Copied' : 'Copy'}</button>;
}

function SubmitPayment({ schoolId, invoice, payee, onDone }: { schoolId: string; invoice: Invoice | undefined; payee: Payee; onDone: () => void }) {
  const [channel, setChannel] = useState('mtn');
  const [transactionId, setTransactionId] = useState('');
  const [amount, setAmount] = useState(invoice ? String(invoice.amount - invoice.paid_amount) : '');
  const [paidOn, setPaidOn] = useState(new Date().toISOString().slice(0, 10));
  const [payer, setPayer] = useState('');
  const [sms, setSms] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const field = 'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm';
  const paste = (text: string) => { setSms(text); const r = readSms(text); if (r.id) setTransactionId(r.id); if (r.amount) setAmount(r.amount); if (r.channel) setChannel(r.channel); };
  const submit = async () => {
    setBusy(true); setError('');
    try {
      const result = await jiibApi<{ whatsappUrl: string }>(`/api/schools/${schoolId}/billing/payments`, { method: 'POST', body: JSON.stringify({ invoiceId: invoice?.id, channel, transactionId, amount: Number(amount), paidOn, payerName: payer }) });
      setDone(result.whatsappUrl); onDone();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not submit.'); }
    setBusy(false);
  };
  void payee;
  if (done) return <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"><p className="font-semibold text-emerald-800">Payment submitted. We will confirm it shortly.</p><p className="text-sm text-emerald-900/80">To speed things up, send the details to J-SCHOOLS on WhatsApp.</p><a href={done} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#25d366] px-4 text-sm font-semibold text-white"><MessageCircle size={16} /> Send on WhatsApp</a></div>;
  return <div className="space-y-3">
    <div className="grid grid-cols-3 gap-2">{(['mtn', 'airtel', 'bank'] as const).map((k) => <button key={k} type="button" onClick={() => setChannel(k)} className={`grid h-16 place-items-center rounded-xl border-2 transition ${channel === k ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'}`}><Logo kind={k} size="sm" /></button>)}</div>
    <label className="block text-xs font-semibold">Paste the confirmation SMS (optional)<textarea value={sms} onChange={(e) => paste(e.target.value)} rows={2} placeholder="We fill in the transaction ID and amount for you" className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm" /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-xs font-semibold">Transaction ID<input value={transactionId} onChange={(e) => setTransactionId(e.target.value)} className={field} /></label>
      <label className="text-xs font-semibold">Amount (UGX)<input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} className={field} /></label>
      <label className="text-xs font-semibold">Date paid<input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={field} /></label>
      <label className="text-xs font-semibold">Paid by (name)<input value={payer} onChange={(e) => setPayer(e.target.value)} className={field} /></label>
    </div>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <button type="button" disabled={busy} onClick={() => void submit()} data-testid="billing-submit" className="h-11 w-full rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50 sm:w-auto sm:px-8">{busy ? 'Submitting…' : 'Submit payment'}</button>
  </div>;
}

type Section = 'overview' | 'plans' | 'pay' | 'invoices' | 'payments' | 'receipts' | 'usage' | 'methods';
const SECTIONS: Array<{ key: Section; label: string }> = [
  { key: 'overview', label: 'Overview' }, { key: 'plans', label: 'Plans' }, { key: 'pay', label: 'Pay' }, { key: 'invoices', label: 'Invoices' },
  { key: 'payments', label: 'Payment history' }, { key: 'receipts', label: 'Receipts' }, { key: 'usage', label: 'Usage' }, { key: 'methods', label: 'Payment methods' },
];
const STATE_LABEL: Record<string, { text: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'muted' }> = {
  paid: { text: 'Active', tone: 'green' }, trial: { text: 'Free trial', tone: 'blue' }, invoice_due: { text: 'Invoice due', tone: 'amber' },
  trial_ended: { text: 'Trial ended', tone: 'red' }, expired: { text: 'Expired', tone: 'red' }, overdue: { text: 'Overdue', tone: 'red' }, read_only: { text: 'Read-only', tone: 'red' }, none: { text: 'Not set up', tone: 'muted' },
};
const invoiceTone = (status: string) => (status === 'paid' ? 'green' : status === 'unpaid' ? 'amber' : 'muted') as 'green' | 'amber' | 'muted';
const payTone = (status: string) => (status === 'approved' ? 'green' : status === 'pending' ? 'amber' : 'red') as 'green' | 'amber' | 'red';

export function BillingPage({ schoolId }: { schoolId: string }) {
  const queryClient = useQueryClient();
  const [location, setLocation] = useLocation();
  const raw = location.replace(/^\/billing\/?/, '').split('/')[0] as Section;
  const section: Section = SECTIONS.some((x) => x.key === raw) ? raw : 'overview';
  const go = (key: Section) => setLocation(key === 'overview' ? '/billing' : `/billing/${key}`);
  const query = useQuery({ queryKey: ['billing', schoolId], queryFn: () => jiibApi<Overview>(`/api/schools/${schoolId}/billing`), retry: 1 });
  const [period, setPeriod] = useState<'term' | 'year'>('term');
  const [picked, setPicked] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const refresh = async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['billing', schoolId] }), queryClient.invalidateQueries({ queryKey: ['billing-status', schoolId] })]); };
  const o = query.data;
  const pdf = async (job: () => Promise<void>) => { setError(''); try { await job(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create the PDF.'); } };
  if (query.isLoading) return <p className="text-sm text-muted-foreground">Loading billing…</p>;
  if (!o) return <p className="text-sm text-red-600">{query.error instanceof Error ? query.error.message : 'Could not load billing.'}</p>;
  const open = o.invoices.find((i) => i.status === 'unpaid');
  const waiting = o.payments.filter((x) => x.status === 'pending').length;
  const approved = o.payments.filter((x) => x.status === 'approved' && x.receipt_no);
  const current = picked || o.billing?.plan || 'starter';
  const plan = o.billing ? o.plans[o.billing.plan] : undefined;
  const st = STATE_LABEL[o.access.state] ?? STATE_LABEL.none;
  const runs = o.access.state === 'trial' ? o.access.trialEndsAt : o.access.expiresAt ?? o.access.trialEndsAt;
  const checkout = async () => {
    setBusy(true); setError('');
    try { await jiibApi(`/api/schools/${schoolId}/billing/checkout`, { method: 'POST', body: JSON.stringify({ plan: current, period }) }); await refresh(); go('pay'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create the reference.'); }
    setBusy(false);
  };
  const copy = (value: string) => { void navigator.clipboard?.writeText(value); setNote(`Copied ${value}`); setTimeout(() => setNote(''), 1800); };
  const menu: MenuItem[] = [
    ...SECTIONS.filter((x) => x.key !== 'overview').map((x) => ({ label: x.label, onClick: () => go(x.key) })),
    { label: 'Download latest invoice', icon: <Download size={15} />, onClick: () => { const i = open ?? o.invoices[0]; if (i) void pdf(() => invoicePdf(o, i)); else setNote('No invoice yet'); } },
    { label: 'Refresh', onClick: () => void refresh() },
  ];
  const invoiceMenu = (i: Invoice): MenuItem[] => [
    { label: 'Download invoice (PDF)', icon: <Download size={15} />, onClick: () => void pdf(() => invoicePdf(o, i)) },
    { label: 'Copy reference', icon: <Copy size={15} />, onClick: () => copy(i.invoice_no) },
    { label: 'Pay this invoice', icon: <Wallet size={15} />, onClick: () => go('pay'), hidden: i.status !== 'unpaid' },
  ];
  const paymentMenu = (x: Payment): MenuItem[] => [
    { label: 'Download receipt (PDF)', icon: <Receipt size={15} />, onClick: () => void pdf(() => receiptPdf(o, x)), hidden: !(x.status === 'approved' && x.receipt_no) },
    { label: 'Copy transaction ID', icon: <Copy size={15} />, onClick: () => copy(x.transaction_id) },
  ];
  const p = o.payee;
  const learnerPct = plan ? (o.usage.learners / plan.learners) * 100 : 0;
  const teacherPct = plan?.teachers ? (o.usage.teachers / plan.teachers) * 100 : 0;
  return <div className="mx-auto max-w-4xl">
    <PageHead title="Billing" subtitle={<>{o.schoolName} · code <b className="text-foreground">{o.billing?.school_code ?? '—'}</b></>} actions={<DotsMenu items={menu} label="Billing options" />} />
    <Tabs tabs={SECTIONS.map((x) => ({ key: x.key, label: x.label, count: x.key === 'invoices' && open ? 1 : x.key === 'payments' && waiting ? waiting : undefined }))} active={section} onPick={(k) => go(k as Section)} />
    {note && <p role="status" className="mb-3 rounded-lg bg-muted px-3 py-2 text-xs font-medium">{note}</p>}
    {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
    <BillingBanner status={o.access} privileged />

    {section === 'overview' && <>
      <KpiStrip items={[
        { label: 'Status', value: <Pill tone={st.tone}>{st.text}</Pill> },
        { label: 'Plan', value: plan?.label ?? '—', hint: o.billing?.cycle === 'yearly' ? 'Yearly' : 'Per term' },
        { label: o.access.state === 'trial' ? 'Trial ends' : 'Runs until', value: day(runs) || '—', hint: o.access.daysLeft != null && o.access.daysLeft >= 0 ? `${o.access.daysLeft} days left` : undefined },
        { label: 'Amount due', value: open ? ugx(open.amount - open.paid_amount) : 'UGX 0', hint: open ? `Due ${day(open.due_at)}` : 'Nothing owed' },
      ]} />
      {(open || o.access.locked || o.access.state === 'trial') && <Surface className="mb-6 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{open ? `Invoice ${open.invoice_no} is waiting` : o.access.locked ? 'Subscribe to unlock your school' : 'Subscribe before your trial ends'}</p><p className="text-sm text-muted-foreground">{open ? 'Pay with your reference, then submit the transaction ID.' : 'Choose a plan and get your payment reference.'}</p></div><button type="button" className={btn} onClick={() => go(open ? 'pay' : 'plans')}>{open ? 'Pay now' : 'Choose a plan'}</button></div></Surface>}
      <Section title="Usage this term"><Surface><div className="space-y-4 p-4">
        <div><div className="mb-1 flex justify-between text-sm"><span>Learners</span><span className="text-muted-foreground">{o.usage.learners} / {plan?.learners ?? '—'}</span></div><Meter percent={learnerPct} /></div>
        {plan?.teachers ? <div><div className="mb-1 flex justify-between text-sm"><span>Teachers</span><span className="text-muted-foreground">{o.usage.teachers} / {plan.teachers}</span></div><Meter percent={teacherPct} /></div> : <p className="text-sm text-muted-foreground">Teachers: unlimited on your plan.</p>}
      </div></Surface></Section>
      <Section title="Recent activity" action={<button type="button" className="text-sm font-semibold text-primary" onClick={() => go('payments')}>See all</button>}><Surface>
        {o.payments.slice(0, 4).map((x) => <Row key={x.id} label={ugx(x.amount)} hint={`${day(x.paid_on)} · ${CHANNEL[x.channel] ?? x.channel}`} value={<Pill tone={payTone(x.status)}>{x.status}</Pill>} action={<DotsMenu items={paymentMenu(x)} />} />)}
        {!o.payments.length && <Empty icon={<CreditCard size={20} />} title="No payments yet" text="Payments you submit appear here." />}
      </Surface></Section>
    </>}

    {section === 'plans' && <Section title="Choose your plan" desc={`For ${o.termKey ? o.termKey.replace('-T', ' · Term ') : 'this term'}. Your end date is worked out for you.`}>
      <div className="mb-4 inline-flex rounded-full bg-muted p-1 text-sm font-semibold">{(['term', 'year'] as const).map((k) => <button key={k} type="button" onClick={() => setPeriod(k)} className={`rounded-full px-4 py-1.5 transition ${period === k ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>{k === 'term' ? 'This term' : 'Full year'}</button>)}</div>
      <div className="grid gap-3 sm:grid-cols-3">{Object.entries(o.plans).map(([key, pl]) => {
        const on = current === key; const fits = o.usage.learners <= pl.learners; const saving = pl.termFee * 3 - pl.yearFee;
        return <button key={key} type="button" disabled={!fits} onClick={() => setPicked(key)} className={`relative rounded-2xl border-2 p-4 text-left transition ${on ? 'border-primary bg-primary/5 shadow-md' : 'border-border hover:border-primary/40'} ${fits ? '' : 'opacity-40'}`}>
          {key === 'growth' && <span className="absolute -top-2.5 right-3 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-950">Popular</span>}
          <p className="font-display text-lg font-semibold">{pl.label}</p>
          <p className="mt-1 text-xl font-bold">{ugx(period === 'year' ? pl.yearFee : pl.termFee)}</p>
          <p className="text-xs text-muted-foreground">{period === 'year' ? 'for the full year' : 'per term'}</p>
          {period === 'year' && saving > 0 && <p className="mt-1 text-xs font-semibold text-emerald-700">Save {ugx(saving)}</p>}
          <ul className="mt-3 space-y-1 text-xs text-muted-foreground"><li>✓ Up to {pl.learners} learners</li><li>✓ {pl.teachers ? `${pl.teachers} teachers` : 'Unlimited teachers'}</li><li>✓ Report cards, marks, finance, SMS</li></ul>
          {!fits && <p className="mt-2 text-xs font-semibold text-red-600">Too small for {o.usage.learners} learners</p>}
          {on && <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground"><Check size={12} /></span>}
        </button>; })}</div>
      <button type="button" disabled={busy} onClick={() => void checkout()} className={`${btn} mt-4`}>{busy ? 'Please wait…' : open ? 'Update my invoice' : 'Get my payment reference'}</button>
    </Section>}

    {section === 'pay' && (open ? <>
      <Section title="Your payment reference" desc="Use this exact reference as the reason or narration when you pay.">
        <div className="rounded-xl bg-[#1a2b5c] p-4 text-white">
          <p className="text-xs uppercase tracking-wider text-white/60">Payment reference</p>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2"><p className="font-mono text-2xl font-bold tracking-wide" data-testid="billing-reference">{open.invoice_no}</p><CopyButton value={open.invoice_no} /></div>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-white/15 pt-3"><div><p className="text-xs text-white/60">Amount to pay</p><p className="text-xl font-bold">{ugx(open.amount - open.paid_amount)}</p></div><div className="text-right text-xs text-white/70"><p>{o.plans[open.plan]?.label} · {open.cycle === 'yearly' ? 'Full year' : open.term_key}</p><p>Runs until {day(open.runs_to)} once paid</p></div></div>
        </div>
        <button type="button" onClick={() => void pdf(() => invoicePdf(o, open))} className={`${btnGhost} mt-3`}><Download size={14} /> Download invoice</button>
      </Section>
      <Section title="Submit your payment" desc="After paying, enter the transaction ID from your receipt or SMS."><Surface className="p-4"><SubmitPayment key={`${open.id}-${waiting}`} schoolId={schoolId} invoice={open} payee={p} onDone={() => void refresh()} /></Surface></Section>
    </> : <Surface><Empty icon={<Wallet size={20} />} title={waiting ? 'Your payment is waiting for confirmation' : 'Nothing to pay right now'} text={waiting ? 'You will get an SMS and e-mail when it is approved.' : 'Choose a plan to get a payment reference.'} action={!waiting && <button type="button" className={btn} onClick={() => go('plans')}>Choose a plan</button>} /></Surface>)}

    {section === 'invoices' && <Surface>
      {o.invoices.map((i) => <Row key={i.id} label={<span className="font-mono">{i.invoice_no}</span>} hint={`${i.term_key} · ${o.plans[i.plan]?.label ?? i.plan} · issued ${day(i.issued_at)}`} value={<span className="flex items-center justify-end gap-2">{ugx(i.amount)}<Pill tone={invoiceTone(i.status)}>{i.status}</Pill></span>} action={<DotsMenu items={invoiceMenu(i)} />} />)}
      {!o.invoices.length && <Empty icon={<FileText size={20} />} title="No invoices yet" text="Your invoices appear here when a term opens or you choose a plan." />}
    </Surface>}

    {section === 'payments' && <Surface>
      {o.payments.map((x) => <Row key={x.id} label={<span className="flex items-center gap-2"><Logo kind={x.channel} size="sm" />{ugx(x.amount)}</span>} hint={`${day(x.paid_on)} · ${x.transaction_id}${x.status === 'rejected' && x.note ? ` · ${x.note}` : ''}`} value={<Pill tone={payTone(x.status)}>{x.status === 'pending' ? 'waiting' : x.status}</Pill>} action={<DotsMenu items={paymentMenu(x)} />} />)}
      {!o.payments.length && <Empty icon={<CreditCard size={20} />} title="No payments yet" />}
    </Surface>}

    {section === 'receipts' && <Surface>
      {approved.map((x) => <Row key={x.id} label={<span className="font-mono">{x.receipt_no}</span>} hint={`${day(x.paid_on)} · ${CHANNEL[x.channel] ?? x.channel}`} value={ugx(x.amount)} action={<DotsMenu items={paymentMenu(x)} />} />)}
      {!approved.length && <Empty icon={<Receipt size={20} />} title="No receipts yet" text="A receipt is created when a payment is approved." />}
    </Surface>}

    {section === 'usage' && <Section title="Plan usage" desc={`${plan?.label ?? 'Your'} plan`}><Surface><div className="space-y-5 p-4">
      <div><div className="mb-1 flex justify-between text-sm"><span>Learners this term</span><span className="text-muted-foreground">{o.usage.learners} / {plan?.learners ?? '—'}</span></div><Meter percent={learnerPct} /></div>
      {plan?.teachers ? <div><div className="mb-1 flex justify-between text-sm"><span>Teachers</span><span className="text-muted-foreground">{o.usage.teachers} / {plan.teachers}</span></div><Meter percent={teacherPct} /></div> : <p className="text-sm text-muted-foreground">Teachers: unlimited.</p>}
      {learnerPct >= 80 && <p className="rounded-lg bg-amber-500/10 p-3 text-sm">You are close to your learner limit. <button type="button" className="font-semibold text-primary" onClick={() => go('plans')}>Upgrade your plan</button></p>}
    </div></Surface></Section>}

    {section === 'methods' && <Section title="Where to pay" desc="Always use your payment reference as the reason.">
      <Surface>
        {p.mtnNumber && <Row label={<Logo kind="mtn" size="sm" />} hint={p.mtnName} value={<span className="font-mono">{p.mtnNumber}</span>} action={<CopyButton value={p.mtnNumber} />} />}
        {p.airtelNumber && <Row label={<Logo kind="airtel" size="sm" />} hint={p.airtelName} value={<span className="font-mono">{p.airtelNumber}</span>} action={<CopyButton value={p.airtelNumber} />} />}
        {p.bankName && <Row label={<Logo kind="bank" size="sm" />} hint={`${p.bankName} · ${p.accountName}`} value={<span className="font-mono">{p.accountNumber}</span>} action={<CopyButton value={p.accountNumber} />} />}
        {!p.mtnNumber && !p.airtelNumber && !p.bankName && <Empty icon={<Gauge size={20} />} title="Payment details will appear here shortly" />}
      </Surface>
      {p.note && <p className="mt-3 text-xs text-muted-foreground">{p.note}</p>}
    </Section>}
  </div>;
}
