// "You": the administrator's own page. A list of options, each opening on its own page.
import { useState, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, CheckCircle2, Download, FileSpreadsheet, Info, KeyRound, Laptop, LogOut, MonitorSmartphone, Smartphone, Upload, UserRound, Wrench } from 'lucide-react';
import type { School } from '@workspace/api-client-react';
import { jiibApi } from '@/lib/jiib-api';
import { OperationsPage } from '@/features/operations';
import { getAssessmentStructure, markTotal, type SchoolConfig } from '@/lib/school-data';
import { FEATURES, VERSION } from '@/features/super-admin/system';
import { DotsMenu, Empty, Pill, Row, Section, Surface, btn, btnGhost, relTime } from '@/features/super-admin/ui';
import { BackHead, Item, List } from './kit';

type Device = { deviceId: string; label: string | null; email: string | null; role: string | null; deviceType: string; os: string; browser: string; isApp: boolean; lastSeen: string; blocked: boolean; revoked: boolean; online: boolean };
type Login = { at: string; email: string | null; role: string | null; ip: string | null; deviceId: string };

function Hub({ school, userName, email, onSignOut }: { school: School; userName: string; email: string; onSignOut: () => void }) {
  const initials = userName.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
  return <div className="mx-auto max-w-2xl">
    <div className="mb-6 flex flex-col items-center text-center">
      {school.logoUrl ? <img src={school.logoUrl} alt="" className="h-24 w-24 rounded-full bg-white object-contain ring-1 ring-border" /> : <span className="grid h-24 w-24 place-items-center rounded-full bg-primary text-3xl font-bold text-primary-foreground">{initials}</span>}
      <h1 className="mt-3 font-display text-2xl font-semibold">{userName}</h1>
      <p className="text-sm text-muted-foreground">{school.name}</p>
      {email && <p className="text-xs text-muted-foreground">{email}</p>}
    </div>
    <List>
      <Item icon={<Wrench size={19} />} title="System settings" to="/you/system" />
      <Item icon={<KeyRound size={19} />} title="Account settings" to="/you/account" tone="bg-sky-500/15 text-sky-600" />
    </List>
    <List>
      <Item icon={<MonitorSmartphone size={19} />} title="Devices and logins" to="/you/devices" tone="bg-violet-500/15 text-violet-600" />
      <Item icon={<FileSpreadsheet size={19} />} title="Import and export data" to="/you/data" tone="bg-emerald-500/15 text-emerald-600" />
      <Item icon={<Activity size={19} />} title="Activity log" to="/you/activity" tone="bg-amber-500/15 text-amber-600" />
    </List>
    <List>
      <Item icon={<Info size={19} />} title="About system" hint={`Version ${VERSION}`} to="/you/about" tone="bg-muted text-muted-foreground" />
      <Item icon={<LogOut size={19} />} title="Sign out" onClick={onSignOut} tone="bg-destructive/10 text-destructive" trailing={<span />} />
    </List>
  </div>;
}

