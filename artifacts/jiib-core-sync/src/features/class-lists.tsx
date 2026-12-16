import { useState } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download, Loader2, Printer, Users } from 'lucide-react';
import { getGetSchoolConfigQueryKey, useGetSchoolConfig } from '@workspace/api-client-react';
import type { School } from '@workspace/api-client-react';
import { LogoLoader } from '@/components/logo-loader';
import { jiibApi } from '@/lib/jiib-api';
import { getTerms, type SchoolConfig } from '@/lib/school-data';
import { buildClassListPdf, type ClassList } from '@/lib/class-list-pdf';
import { saveBlob } from '@/lib/marksheet-pdf';

type Student = { name: string; className: string; house: string; parentPhone: string | null };
type Meta = { termLabel: string; address: string; motto: string; year: string };

const slug = (value: string) => value.replace(/[^\w]+/g, '-');

export function ClassLists({ school }: { school: School }) {
  const config = useGetSchoolConfig(school.id, { query: { queryKey: getGetSchoolConfigQueryKey(school.id) } });
  const configData = (config.data?.data ?? {}) as SchoolConfig;
  const terms = getTerms(configData);
  const [picked, setPicked] = useState('');
  const termKey = picked || String(configData.activeTerm ?? '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  let isAdmin = false;
  try { isAdmin = localStorage.getItem('jiib.role') === 'School administrator'; } catch { /* hidden */ }

  const students = useQuery({
    queryKey: ['class-lists', school.id, termKey],
    queryFn: () => jiibApi<Student[]>(`/api/schools/${encodeURIComponent(school.id)}/students?termKey=${encodeURIComponent(termKey)}`),
    enabled: Boolean(termKey) && isAdmin,
  });
  // Header details (address, motto) come from the marksheet endpoint, which already returns them.
  const meta = useQuery({
    queryKey: ['class-lists-meta', school.id, termKey],
    queryFn: () => jiibApi<Meta>(`/api/schools/${encodeURIComponent(school.id)}/marksheets?termKey=${encodeURIComponent(termKey)}`),
    enabled: Boolean(termKey) && isAdmin,
  });

  const lists: ClassList[] = Array.from(new Set((students.data ?? []).map((s) => s.className)))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((name) => ({
      className: name,
      learners: (students.data ?? []).filter((s) => s.className === name).sort((a, b) => a.name.localeCompare(b.name))
        .map((s) => ({ name: s.name, house: s.house, parentPhone: s.parentPhone ?? '' })),
    }));
  const termLabel = meta.data?.termLabel || terms.find((t) => t.key === termKey)?.label || termKey;
  const total = lists.reduce((sum, l) => sum + l.learners.length, 0);

  const save = async (selected: ClassList[], key: string, filename: string) => {
    if (!selected.length) return;
    setBusy(key); setError('');
    try {
      const blob = await buildClassListPdf(selected, { schoolName: school.name, address: meta.data?.address ?? '', motto: meta.data?.motto ?? '', logoUrl: school.logoUrl, termLabel, year: meta.data?.year ?? '' });
      saveBlob(blob, filename);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the class list.');
    } finally { setBusy(''); }
  };

  if (!isAdmin) return <p className="rounded-xl bg-muted/50 p-5 text-sm text-muted-foreground">Class lists are available to the school administrator only.</p>;

  return <div className="fade-up" data-testid="class-lists-page">
    <Link href="/print-marksheets" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft size={15} /> Print marksheets</Link>
    <div className="mb-6">
      <p className="text-[10px] font-bold uppercase tracking-[.2em] text-primary">Academics & marks</p>
      <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight">Class lists</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Learner names, house and parent phone number, with your school header and a "Printed from J-SCHOOLS" footer. Save one class or all classes as a PDF.</p>
    </div>
    <div className="mb-5 flex flex-wrap items-center gap-2">
      {terms.length > 1 && <select aria-label="Term" value={termKey} onChange={(e) => setPicked(e.target.value)} className="h-10 rounded-lg border border-input bg-background px-3 text-sm">{terms.map((t) => <option key={t.key} value={t.key}>{t.label}{t.active ? ' (current)' : ''}</option>)}</select>}
      {students.data && <span className="text-xs font-semibold text-muted-foreground">{lists.length} class{lists.length === 1 ? '' : 'es'} · {total} learner{total === 1 ? '' : 's'}</span>}
      <button type="button" data-testid="button-all-class-lists" disabled={!lists.length || !meta.data || Boolean(busy)} onClick={() => void save(lists, 'all', `class-lists-${slug(termLabel)}.pdf`)}
        className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
        {busy === 'all' ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} />} All classes ({lists.length})
      </button>
    </div>
    {error && <p role="alert" className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    {(students.isLoading || meta.isLoading) && <LogoLoader label="Loading class lists…" />}
    {students.isError && <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-6 text-sm text-destructive">Could not load the learners. <button className="ml-2 font-semibold underline" onClick={() => void students.refetch()}>Try again</button></div>}
    {students.data && !lists.length && <p className="rounded-xl bg-muted/50 p-5 text-sm text-muted-foreground">There are no learners to list for this term.</p>}
    <ul className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
      {lists.map((l) => <li key={l.className} className="flex items-center gap-3 px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Users size={16} /></span>
        <div className="min-w-0 flex-1"><p className="truncate font-display text-base font-semibold">{l.className}</p><p className="text-xs text-muted-foreground">{l.learners.length} learner{l.learners.length === 1 ? '' : 's'}</p></div>
        <button type="button" data-testid={`button-class-list-${slug(l.className)}`} disabled={!meta.data || Boolean(busy)} onClick={() => void save([l], `c:${l.className}`, `${slug(l.className)}-class-list-${slug(termLabel)}.pdf`)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted disabled:opacity-50">
          {busy === `c:${l.className}` ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Save PDF
        </button>
      </li>)}
    </ul>
  </div>;
}
