// /finance/schoolpay — connect the school's SchoolPay account so payments reach the bursar by themselves.
import { useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { Check, Copy, FileSpreadsheet, Link2, RefreshCw, Unplug } from 'lucide-react';
import { ErrorNote, FinanceTabs, Loading, PageHeader, useFin, useFinance } from './shared';
import { formatDate, ugx } from './money';
import type { Account } from './types';

type Status = {
  connected: boolean; enabled: boolean; schoolCode: string; webhookUrl: string | null; lastWebhookAt: string | null; lastSyncAt: string | null; lastError: string | null;
  codes: { total: number; matched: number }; waitingPayments: number; codesToFix: Array<{ code: string; name: string; className: string }>;
  payments: Array<{ id: string; receiptNo: string; code: string; name: string; amount: number; paidAt: string | null; channel: string; source: string; status: string }>;
};
type CodeRow = { code: string; name: string; className: string; regNo: string };

const when = (value: string | null) => (value ? new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : 'never');
const STATUS_STYLE: Record<string, string> = { recorded: 'bg-primary/10 text-primary', unmatched: 'bg-[#e6a23c]/15 text-[#a8730d]', ignored: 'bg-muted text-muted-foreground' };
const STATUS_LABEL: Record<string, string> = { recorded: 'In finance', unmatched: 'Needs a student', ignored: 'Not tuition' };

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; continue; }
    if (c === '"') quoted = true; else if (c === ',' || c === ';' || c === '\t') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  row.push(cell); rows.push(row);
  return rows.filter((r) => r.some((x) => x.trim()));
}

/** Finds the payment code, name, class and registration columns in a SchoolPay export, however the sheet is laid out. */
function toCodeRows(grid: unknown[][]): CodeRow[] {
  const cells = grid.map((r) => r.map((c) => String(c ?? '').trim()));
  const headerAt = cells.slice(0, 15).findIndex((r) => r.some((c) => /payment\s*code|pay\s*code/i.test(c)) && r.some((c) => /name/i.test(c)));
  if (headerAt < 0) throw new Error('This file has no "Payment code" and "Name" columns. Export the students list from SchoolPay and upload it as it is.');
  const head = cells[headerAt];
  const at = (re: RegExp, skip?: number) => head.findIndex((c, i) => i !== skip && re.test(c));
  const code = at(/payment\s*code|pay\s*code/i), name = at(/student.*name|^name|full\s*name|name/i), cls = at(/class|grade|level/i), reg = at(/reg|admission|school\s*pay\s*no|^id$/i, code);
  const out: CodeRow[] = [];
  for (const r of cells.slice(headerAt + 1)) {
    const c = (r[code] ?? '').replace(/\.0+$/, '');
    if (!c || !r[name]) continue;
    out.push({ code: c, name: r[name], className: cls >= 0 ? r[cls] ?? '' : '', regNo: reg >= 0 ? r[reg] ?? '' : '' });
  }
  if (!out.length) throw new Error('No students were found in this file.');
  return out;
}

async function readFile(file: File): Promise<CodeRow[]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser');
    return toCodeRows((await readSheet(file)) as unknown[][]);
  }
  if (/\.(csv|txt|tsv)$/i.test(file.name)) return toCodeRows(parseCsv(await file.text()));
  throw new Error('Upload the Excel file (.xlsx) or a CSV file from SchoolPay. Older .xls files: open them in Excel and Save As .xlsx.');
}