function Devices({ school }: { school: School }) {
  const queryClient = useQueryClient();
  const key = ['school-devices', school.id];
  const query = useQuery({ queryKey: key, queryFn: () => jiibApi<{ devices: Device[]; logins: Login[] }>(`/api/schools/${school.id}/devices`), refetchInterval: 60_000, retry: 1 });
  const [error, setError] = useState('');
  const signOut = async (d: Device) => { setError(''); try { await jiibApi(`/api/schools/${school.id}/devices/${encodeURIComponent(d.deviceId)}/signout`, { method: 'POST' }); await queryClient.invalidateQueries({ queryKey: key }); } catch (c) { setError(c instanceof Error ? c.message : 'Could not sign the device out.'); } };
  const devices = query.data?.devices ?? [];
  const logins = query.data?.logins ?? [];
  return <div className="mx-auto max-w-2xl">
    <BackHead title="Devices and logins" back="/you" />
    {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
    <Section title="Devices">
      <Surface>
        {query.isLoading && <p className="p-4 text-sm text-muted-foreground">Loading…</p>}
        {devices.map((d) => <Row key={d.deviceId} label={<span className="flex items-center gap-2">{d.deviceType === 'phone' || d.deviceType === 'tablet' ? <Smartphone size={16} /> : <Laptop size={16} />}{d.label || d.email || 'Unknown user'}{d.online && <span className="h-2 w-2 rounded-full bg-emerald-500" />}</span>} hint={`${[d.role, d.os, d.browser].filter(Boolean).join(' · ')} · ${d.online ? 'online now' : relTime(d.lastSeen)}`} value={d.blocked ? <Pill tone="red">blocked</Pill> : d.revoked ? <Pill tone="amber">signed out</Pill> : undefined} action={<DotsMenu items={[{ label: 'Sign out this device', icon: <LogOut size={15} />, onClick: () => void signOut(d), danger: true, hidden: d.revoked || d.blocked }]} />} />)}
        {!query.isLoading && !devices.length && <Empty icon={<Laptop size={20} />} title="No devices yet" text="Devices appear after people sign in." />}
      </Surface>
    </Section>
    <Section title="Recent logins">
      <Surface>
        {logins.map((l, i) => <Row key={i} label={l.email ?? 'Unknown'} hint={[l.role, l.ip].filter(Boolean).join(' · ')} value={relTime(l.at)} />)}
        {!query.isLoading && !logins.length && <Empty icon={<UserRound size={20} />} title="No logins recorded" />}
      </Surface>
    </Section>
  </div>;
}

const asText = (v: unknown) => String(v ?? '').trim();

function DataPage({ school }: { school: School }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const save = (blob: Blob, name: string) => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url); };

  const exportAll = async () => {
    setBusy('export'); setNote(null);
    try {
      const { default: writeExcelFile } = await import('write-excel-file/browser');
      const cfg = (await jiibApi<{ data: SchoolConfig }>(`/api/schools/${school.id}/config`)).data;
      const fields = getAssessmentStructure(cfg);
      const termKeys = Object.keys(cfg.terms ?? {}).sort();
      const head = (labels: string[]) => labels.map((value) => ({ value, fontWeight: 'bold' as const }));
      const studentRows: Array<Array<{ value: string | number } | { value: string; fontWeight: 'bold' }>> = [head(['Term', 'Name', 'Class', 'House', 'Parent phone'])];
      const markRows: typeof studentRows = [head(['Term', 'Student', 'Class', 'Subject', ...fields.map((f) => f.name), 'Total'])];
      for (const termKey of termKeys) {
        const [students, marks] = await Promise.all([
          jiibApi<Array<{ id: string; name: string; className: string; house: string; parentPhone: string | null }>>(`/api/schools/${school.id}/students?termKey=${encodeURIComponent(termKey)}`),
          jiibApi<Array<{ studentId: string; subject: string; aoi: number; midterm: number; end: number }>>(`/api/schools/${school.id}/marks?termKey=${encodeURIComponent(termKey)}`),
        ]);
        const label = String(cfg.terms?.[termKey]?.label ?? termKey);
        const byId = new Map(students.map((s) => [s.id, s]));
        students.forEach((s) => studentRows.push([{ value: label }, { value: s.name }, { value: s.className }, { value: s.house }, { value: s.parentPhone ?? '' }]));
        marks.forEach((m) => { const s = byId.get(m.studentId); if (!s) return; const alias = { c1: m.aoi, c2: m.midterm, c3: m.end } as const; markRows.push([{ value: label }, { value: s.name }, { value: s.className }, { value: m.subject }, ...fields.map((f) => ({ value: Number(alias[f.field] ?? 0) })), { value: markTotal(m, fields) }]); });
      }
      const settings = (cfg.settings ?? {}) as Record<string, unknown>;
      const info = [head(['Setting', 'Value']), [{ value: 'School' }, { value: school.name }], [{ value: 'Address' }, { value: asText(settings.address) }], [{ value: 'Phone' }, { value: asText(settings.phone) }], [{ value: 'Active term' }, { value: asText(cfg.activeTerm) }], ...fields.map((f) => [{ value: `Assessment: ${f.name}` }, { value: `out of ${f.max}` }])];
      const sheets = [{ data: studentRows, sheet: 'Students' }, { data: markRows, sheet: 'Marks' }, { data: info, sheet: 'School' }];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const blob = await (writeExcelFile as any)(sheets).toBlob();
      save(blob, `${school.slug || 'school'}-data-${new Date().toISOString().slice(0, 10)}.xlsx`);
      setNote({ ok: true, text: `Exported ${studentRows.length - 1} students and ${markRows.length - 1} marks.` });
    } catch (c) { setNote({ ok: false, text: c instanceof Error ? c.message : 'The export failed.' }); }
    setBusy('');
  };

  const template = async () => {
    const { default: writeExcelFile } = await import('write-excel-file/browser');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const blob = await (writeExcelFile as any)([{ data: [['Name', 'Class', 'House', 'Parent phone'].map((value) => ({ value, fontWeight: 'bold' })), [{ value: 'Mary Nakato' }, { value: 'S.1' }, { value: 'Blue' }, { value: '0772123456' }]], sheet: 'Students' }]).toBlob();
    save(blob, 'students-template.xlsx');
  };

  const importFile = async (file: File) => {
    setBusy('import'); setNote(null);
    try {
      if (!/\.xlsx$/i.test(file.name)) throw new Error('Choose an Excel file (.xlsx). Use the template for the right columns.');
      const { readSheet } = await import('read-excel-file/browser');
      const rows = (await readSheet(file)) as unknown[][];
      const header = (rows[0] ?? []).map((c) => asText(c).toLowerCase());
      const col = (...names: string[]) => header.findIndex((h) => names.some((n) => h === n || h.includes(n)));
      const iName = col('name', 'student'), iClass = col('class'), iHouse = col('house'), iPhone = col('phone', 'parent');
      if (iName < 0 || iClass < 0) throw new Error('The first row needs the columns Name and Class.');
      let added = 0; const failed: string[] = [];
      for (const row of rows.slice(1)) {
        const name = asText(row[iName]); const className = asText(row[iClass]);
        if (!name && !className) continue;
        if (!name || !className) { failed.push(`${name || 'Row without a name'}: missing name or class`); continue; }
        try {
          await jiibApi(`/api/schools/${school.id}/students`, { method: 'POST', body: JSON.stringify({ name, className, house: (iHouse >= 0 && asText(row[iHouse])) || 'None', parentPhone: iPhone >= 0 ? asText(row[iPhone]) || null : null }) });
          added += 1;
        } catch (c) { failed.push(`${name}: ${c instanceof Error ? c.message : 'failed'}`); if (/plan allows|subscription|trial/i.test(String(c))) break; }
      }
      await queryClient.invalidateQueries();
      setNote({ ok: failed.length === 0, text: `${added} student${added === 1 ? '' : 's'} added.${failed.length ? ` ${failed.length} skipped. First: ${failed[0]}` : ''}` });
    } catch (c) { setNote({ ok: false, text: c instanceof Error ? c.message : 'The import failed.' }); }
    setBusy('');
  };

  return <div className="mx-auto max-w-2xl">
    <BackHead title="Import and export data" back="/you" />
    {note && <p role="status" className={`mb-4 rounded-xl p-3 text-sm ${note.ok ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-destructive/10 text-destructive'}`}>{note.text}</p>}
    <Section title="Export" desc="Students, marks for every term and school details in one Excel file.">
      <Surface className="p-4"><button type="button" className={btn} disabled={!!busy} onClick={() => void exportAll()} data-testid="button-export-all"><Download size={16} />{busy === 'export' ? 'Preparing…' : 'Export all data (Excel)'}</button></Surface>
    </Section>
    <Section title="Import" desc="Add students from Excel to the active term. Columns: Name, Class, House, Parent phone.">
      <Surface className="flex flex-wrap items-center gap-2 p-4">
        <label className={`${btn} cursor-pointer ${busy ? 'opacity-50' : ''}`}><Upload size={16} />{busy === 'import' ? 'Importing…' : 'Choose Excel file'}<input type="file" accept=".xlsx" className="sr-only" disabled={!!busy} data-testid="input-import-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importFile(f); }} /></label>
        <button type="button" className={btnGhost} onClick={() => void template()}><FileSpreadsheet size={16} />Template</button>
      </Surface>
    </Section>
  </div>;
}

