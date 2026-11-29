// Devices and the login log. Pick any rows with the checkboxes and delete them; the three-dots menu has the other actions.
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Ban, Eraser, LogOut, Search, ShieldAlert, Trash2 } from 'lucide-react';
import { jiibApi } from '@/lib/jiib-api';
import { suspiciousAccounts, useDeviceActions } from './devices';
import { DeviceIcon, timeAgo, type Device, type Hq } from './shared';
import { Avatar, btnDanger, btnGhost, DotsMenu, Empty, inputCls, Modal, Notice, PageHead, Pill, Spinner, Surface, Tabs, td, th, relTime } from './ui';
import { BlockModal } from './users';

type Login = { id: string; deviceId: string; at: string; email: string | null; role: string | null; ip: string | null; person: string | null; schoolName: string | null; deviceType: string; os: string; browser: string; isApp: boolean };
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <input type="checkbox" aria-label={label} checked={checked} onChange={onChange} onClick={(e) => e.stopPropagation()} className="h-4 w-4 cursor-pointer rounded border-border accent-[hsl(var(--primary))]" />;
}

function DeviceModal({ device, onClose, blockedEmails }: { device: Device; onClose: () => void; blockedEmails: Set<string> }) {
  const actions = useDeviceActions();
  const history = useQuery({ queryKey: ['hq', 'logins', device.deviceId], queryFn: () => jiibApi<{ at: string; email: string | null }[]>(`/api/hq/devices/${encodeURIComponent(device.deviceId)}/logins`), retry: false });
  const rows: [string, string][] = [['Person', device.label || device.email || 'Parent / guardian'], ['Email', device.email ?? '—'], ['Role', device.role ?? '—'], ['School', device.schoolName ?? '—'], ['Device', `${device.deviceType} · ${device.os}`], ['Opened with', device.isApp ? 'Installed app' : device.browser], ['Address (IP)', device.ip ?? '—'], ['First seen', new Date(device.firstSeen).toLocaleString()], ['Last active', timeAgo(device.lastSeen)], ['Sign-ins', String(device.loginCount)]];
  return <Modal title="Device details" onClose={onClose}>
    <div className="mb-4 flex flex-wrap gap-2">{device.online ? <Pill tone="green">Online now</Pill> : <Pill>Offline</Pill>}{device.blocked && <Pill tone="red">Blocked</Pill>}{!device.blocked && device.revoked && <Pill tone="amber">Signed out</Pill>}{device.isApp && <Pill tone="blue">App</Pill>}</div>
    <dl className="divide-y divide-border rounded-xl border border-border">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-3 py-2 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="break-all text-right font-medium">{v}</dd></div>)}</dl>
    {actions.error && <p role="alert" className="mt-3 text-sm text-destructive">{actions.error}</p>}
    <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" className={btnGhost} disabled={device.revoked} onClick={() => void actions.signOut(device.deviceId)}><LogOut size={15} />{device.revoked ? 'Sign-out sent' : 'Sign out'}</button>
      {device.blocked ? <button type="button" className={btnGhost} onClick={() => void actions.unblockDevice(device.deviceId)}>Unblock device</button> : <button type="button" className={btnDanger} onClick={() => void actions.blockDevice(device.deviceId)}><Ban size={15} />Block device</button>}
      {device.email && blockedEmails.has(device.email.toLowerCase()) && <button type="button" className={btnGhost} onClick={() => void actions.unblockAccount(device.email!)}>Unblock account</button>}
    </div>
    <h3 className="mb-2 mt-6 text-sm font-semibold">Sign-in history</h3>
    {history.isLoading ? <Spinner /> : <ul className="divide-y divide-border rounded-xl border border-border text-sm">{(history.data ?? []).length ? history.data!.map((e, i) => <li key={i} className="flex justify-between gap-3 px-3 py-2"><span>{e.email ?? 'Parent / guardian'}</span><span className="text-muted-foreground">{when(e.at)}</span></li>) : <li className="px-3 py-3 text-muted-foreground">No sign-ins recorded.</li>}</ul>}
  </Modal>;
}

