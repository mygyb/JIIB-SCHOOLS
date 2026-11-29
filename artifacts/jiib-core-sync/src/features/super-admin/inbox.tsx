// Inbox laid out like a chat app: every school has its own chat, with a badge for unread messages, mute, pin and archive.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowLeft, BellOff, Building2, Megaphone, Pin, Search, Send, Volume2 } from 'lucide-react';
import { jiibApi } from '@/lib/jiib-api';
import type { Hq, HelpMessage } from './shared';
import { Avatar, DotsMenu, inputCls, Notice, usePath } from './ui';
import { buildThreads, clean, useInboxPrefs } from './inbox-state';

const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
const listTime = (iso: string) => { const d = new Date(iso); const today = new Date(); return d.toDateString() === today.toDateString() ? clock(iso) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
const dayLabel = (iso: string) => { const d = new Date(iso); const t = new Date(); const y = new Date(Date.now() - 86_400_000); return d.toDateString() === t.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };

export function InboxPage({ hq }: { hq: Hq }) {
  const { parts, go } = usePath();
  const qc = useQueryClient();
  const { prefs, toggle, markRead } = useInboxPrefs();
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const active = parts[1] ?? '';
  const schools = hq.analytics.data?.schools ?? [];
  const threads = useMemo(() => buildThreads(hq.inbox.data ?? [], prefs.read), [hq.inbox.data, prefs.read]);
  const byId = new Map(threads.map((t) => [t.schoolId, t]));

  // One chat per school, even when nothing has been said yet.
  const chats = schools.map((s) => ({ school: s, thread: byId.get(s.id) })).filter(({ school, thread }) =>
    school.name.toLowerCase().includes(search.toLowerCase()) && (showArchived ? prefs.archived.includes(school.id) : !prefs.archived.includes(school.id) || (thread?.unread ?? 0) > 0 && false));
  chats.sort((a, b) => Number(prefs.pinned.includes(b.school.id)) - Number(prefs.pinned.includes(a.school.id)) || (b.thread?.last.createdAt ?? '').localeCompare(a.thread?.last.createdAt ?? '') || a.school.name.localeCompare(b.school.name));
  const archivedCount = prefs.archived.length;

  const open = active === 'announce' ? null : schools.find((s) => s.id === active);
  const thread = open ? byId.get(open.id) : undefined;
  useEffect(() => { if (open && thread?.last) markRead(open.id, thread.last.createdAt); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open?.id, thread?.last.id]);

  const send = async (schoolIds: string[], text: string) => {
    await jiibApi('/api/schools/portfolio/messages', { method: 'POST', body: JSON.stringify({ message: text, schoolIds }) });
    await qc.invalidateQueries({ queryKey: ['hq', 'inbox'] });
  };

  const listPane = <div className={`${active ? 'hidden md:flex' : 'flex'} h-full w-full flex-col border-r border-border bg-card md:w-[360px] md:shrink-0`}>
    <div className="space-y-3 p-3">
      <h1 className="px-1 font-display text-xl font-semibold">Chats</h1>
      <label className="relative block"><Search size={15} className="absolute left-3 top-3 text-muted-foreground" aria-hidden="true" /><input aria-label="Search chats" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search schools" className={`${inputCls} rounded-full bg-muted pl-9`} /></label>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto">
      {!showArchived && <button type="button" onClick={() => go('inbox/announce')} className={`flex w-full items-center gap-3 px-3 py-3 text-left transition hover:bg-muted/60 ${active === 'announce' ? 'bg-muted' : ''}`}>
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Megaphone size={22} /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Announcements</span><span className="block truncate text-xs text-muted-foreground">Send one message to many schools</span></span></button>}
      {showArchived && <button type="button" onClick={() => setShowArchived(false)} className="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-primary"><ArrowLeft size={16} />Back to chats</button>}
      {!showArchived && archivedCount > 0 && <button type="button" onClick={() => setShowArchived(true)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-muted-foreground hover:bg-muted/60"><Archive size={18} />Archived<span className="ml-auto text-xs font-semibold">{archivedCount}</span></button>}
      {chats.length === 0 && <p className="px-6 py-10 text-center text-sm text-muted-foreground">{search ? 'No chat matches.' : showArchived ? 'No archived chats.' : 'No schools yet.'}</p>}
      {chats.map(({ school, thread: t }) => {
        const muted = prefs.muted.includes(school.id); const pinned = prefs.pinned.includes(school.id); const on = active === school.id;
        return <div key={school.id} className={`group flex items-center gap-3 px-3 py-3 transition hover:bg-muted/60 ${on ? 'bg-muted' : ''}`}>
          <button type="button" onClick={() => go(`inbox/${school.id}`)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <Avatar name={school.name} src={school.logoUrl} size={48} />
            <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-2"><span className="truncate text-sm font-semibold">{school.name}</span>{t && <span className={`shrink-0 text-[11px] ${t.unread && !muted ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>{listTime(t.last.createdAt)}</span>}</span>
              <span className="flex items-center justify-between gap-2"><span className="truncate text-[13px] text-muted-foreground">{t ? `${t.last.direction === 'out' ? 'You: ' : ''}${clean(t.last.message)}` : 'No messages yet'}</span>
                <span className="flex shrink-0 items-center gap-1.5">{muted && <BellOff size={13} className="text-muted-foreground" />}{pinned && <Pin size={13} className="text-muted-foreground" />}{!!t?.unread && <span className={`grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold leading-5 text-white ${muted ? 'bg-muted-foreground/60' : 'bg-primary'}`}>{t.unread}</span>}</span></span></span></button>
          <div className="opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100"><ChatMenu id={school.id} prefs={prefs} toggle={toggle} go={go} onMarkUnread={() => markRead(school.id, '')} /></div></div>;
      })}
    </div>
  </div>;

  const chatPane = <div className={`${active ? 'flex' : 'hidden md:flex'} h-full min-w-0 flex-1 flex-col bg-muted/30`}>
    {active === 'announce' ? <Announce schools={schools} onBack={() => go('inbox')} send={send} />
      : open ? <Chat key={open.id} school={open} messages={thread?.messages ?? []} muted={prefs.muted.includes(open.id)} onBack={() => go('inbox')} send={(text) => send([open.id], text)} menu={<ChatMenu id={open.id} prefs={prefs} toggle={toggle} go={go} onMarkUnread={() => { markRead(open.id, ''); go('inbox'); }} />} />
        : <div className="m-auto max-w-sm px-6 text-center"><span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-primary/10 text-primary"><Building2 size={28} /></span><p className="font-display text-lg font-semibold">J-SCHOOLS Inbox</p><p className="mt-1 text-sm text-muted-foreground">Pick a school to read its help requests and reply, or send an announcement to many schools at once.</p></div>}
  </div>;

  return <div className="flex h-[calc(100dvh-3.5rem-4rem)] lg:h-[calc(100dvh-3.5rem)]" data-testid="hq-inbox">{listPane}{chatPane}</div>;
}

function ChatMenu({ id, prefs, toggle, go, onMarkUnread }: { id: string; prefs: ReturnType<typeof useInboxPrefs>['prefs']; toggle: ReturnType<typeof useInboxPrefs>['toggle']; go: (to: string) => void; onMarkUnread: () => void }) {
  const muted = prefs.muted.includes(id), pinned = prefs.pinned.includes(id), archived = prefs.archived.includes(id);
  return <DotsMenu label="Chat options" items={[
    { label: muted ? 'Unmute notifications' : 'Mute notifications', icon: muted ? <Volume2 size={16} /> : <BellOff size={16} />, onClick: () => toggle('muted', id) },
    { label: pinned ? 'Unpin chat' : 'Pin chat', icon: <Pin size={16} />, onClick: () => toggle('pinned', id) },
    { label: archived ? 'Unarchive chat' : 'Archive chat', icon: <Archive size={16} />, onClick: () => toggle('archived', id) },
    { label: 'Mark as unread', onClick: onMarkUnread },
    { label: 'Open school', icon: <Building2 size={16} />, onClick: () => go(`schools/${id}`) },
  ]} />;
}

function Chat({ school, messages, muted, onBack, send, menu }: { school: { id: string; name: string; logoUrl?: string | null }; messages: HelpMessage[]; muted: boolean; onBack: () => void; send: (text: string) => Promise<void>; menu: React.ReactNode }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);
  const submit = async () => {
    const value = text.trim(); if (!value || busy) return;
    setBusy(true); setError('');
    try { await send(value); setText(''); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not send.'); }
    setBusy(false);
  };
  let lastDay = '';
  return <>
    <div className="flex items-center gap-3 border-b border-border bg-card px-3 py-2.5">
      <button type="button" aria-label="Back to chats" onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted md:hidden"><ArrowLeft size={20} /></button>
      <Avatar name={school.name} src={school.logoUrl} size={40} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{school.name}</p><p className="text-xs text-muted-foreground">{muted ? 'Muted · ' : ''}School administrators</p></div>{menu}
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6">
      {messages.length === 0 && <p className="mx-auto mt-10 max-w-xs rounded-xl bg-card px-4 py-3 text-center text-sm text-muted-foreground shadow-sm">No messages with this school yet. Say hello below.</p>}
      {messages.map((m) => { const d = dayLabel(m.createdAt); const head = d !== lastDay; lastDay = d; const mine = m.direction === 'out';
        return <div key={m.id}>{head && <p className="my-3 text-center"><span className="rounded-full bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-sm">{d}</span></p>}
          <div className={`mb-1.5 flex ${mine ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm shadow-sm sm:max-w-[65%] ${mine ? 'rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md bg-card'}`}>
            {!mine && m.senderName && <p className="mb-0.5 text-[11px] font-semibold text-primary">{m.senderName}</p>}<p className="whitespace-pre-wrap break-words">{clean(m.message)}</p><p className={`mt-1 text-right text-[10px] ${mine ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{clock(m.createdAt)}</p></div></div></div>; })}
      <div ref={end} />
    </div>
    {error && <div className="px-3"><Notice tone="error">{error}</Notice></div>}
    <form className="flex items-end gap-2 border-t border-border bg-card p-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <textarea aria-label="Message" rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit(); } }} placeholder="Type a message" className="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-input bg-background px-4 py-2.5 text-sm outline-none focus:border-primary" />
      <button aria-label="Send" disabled={!text.trim() || busy} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"><Send size={18} /></button>
    </form>
  </>;
}

function Announce({ schools, onBack, send }: { schools: Array<{ id: string; name: string; active: boolean }>; onBack: () => void; send: (ids: string[], text: string) => Promise<void> }) {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = picked.length ? picked : schools.filter((s) => s.active).map((s) => s.id);
  const go = async () => {
    setBusy(true); setNote(null);
    try { await send(ids, text.trim()); setText(''); setNote({ ok: true, text: `Sent to ${ids.length} school${ids.length === 1 ? '' : 's'}.` }); } catch (cause) { setNote({ ok: false, text: cause instanceof Error ? cause.message : 'Could not send.' }); }
    setBusy(false);
  };
  return <>
    <div className="flex items-center gap-3 border-b border-border bg-card px-3 py-2.5"><button type="button" aria-label="Back to chats" onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted md:hidden"><ArrowLeft size={20} /></button><span className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground"><Megaphone size={19} /></span><div><p className="text-sm font-semibold">Announcement</p><p className="text-xs text-muted-foreground">{picked.length ? `${picked.length} school${picked.length > 1 ? 's' : ''} chosen` : 'All active schools'}</p></div></div>
    <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6"><div className="mx-auto max-w-xl">
      {note && <Notice tone={note.ok ? 'ok' : 'error'}>{note.text}</Notice>}
      <p className="mb-2 text-xs font-semibold text-muted-foreground">Send to</p>
      <div className="mb-5 flex flex-wrap gap-2"><button type="button" onClick={() => setPicked([])} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${picked.length === 0 ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground'}`}>All active schools</button>{schools.map((s) => <button key={s.id} type="button" onClick={() => setPicked((c) => c.includes(s.id) ? c.filter((x) => x !== s.id) : [...c, s.id])} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${picked.includes(s.id) ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground'}`}>{s.name}</button>)}</div>
      <textarea aria-label="Announcement" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write the announcement for school administrators" className="w-full rounded-xl border border-input bg-card p-3 text-sm outline-none focus:border-primary" />
      <button type="button" data-testid="hq-send-announcement" disabled={!text.trim() || busy} onClick={() => void go()} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"><Send size={16} />{busy ? 'Sending…' : `Send to ${ids.length} school${ids.length === 1 ? '' : 's'}`}</button>
    </div></div>
  </>;
}
