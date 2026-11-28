import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, BarChart3, ClipboardList, FileText, Smartphone, UsersRound, Wallet, X, Zap } from 'lucide-react';
import { Count, FinalCta, Heading, Page, PlanCards } from './shell';
import { BursarLive, MoneyTransfer, PhoneMarks } from './scenes';

const DESIGNS = [
  { id: 'classic', name: 'Classic Navy', note: 'Traditional navy and red', src: '/showcase/report-classic.webp' },
  { id: 'elegant', name: 'Elegant Ledger', note: 'Ivory, burgundy and gold', src: '/showcase/report-elegant.webp' },
  { id: 'modern', name: 'Modern Minimal', note: 'Clean indigo and teal', src: '/showcase/report-modern.webp' },
  { id: 'bold', name: 'Bold Contemporary', note: 'Charcoal and electric blue', src: '/showcase/report-bold.webp' },
];

export function HomePage() {
  const [zoom, setZoom] = useState<string | null>(null);
  const zoomed = DESIGNS.find((d) => d.id === zoom) ?? null;
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);
  return <Page title="J-SCHOOLS | School Management System for Uganda">
    <section className="js-hero">
      <div className="js-blob js-blob--a" /><div className="js-blob js-blob--b" />
      <div className="js-hero-in">
        <div className="js-hero-copy">
          <p className="js-pill" data-fly="up"><Zap size={14} /> Built for schools in Uganda</p>
          <h1 data-fly="left">Run your whole school from <em>one place.</em></h1>
          <p className="js-hero-text" data-fly="left" style={{ ['--d' as string]: '120ms' }}>Students, marks, report cards, A-Level, fees in UGX and parents: one clear system, from Nursery to Senior 6. Free for 21 days.</p>
          <div className="js-hero-actions" data-fly="up" style={{ ['--d' as string]: '240ms' }}>
            <Link href="/register-school" className="js-btn js-btn--gold" data-testid="link-hero-register">Register your school <ArrowRight size={17} /></Link>
            <Link href="/pricing" className="js-btn js-btn--outline">See plans</Link>
          </div>
          <p className="js-hero-login" data-fly="up" style={{ ['--d' as string]: '320ms' }}>Already on J-SCHOOLS? <Link href="/login" data-testid="link-hero-login">Log in</Link></p>
        </div>
        <div className="js-hero-art" data-fly="right">
          <div className="js-photo-frame"><img src="/site/teacher.webp" width={1100} height={1100} alt="A school administrator entering records into J-SCHOOLS on a laptop" fetchPriority="high" /></div>
          <div className="js-float js-float--a"><span><ClipboardList size={18} /></span><div><b>Marks saved</b><small>S.3 Mathematics</small></div></div>
          <div className="js-float js-float--b"><span><Wallet size={18} /></span><div><b>UGX 12.4M</b><small>Fees collected</small></div></div>
          <div className="js-float js-float--c"><span><FileText size={18} /></span><div><b>Report cards</b><small>Ready to print</small></div></div>
        </div>
      </div>
    </section>

    <section className="js-stats"><div className="js-stats-in">
      <div data-fly="up"><b><Count to={4} /></b><span>report card designs</span></div>
      <div data-fly="up" style={{ ['--d' as string]: '90ms' }}><b><Count to={5} /></b><span>roles with their own view</span></div>
      <div data-fly="up" style={{ ['--d' as string]: '180ms' }}><b>S.6</b><span>Nursery to A-Level</span></div>
      <div data-fly="up" style={{ ['--d' as string]: '270ms' }}><b><Count to={21} /></b><span>days free to try</span></div>
    </div></section>

    <section className="js-section js-split">
      <div className="js-split-art" data-fly="left"><PhoneMarks /><div className="js-halo" /></div>
      <div className="js-split-copy" data-fly="right">
        <p className="js-eyebrow">Teachers</p>
        <h2>Marks entered on a phone, <em>in minutes.</em></h2>
        <p className="js-lead">Teachers enter AOI, midterm and end-of-term marks from any phone or computer. Totals and grades work themselves out, and work saved without internet is sent as soon as the phone is back online.</p>
        <ul className="js-ticks"><li>Each teacher sees only their own classes</li><li>Totals, grades and positions are automatic</li><li>Works on phones, tablets and computers</li></ul>
        <Link href="/features" className="js-link">See all features <ArrowRight size={16} /></Link>
      </div>
    </section>

    <section className="js-band">
      <img src="/site/pupils.webp" width={650} height={251} alt="Pupils in pink uniforms writing in class" loading="lazy" />
      <div className="js-band-in" data-fly="up"><h2>Every learner counted. Every mark in its place.</h2><p>From the first enrolment to the final report card.</p></div>
    </section>

    <section className="js-section js-split js-split--flip">
      <div className="js-split-copy" data-fly="left">
        <p className="js-eyebrow">Fees and the bursar</p>
        <h2>Fees paid the way <em>Uganda pays.</em></h2>
        <p className="js-lead">Parents pay by MTN MoMo, Airtel Money or bank. The bursar records each payment with its Transaction ID, a numbered receipt is issued, and the head teacher sees the totals straight away.</p>
        <ul className="js-ticks"><li>Fee structures per class, for Day and Boarding</li><li>Numbered receipts, in UGX</li><li>Defaulters list you can print or send as SMS</li></ul>
      </div>
      <div className="js-split-art" data-fly="right"><MoneyTransfer /></div>
    </section>

    <section className="js-section js-dark">
      <Heading eyebrow="Always up to date" light title={<>The bursar's dashboard, <em>updating live.</em></>} text="New payments, receipts and defaulters appear as they happen. When we improve J-SCHOOLS, the website updates itself, and the app tells you when to refresh." />
      <div data-fly="zoom"><BursarLive /></div>
    </section>

    <section className="js-section">
      <Heading eyebrow="Report cards" title={<>Report cards your school <em>will be proud of.</em></>} text="Four professional designs with your school's name, logo, motto and stamp. Tap a card to look closer." />
      <ul className="js-designs">
        {DESIGNS.map((d, i) => <li key={d.id} data-fly="up" style={{ ['--d' as string]: `${i * 100}ms` }}><button type="button" onClick={() => setZoom(d.id)} data-testid={`button-design-${d.id}`} aria-label={`View the ${d.name} report card larger`}><img src={d.src} width={900} height={1272} alt={`${d.name} end of term report card with a sample learner`} loading="lazy" /><span><strong>{d.name}</strong><small>{d.note}</small></span></button></li>)}
      </ul>
    </section>

    <section className="js-section js-split">
      <div className="js-split-art" data-fly="left"><div className="js-photo-frame js-photo-frame--wide"><img src="/site/students.webp" width={681} height={450} alt="Students working together on a laptop" loading="lazy" /></div></div>
      <div className="js-split-copy" data-fly="right">
        <p className="js-eyebrow">For the whole school</p>
        <h2>From the first bell to <em>the last update.</em></h2>
        <p className="js-lead">A teacher records marks. The bursar records a payment. The head teacher checks the term. A parent follows their child's results. Everything connects in one safe place.</p>
        <div className="js-mini"><span><UsersRound size={17} /> Students</span><span><BarChart3 size={17} /> Performance</span><span><Smartphone size={17} /> Parents</span></div>
      </div>
    </section>

    <section className="js-section js-soft">
      <Heading eyebrow="Plans" title={<>Simple plans, <em>fair prices.</em></>} text="Pick the plan that fits your number of learners. Pay per term or save with a full year." />
      <PlanCards compact />
      <p className="js-center" data-fly="up"><Link href="/pricing" className="js-link">Compare plans in detail <ArrowRight size={16} /></Link></p>
    </section>

    <FinalCta />

    {zoomed && <div className="js-lightbox" role="dialog" aria-modal="true" aria-label={`${zoomed.name} report card`} onMouseDown={(e) => { if (e.target === e.currentTarget) setZoom(null); }} data-testid="lightbox"><button type="button" aria-label="Close" onClick={() => setZoom(null)}><X size={22} /></button><img src={zoomed.src} alt={`${zoomed.name} end of term report card with a sample learner`} /><p>{zoomed.name} · sample learner</p></div>}
  </Page>;
}