export function DevicesPanel({ hq, schoolId }: { hq: Hq; schoolId?: string }) {
  const actions = useDeviceActions();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'online' | 'out' | 'blocked' | 'suspicious'>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<Device | null>(null);
  const [blocking, setBlocking] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string[] | null>(null);
  const devices = (hq.devices.data ?? []).filter((d) => !schoolId || d.schoolId === schoolId);
  const blockedEmails = useMemo(() => new Set((hq.blocked.data ?? []).map((b) => b.email.toLowerCase())), [hq.blocked.data]);
  const suspicious = useMemo(() => new Set(suspiciousAccounts(devices).map((s) => s.email)), [devices]);
  const list = devices.filter((d) => `${d.label ?? ''} ${d.email ?? ''} ${d.schoolName ?? ''} ${d.ip ?? ''} ${d.os} ${d.browser}`.toLowerCase().includes(search.toLowerCase())
    && (status === 'all' || (status === 'online' && d.online) || (status === 'out' && d.revoked && !d.blocked) || (status === 'blocked' && (d.blocked || (d.email ? blockedEmails.has(d.email.toLowerCase()) : false))) || (status === 'suspicious' && !!d.email && suspicious.has(d.email))));
  const ids = list.map((d) => d.deviceId);
  const allOn = ids.length > 0 && ids.every((id) => picked.includes(id));
  const toggle = (id: string) => setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const chips: [typeof status, string][] = [['all', 'All'], ['online', `Online (${devices.filter((d) => d.online).length})`], ['out', 'Signed out'], ['blocked', 'Blocked'], ['suspicious', `Suspicious (${suspicious.size})`]];
  if (hq.devices.isLoading) return <Spinner />;
  return <>
    {hq.devices.isError && <Notice tone="info"><strong>Device tracking is not switched on yet.</strong> Run hq-setup.sql once in the Supabase SQL editor, then refresh.</Notice>}
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <label className="relative min-w-[220px] flex-1"><Search size={15} className="absolute left-3 top-3 text-muted-foreground" aria-hidden="true" /><input aria-label="Search devices" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, school, IP" className={`${inputCls} pl-9`} /></label>
      <div className="flex gap-1.5 overflow-x-auto">{chips.map(([key, label]) => <button key={key} type="button" onClick={() => setStatus(key)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${status === key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>{label}</button>)}</div>
    </div>
    {picked.length > 0 && <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5"><span className="text-sm font-semibold">{picked.length} selected</span><div className="flex gap-2"><button type="button" className={btnGhost} onClick={() => setPicked([])}>Clear</button><button type="button" className={btnDanger} onClick={() => setConfirmDelete(picked)}><Trash2 size={15} />Delete</button></div></div>}
    {actions.error && <Notice tone="error">{actions.error}</Notice>}
    <Surface>
      {list.length === 0 ? <Empty icon={<Search size={22} />} title="No devices match" /> : <>
        <table className="hidden w-full text-sm lg:table"><thead className="border-b border-border bg-muted/40"><tr><th className="w-12 px-4"><Check checked={allOn} onChange={() => setPicked(allOn ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])])} label="Select all" /></th><th className={th}>Device</th><th className={th}>Person</th>{!schoolId && <th className={th}>School</th>}<th className={th}>Address</th><th className={th}>Last active</th><th className="w-12" /></tr></thead>
          <tbody className="divide-y divide-border">{list.map((d) => <tr key={d.deviceId} onClick={() => setOpen(d)} className={`cursor-pointer transition hover:bg-muted/40 ${picked.includes(d.deviceId) ? 'bg-primary/5' : ''}`}>
            <td className="px-4"><Check checked={picked.includes(d.deviceId)} onChange={() => toggle(d.deviceId)} label={`Select ${d.label || d.email || 'device'}`} /></td>
            <td className={td}><span className="flex items-center gap-2.5"><span className={d.online ? 'text-emerald-500' : 'text-muted-foreground'}><DeviceIcon type={d.deviceType} /></span><span>{d.os}<span className="block text-xs text-muted-foreground">{d.isApp ? 'Installed app' : d.browser}</span></span></span></td>
            <td className={td}>{d.label || d.email || 'Parent / guardian'}<span className="block text-xs text-muted-foreground">{d.role}</span></td>
            {!schoolId && <td className={`${td} text-muted-foreground`}>{d.schoolName ?? '—'}</td>}
            <td className={`${td} text-xs text-muted-foreground`}>{d.ip ?? '—'}</td>
            <td className={td}><span className="flex flex-wrap items-center gap-1.5">{d.online ? <span className="font-medium text-emerald-600">Online</span> : timeAgo(d.lastSeen)}{d.blocked && <Pill tone="red">Blocked</Pill>}{!d.blocked && d.revoked && <Pill tone="amber">Signed out</Pill>}</span></td>
            <td className="pr-3"><RowMenu d={d} accountBlocked={d.email ? blockedEmails.has(d.email.toLowerCase()) : false} onOpen={() => setOpen(d)} onBlockAccount={() => setBlocking(d.email)} onDelete={() => setConfirmDelete([d.deviceId])} /></td></tr>)}</tbody></table>
        <ul className="divide-y divide-border lg:hidden">{list.map((d) => <li key={d.deviceId} onClick={() => setOpen(d)} className="flex items-center gap-3 px-4 py-3">
          <Check checked={picked.includes(d.deviceId)} onChange={() => toggle(d.deviceId)} label="Select" />
          <span className={d.online ? 'text-emerald-500' : 'text-muted-foreground'}><DeviceIcon type={d.deviceType} size={22} /></span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{d.label || d.email || 'Parent / guardian'}</p><p className="truncate text-xs text-muted-foreground">{d.schoolName ?? '—'} · {d.os} · {d.online ? 'Online' : timeAgo(d.lastSeen)}</p></div>
          <RowMenu d={d} accountBlocked={d.email ? blockedEmails.has(d.email.toLowerCase()) : false} onOpen={() => setOpen(d)} onBlockAccount={() => setBlocking(d.email)} onDelete={() => setConfirmDelete([d.deviceId])} /></li>)}</ul></>}
    </Surface>
    {open && <DeviceModal device={devices.find((d) => d.deviceId === open.deviceId) ?? open} blockedEmails={blockedEmails} onClose={() => setOpen(null)} />}
    {blocking && <BlockModal email={blocking} onClose={() => setBlocking(null)} onBlock={(reason) => void actions.blockAccount(blocking, reason)} />}
    {confirmDelete && <ConfirmDelete title={`Delete ${confirmDelete.length} device${confirmDelete.length === 1 ? '' : 's'}?`} text="They are removed from this list together with their sign-in history. A device that signs in again will simply appear again." onClose={() => setConfirmDelete(null)} onConfirm={() => { void actions.deleteDevices(confirmDelete).then(() => setPicked((p) => p.filter((id) => !confirmDelete.includes(id)))); setConfirmDelete(null); }} />}
  </>;
}