export function SchoolPay() {
  const fin = useFinance();
  const [location] = useLocation();
  const status = useFin<Status>(fin, 'schoolpay', '/schoolpay');
  const accounts = useFin<{ accounts: Account[] }>(fin, 'accounts-all', `/accounts?termKey=${encodeURIComponent(fin.termKey)}`);
  const data = status.data;
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(label); setNote(null);
    try { await job(); fin.refresh(); } catch (error) { setNote({ ok: false, text: error instanceof Error ? error.message : 'Something went wrong.' }); } finally { setBusy(''); }
  };
  const card = 'mb-4 rounded-2xl border border-border bg-card p-4 sm:p-5';
  const input = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm';
  const button = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50';

  return <div data-testid="schoolpay-page" className="fade-up">
    <PageHeader fin={fin} eyebrow={fin.canEdit ? "Bursar's office" : 'Finance summary'} title="SchoolPay" intro="Payments parents make through SchoolPay are recorded here automatically, with a receipt, and you get a notification." />
    <FinanceTabs location={location} canEdit={fin.canEdit} />
    {status.isLoading && <Loading />}
    {status.isError && <ErrorNote error={status.error} />}
    {note && <p role="status" className={`mb-4 rounded-xl border p-3 text-sm ${note.ok ? 'border-primary/40 bg-primary/10' : 'border-destructive/40 bg-destructive/10 text-destructive'}`}>{note.text}</p>}
    {data && <>
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold"><Link2 size={16} className="text-primary" />Connection</h3>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${data.connected ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>{data.connected ? `Connected · school code ${data.schoolCode}` : 'Not connected'}</span>
        </div>
        {data.connected && <p className="mt-2 text-xs text-muted-foreground">Last payment received: {when(data.lastWebhookAt)} · Last pull: {when(data.lastSyncAt)}</p>}
        {data.lastError && <p className="mt-2 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">Last problem: {data.lastError}</p>}
        {fin.canEdit ? <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); void run('save', async () => {
          const result = await fin.call<{ check: { ok: boolean; message: string } }>('/schoolpay', 'PUT', { schoolCode: code || data.schoolCode, ...(password ? { password } : {}) });
          setPassword(''); setCode('');
          setNote({ ok: result.check.ok, text: result.check.ok ? 'Saved. SchoolPay accepted the school code and password.' : `Saved, but SchoolPay said: ${result.check.message}` });
        }); }}>
          <label className="text-xs font-semibold">School code<input className={`${input} mt-1`} value={code || data.schoolCode} onChange={(e) => setCode(e.target.value)} placeholder="e.g. 1234567" required /></label>
          <label className="text-xs font-semibold">API password<input type="password" autoComplete="new-password" className={`${input} mt-1`} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={data.connected ? '•••••••• saved safely on the server' : 'Your SchoolPay API password'} required={!data.connected} /></label>
          <p className="text-xs text-muted-foreground sm:col-span-2">The password is stored encrypted on our server and is never shown again. Leave it empty to keep the saved one.</p>
          <div className="flex gap-2 sm:col-span-2"><button className={button} disabled={busy === 'save'}>{busy === 'save' ? 'Checking…' : data.connected ? 'Update' : 'Connect SchoolPay'}</button>
            {data.connected && <button type="button" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-destructive" onClick={() => { if (confirm('Disconnect SchoolPay? New payments will stop arriving. Receipts already recorded stay.')) void run('off', async () => { await fin.call('/schoolpay', 'DELETE'); }); }}><Unplug size={15} />Disconnect</button>}</div>
        </form> : !data.connected && <p className="mt-3 text-sm text-muted-foreground">The Bursar has not connected SchoolPay yet.</p>}
      </section>

      {fin.canEdit && data.connected && data.webhookUrl && <section className={card}>
        <h3 className="font-display text-base font-semibold">Tell SchoolPay where to send payments</h3>
        <p className="mt-1 text-sm text-muted-foreground">Give SchoolPay this address as your school's notification (webhook) URL. Payments then arrive here the moment parents pay.</p>
        <div className="mt-3 flex gap-2"><input readOnly aria-label="Webhook address" value={data.webhookUrl} onFocus={(e) => e.currentTarget.select()} className={`${input} font-mono text-xs`} />
          <button type="button" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold" onClick={() => { void navigator.clipboard?.writeText(data.webhookUrl!); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Copied' : 'Copy'}</button></div>
        <p className="mt-2 text-xs text-muted-foreground">Keep this address private: it is how we know a payment is meant for your school. Every payment is also checked against your API password.</p>
      </section>}

      {data.connected && <section className={card}>
        <h3 className="flex items-center gap-2 font-display text-base font-semibold"><FileSpreadsheet size={16} className="text-primary" />Match students to SchoolPay codes</h3>
        <p className="mt-1 text-sm text-muted-foreground">In SchoolPay, export your students (Excel). Upload it here once, and again when new students join. {data.codes.total > 0 && <strong className="text-foreground">{data.codes.matched} of {data.codes.total} codes are matched to students.</strong>}</p>
        {fin.canEdit && <div className="mt-3"><input ref={file} type="file" accept=".xlsx,.csv,.tsv,.txt" className="hidden" onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (!picked) return; void run('import', async () => {
          const rows = await readFile(picked);
          const r = await fin.call<{ total: number; matched: number; needAttention: number; recordedFromWaiting: number }>('/schoolpay/codes', 'POST', { rows });
          setNote({ ok: true, text: `${r.matched} of ${r.total} students matched.${r.needAttention ? ` ${r.needAttention} need you to choose the student below.` : ''}${r.recordedFromWaiting ? ` ${r.recordedFromWaiting} waiting payment(s) were recorded.` : ''}` });
        }); }} />
          <button type="button" className={button} disabled={busy === 'import'} onClick={() => file.current?.click()}>{busy === 'import' ? 'Importing…' : 'Upload SchoolPay Excel'}</button></div>}
        {data.codesToFix.length > 0 && <div className="mt-4"><p className="mb-2 text-sm font-semibold">Choose the student for these codes ({data.codesToFix.length})</p>
          <ul className="divide-y divide-border rounded-xl border border-border">{data.codesToFix.slice(0, 40).map((c) => <li key={c.code} className="flex flex-wrap items-center gap-2 p-3">
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{c.name}</p><p className="text-xs text-muted-foreground">Code {c.code}{c.className ? ` · ${c.className}` : ''}</p></div>
            {fin.canEdit && <select aria-label={`Student for code ${c.code}`} defaultValue="" className="h-9 max-w-full rounded-lg border border-border bg-background px-2 text-sm" onChange={(e) => { const id = e.target.value; if (id) void run('assign', async () => { await fin.call('/schoolpay/codes/assign', 'POST', { code: c.code, studentId: id }); }); }}>
              <option value="">Choose student…</option>{(accounts.data?.accounts ?? []).map((a) => <option key={a.studentId} value={a.studentId}>{a.name} · {a.className}</option>)}</select>}</li>)}</ul></div>}
        {data.waitingPayments > 0 && <p className="mt-3 rounded-lg bg-[#e6a23c]/10 p-2 text-xs text-[#a8730d]">{data.waitingPayments} payment(s) are waiting because their code is not matched to a student yet.</p>}
      </section>}

      {fin.canEdit && data.connected && <section className={card}>
        <h3 className="font-display text-base font-semibold">Pull payments from SchoolPay</h3>
        <p className="mt-1 text-sm text-muted-foreground">Payments arrive by themselves. Use this to catch up on anything missed (for example before the connection was set up). Nothing is ever recorded twice.</p>
        <div className="mt-3 flex flex-wrap items-end gap-2"><label className="text-xs font-semibold">From<input type="date" className={`${input} mt-1`} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-xs font-semibold">To<input type="date" className={`${input} mt-1`} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button type="button" className={button} disabled={busy === 'sync'} onClick={() => void run('sync', async () => {
            const r = await fin.call<{ received: number; new: number; recorded: number; unmatched: number }>('/schoolpay/sync', 'POST', { ...(from ? { from } : {}), ...(to ? { to } : {}) });
            setNote({ ok: true, text: `${r.received} payment(s) found, ${r.new} new, ${r.recorded} recorded in finance${r.unmatched ? `, ${r.unmatched} waiting for a student` : ''}.` });
          })}><RefreshCw size={15} className={busy === 'sync' ? 'animate-spin' : ''} />{busy === 'sync' ? 'Pulling…' : from || to ? 'Pull' : 'Pull last 7 days'}</button></div>
      </section>}

      <section className="rounded-2xl border border-border bg-card">
        <h3 className="border-b border-border px-4 py-3 font-display text-base font-semibold sm:px-5">Latest SchoolPay payments</h3>
        {data.payments.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No SchoolPay payments yet.</p> : <ul className="divide-y divide-border">{data.payments.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{p.name || `Code ${p.code}`}</p><p className="text-xs text-muted-foreground">{p.receiptNo} · {p.paidAt ? formatDate(p.paidAt.slice(0, 10)) : '—'}{p.channel ? ` · ${p.channel}` : ''}</p></div>
          <div className="shrink-0 text-right"><p className="ledger-figure text-sm font-semibold">{ugx(p.amount)}</p><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[p.status] ?? ''}`}>{STATUS_LABEL[p.status] ?? p.status}</span>
            {fin.canEdit && p.status === 'unmatched' && <button className="ml-2 text-[10px] font-semibold text-muted-foreground underline" onClick={() => void run('ignore', async () => { await fin.call(`/schoolpay/payments/${p.id}/ignore`, 'POST', {}); })}>Not tuition</button>}</div></li>)}</ul>}
      </section>
    </>}
  </div>;
}
