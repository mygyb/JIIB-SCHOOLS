// Everyone who signs in to a school: one clean list with search, filters and a three-dots menu per person.
import { useState } from 'react';
import { Ban, Building2, CheckCircle2, Search, ShieldAlert, Smartphone, UsersRound } from 'lucide-react';
import { useDeviceActions } from './devices';
import type { Hq, Staff } from './shared';
import { Avatar, btnDanger, btnGhost, DotsMenu, Empty, Field, inputCls, Modal, Notice, PageHead, Pill, Spinner, Surface, td, th, usePath } from './ui';

const ROLE_LABEL: Record<string, string> = { admin: 'Administrator', teacher: 'Teacher', headteacher: 'Head teacher', bursar: 'Bursar' };

export function BlockModal({ email, onClose, onBlock }: { email: string; onClose: () => void; onBlock: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  return <Modal title="Block this account?" onClose={onClose} footer={<><button type="button" className={btnGhost} onClick={onClose}>Cancel</button><button type="button" className={btnDanger} onClick={() => { onBlock(reason); onClose(); }}><Ban size={15} />Block account</button></>}>
    <p className="mb-4 text-sm text-muted-foreground"><strong className="text-foreground">{email}</strong> will be signed out on every device and cannot sign in until you unblock it.</p>
    <Field label="Reason (optional)"><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: left the school" /></Field>
  </Modal>;
}

export function UsersTable({ hq, schoolId }: { hq: Hq; schoolId?: string }) {
  const { go } = usePath();
  const actions = useDeviceActions();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [blocking, setBlocking] = useState<Staff | null>(null);
  const blocked = new Set((hq.blocked.data ?? []).map((b) => b.email.toLowerCase()));
  const staff = (hq.staff.data ?? []).filter((s) => (!schoolId || s.schoolId === schoolId) && (!role || s.role === role) && `${s.displayName ?? ''} ${s.email} ${s.schoolName}`.toLowerCase().includes(search.toLowerCase()));
  const devicesOf = (email: string) => (hq.devices.data ?? []).filter((d) => d.email?.toLowerCase() === email.toLowerCase()).length;
  if (hq.staff.isLoading) return <Spinner />;
  return <>
    <div className="mb-3 flex flex-wrap gap-2">
      <label className="relative min-w-[220px] flex-1"><Search size={15} className="absolute left-3 top-3 text-muted-foreground" aria-hidden="true" /><input aria-label="Search users" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or school" className={`${inputCls} pl-9`} /></label>
      <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className={`${inputCls} w-auto`}><option value="">All roles</option>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    </div>
    {actions.error && <Notice tone="error">{actions.error}</Notice>}
    <Surface>
      {staff.length === 0 ? <Empty icon={<UsersRound size={22} />} title="No users found" text="Try a different search or filter." /> : <>
        <table className="hidden w-full text-sm md:table"><thead className="border-b border-border bg-muted/40"><tr><th className={th}>Person</th><th className={th}>Role</th>{!schoolId && <th className={th}>School</th>}<th className={th}>Devices</th><th className={th}>Status</th><th className="w-12" /></tr></thead>
          <tbody className="divide-y divide-border">{staff.map((s) => { const isBlocked = blocked.has(s.email.toLowerCase()); return <tr key={`${s.schoolId}-${s.email}`} className="transition hover:bg-muted/40">
            <td className={td}><span className="flex items-center gap-3"><Avatar name={s.displayName || s.email} /><span className="min-w-0"><span className="block truncate font-medium">{s.displayName || s.email}</span><span className="block truncate text-xs text-muted-foreground">{s.email}</span></span></span></td>
            <td className={td}><Pill tone={s.role === 'admin' ? 'blue' : 'muted'}>{ROLE_LABEL[s.role] ?? s.role}</Pill></td>
            {!schoolId && <td className={`${td} text-muted-foreground`}>{s.schoolName}</td>}
            <td className={`${td} text-muted-foreground`}>{devicesOf(s.email)}</td>
            <td className={td}>{isBlocked ? <Pill tone="red">Blocked</Pill> : <Pill tone="green">Active</Pill>}</td>
            <td className="pr-3"><Menu s={s} isBlocked={isBlocked} onBlock={() => setBlocking(s)} onUnblock={() => void actions.unblockAccount(s.email)} onSchool={() => go(`schools/${s.schoolId}`)} onDevices={() => go('security')} /></td></tr>; })}</tbody></table>
        <ul className="divide-y divide-border md:hidden">{staff.map((s) => { const isBlocked = blocked.has(s.email.toLowerCase()); return <li key={`${s.schoolId}-${s.email}`} className="flex items-center gap-3 px-4 py-3">
          <Avatar name={s.displayName || s.email} size={40} /><div className="min-w-0 flex-1"><p className="flex items-center gap-2 truncate text-sm font-semibold">{s.displayName || s.email}{isBlocked && <Pill tone="red">Blocked</Pill>}</p><p className="truncate text-xs text-muted-foreground">{ROLE_LABEL[s.role] ?? s.role} · {s.schoolName}</p></div>
          <Menu s={s} isBlocked={isBlocked} onBlock={() => setBlocking(s)} onUnblock={() => void actions.unblockAccount(s.email)} onSchool={() => go(`schools/${s.schoolId}`)} onDevices={() => go('security')} /></li>; })}</ul></>}
    </Surface>
    {blocking && <BlockModal email={blocking.email} onClose={() => setBlocking(null)} onBlock={(reason) => void actions.blockAccount(blocking.email, reason)} />}
  </>;
}

function Menu({ s, isBlocked, onBlock, onUnblock, onSchool, onDevices }: { s: Staff; isBlocked: boolean; onBlock: () => void; onUnblock: () => void; onSchool: () => void; onDevices: () => void }) {
  return <DotsMenu label={`Options for ${s.displayName || s.email}`} items={[
    { label: 'Open school', icon: <Building2 size={16} />, onClick: onSchool },
    { label: 'See devices', icon: <Smartphone size={16} />, onClick: onDevices },
    isBlocked ? { label: 'Unblock account', icon: <CheckCircle2 size={16} />, onClick: onUnblock } : { label: 'Block account', icon: <ShieldAlert size={16} />, onClick: onBlock, danger: true },
  ]} />;
}

export function UsersPage({ hq }: { hq: Hq }) {
  const total = hq.staff.data?.length ?? 0;
  return <div><PageHead title="Users" subtitle={`${total} staff account${total === 1 ? '' : 's'} across all schools`} /><UsersTable hq={hq} /></div>;
}