function RowMenu({ d, accountBlocked, onOpen, onBlockAccount, onDelete }: { d: Device; accountBlocked: boolean; onOpen: () => void; onBlockAccount: () => void; onDelete: () => void }) {
  const actions = useDeviceActions();
  return <DotsMenu label="Device options" items={[
    { label: 'View details', onClick: onOpen },
    { label: 'Sign out device', icon: <LogOut size={16} />, onClick: () => void actions.signOut(d.deviceId), hidden: d.revoked },
    d.blocked ? { label: 'Unblock device', onClick: () => void actions.unblockDevice(d.deviceId) } : { label: 'Block device', icon: <Ban size={16} />, onClick: () => void actions.blockDevice(d.deviceId), danger: true },
    { label: 'Block account', icon: <ShieldAlert size={16} />, onClick: onBlockAccount, hidden: !d.email || accountBlocked, danger: true },
    { label: 'Delete', icon: <Trash2 size={16} />, onClick: onDelete, danger: true },
  ]} />;
}

function ConfirmDelete({ title, text, onClose, onConfirm }: { title: string; text: string; onClose: () => void; onConfirm: () => void }) {
  return <Modal title={title} onClose={onClose} footer={<><button type="button" className={btnGhost} onClick={onClose}>Cancel</button><button type="button" className={btnDanger} onClick={onConfirm}><Trash2 size={15} />Delete</button></>}><p className="text-sm text-muted-foreground">{text}</p></Modal>;
}