function About() {
  const built = new Date(document.lastModified).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return <div className="mx-auto max-w-3xl">
    <BackHead title="About system" back="/you" />
    <div className="mb-6 flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
      <img src="/icons/icon-192.png" alt="" width={64} height={64} className="h-16 w-16 rounded-2xl" />
      <div className="min-w-0"><h2 className="font-display text-xl font-semibold">J-SCHOOLS</h2><p className="text-sm text-muted-foreground">School management for Uganda</p><div className="mt-2"><Pill tone="blue">Version {VERSION}</Pill></div></div>
    </div>
    <Section title="About"><Surface><Row label="System name" value="J-SCHOOLS" /><Row label="Version" value={VERSION} /><Row label="Last updated" value={built} /><Row label="Owner" value="JIIB Technologies" /><Row label="Contact" value="jschools.ug@gmail.com" /><Row label="Location" value="Wakiso, Uganda" /></Surface></Section>
    <Section title="Features"><Surface>{FEATURES.map(([name, text]) => <Row key={name} label={<span className="flex items-center gap-2"><CheckCircle2 size={15} className="text-primary" />{name}</span>} hint={text} />)}</Surface></Section>
  </div>;
}

export function YouPages({ school, userName, email, onSignOut }: { school: School; userName: string; email: string; onSignOut: () => void }) {
  const [location] = useLocation();
  const page = location.replace(/^\/you\/?/, '').split('/')[0];
  const framed = (title: string, node: ReactNode) => <div className="mx-auto max-w-4xl"><BackHead title={title} back="/you" />{node}</div>;
  switch (page) {
    case 'system': return framed('System settings', <OperationsPage page="systemSettings" school={school} />);
    case 'account': return framed('Account settings', <OperationsPage page="accountSettings" school={school} />);
    case 'activity': return framed('Activity log', <OperationsPage page="activityLog" school={school} />);
    case 'devices': return <Devices school={school} />;
    case 'data': return <DataPage school={school} />;
    case 'about': return <About />;
    default: return <Hub school={school} userName={userName} email={email} onSignOut={onSignOut} />;
  }
}