function LoginLog({ hq }: { hq: Hq }) {
  const actions = useDeviceActions();
  const q = useQuery({ queryKey: ['hq', 'logins'], queryFn: () => jiibApi<Login[]>('/api/hq/logins?limit=600'), retry: false });
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<null | { title: string; text: string; run: () => void }>(null);
  const list = (q.data ?? []).filter((l) => `${l.email ?? ''} ${l.person ?? ''} ${l.schoolName ?? ''} ${l.ip ?? ''} ${l.os} ${l.browser}`.toLowerCase().includes(search.toLowerCase()));
  const ids = list.map((l) => l.id);
  const allOn = ids.length > 0 && ids.every((id) => picked.includes(id));
  const toggle = (id: string) => setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const done = () => setPicked([]);
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <Notice tone="info">The login log is not available yet. Run hq-setup.sql once in the Supabase SQL editor.</Notice>;
  void hq;
  return <>
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <label className="relative min-w-[220px] flex-1"><Search size={15} className="absolute left-3 top-3 text-muted-foreground" aria-hidden="true" /><input aria-label="Search the login log" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, school, IP" className={`${inputCls} pl-9`} /></label>
      <DotsMenu label="Clean up the log" items={[
        { label: 'Delete entries older than 30 days', icon: <Eraser size={16} />, onClick: () => setConfirm({ title: 'Delete entries older than 30 days?', text: 'Older sign-in entries are removed from the log. This cannot be undone.', run: () => void actions.deleteLogins({ olderThanDays: 30 }) }) },
        { label: 'Clear the whole log', icon: <Trash2 size={16} />, danger: true, onClick: () => setConfirm({ title: 'Clear the whole login log?', text: 'Every sign-in entry is deleted. This cannot be undone.', run: () => void actions.deleteLogins({ all: true }).then(done) }) },
      ]} />
    </div>
    {picked.length > 0 && <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5"><span className="text-sm font-semibold">{picked.length} selected</span><div className="flex gap-2"><button type="button" className={btnGhost} onClick={done}>Clear</button><button type="button" className={btnDanger} onClick={() => setConfirm({ title: `Delete ${picked.length} entr${picked.length === 1 ? 'y' : 'ies'}?`, text: 'The selected sign-in entries are removed from the log. This cannot be undone.', run: () => void actions.deleteLogins({ ids: picked }).then(done) })}><Trash2 size={15} />Delete</button></div></div>}
    {actions.error && <Notice tone="error">{actions.error}</Notice>}
    <Surface>
      {list.length === 0 ? <Empty icon={<Search size={22} />} title="The login log is empty" /> : <>
        <table className="hidden w-full text-sm md:table"><thead className="border-b border-border bg-muted/40"><tr><th className="w-12 px-4"><Check checked={allOn} onChange={() => setPicked(allOn ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])])} label="Select all" /></th><th className={th}>When</th><th className={th}>Person</th><th className={th}>School</th><th className={th}>Device</th><th className={th}>Address</th></tr></thead>
          <tbody className="divide-y divide-border">{list.map((l) => <tr key={l.id} onClick={() => toggle(l.id)} className={`cursor-pointer transition hover:bg-muted/40 ${picked.includes(l.id) ? 'bg-primary/5' : ''}`}>
            <td className="px-4"><Check checked={picked.includes(l.id)} onChange={() => toggle(l.id)} label="Select entry" /></td>
            <td className={`${td} whitespace-nowrap`}>{when(l.at)}<span className="block text-xs text-muted-foreground">{relTime(l.at)}</span></td>
            <td className={td}><span className="flex items-center gap-2.5"><Avatar name={l.person || l.email || 'Parent'} size={30} /><span className="min-w-0"><span className="block truncate">{l.person || l.email || 'Parent / guardian'}</span><span className="block text-xs text-muted-foreground">{l.role}</span></span></span></td>
            <td className={`${td} text-muted-foreground`}>{l.schoolName ?? '—'}</td><td className={`${td} text-muted-foreground`}>{l.os || l.deviceType}{l.isApp ? ' · app' : l.browser ? ` · ${l.browser}` : ''}</td><td className={`${td} text-xs text-muted-foreground`}>{l.ip ?? '—'}</td></tr>)}</tbody></table>
        <ul className="divide-y divide-border md:hidden">{list.map((l) => <li key={l.id} onClick={() => toggle(l.id)} className="flex items-center gap-3 px-4 py-3"><Check checked={picked.includes(l.id)} onChange={() => toggle(l.id)} label="Select entry" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{l.person || l.email || 'Parent / guardian'}</p><p className="truncate text-xs text-muted-foreground">{l.schoolName ?? '—'} · {l.os || l.deviceType}</p></div><span className="shrink-0 text-xs text-muted-foreground">{relTime(l.at)}</span></li>)}</ul></>}
    </Surface>
    {confirm && <ConfirmDelete title={confirm.title} text={confirm.text} onClose={() => setConfirm(null)} onConfirm={() => { confirm.run(); setConfirm(null); }} />}
  </>;
}

function Blocked({ hq }: { hq: Hq }) {
  const actions = useDeviceActions();
  const list = hq.blocked.data ?? [];
  return <Surface>{list.length === 0 ? <Empty icon={<ShieldAlert size={22} />} title="No blocked accounts" text="Accounts you block appear here and can be unblocked at any time." /> : <ul className="divide-y divide-border">{list.map((b) => <li key={b.email} className="flex items-center gap-3 px-4 py-3"><Avatar name={b.email} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{b.email}</p><p className="truncate text-xs text-muted-foreground">{b.reason || 'No reason given'} · {timeAgo(b.blockedAt)}</p></div><button type="button" className={btnGhost} onClick={() => void actions.unblockAccount(b.email)}>Unblock</button></li>)}</ul>}</Surface>;
}

export function SecurityPage({ hq }: { hq: Hq }) {
  const [tab, setTab] = useState<'devices' | 'logins' | 'blocked'>('devices');
  return <div>
    <PageHead title="Devices & logins" subtitle="Who is signed in, on what, and from where" />
    <Tabs active={tab} onPick={(k) => setTab(k as typeof tab)} tabs={[{ key: 'devices', label: 'Devices', count: hq.devices.data?.length ?? '' }, { key: 'logins', label: 'Login log' }, { key: 'blocked', label: 'Blocked', count: hq.blocked.data?.length || '' }]} />
    {tab === 'devices' && <DevicesPanel hq={hq} />}{tab === 'logins' && <LoginLog hq={hq} />}{tab === 'blocked' && <Blocked hq={hq} />}
  </div>;
}
