import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowRight, Check, GraduationCap, Menu, X } from 'lucide-react';
import { InstallButton } from '@/components/pwa-ui';
import { useSecretTaps } from '@/lib/secret-taps';
import './site.css';

export const NAV = [
  { href: '/', label: 'Home' },
  { href: '/features', label: 'Features' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/news', label: 'News' },
  { href: '/contact', label: 'Contact' },
];

export const PLANS = [
  { key: 'starter', name: 'Starter', term: 155_000, year: 410_000, learners: '150', teachers: '15', blurb: 'For small schools getting started.' },
  { key: 'growth', name: 'Growth', term: 310_000, year: 820_000, learners: '500', teachers: 'Unlimited', blurb: 'For growing schools with more staff.', popular: true },
  { key: 'premium', name: 'Premium', term: 515_000, year: 1_325_000, learners: '1,000', teachers: 'Unlimited', blurb: 'For large schools with big classes.' },
];
export const PLAN_FEATURES = ['Students, classes and houses', 'Marks register and report cards (4 designs)', 'Fees, receipts and defaulters in UGX', 'SMS to parents and staff', 'Parents portal', 'Works on phones, tablets and computers'];
export const ugx = (n: number) => `UGX ${n.toLocaleString('en-US')}`;

const WHATSAPP_MESSAGE = 'Hello J-SCHOOLS, I would like to know more about the school management system for my school.';
export const WHATSAPP_NUMBERS = [
  { label: '0762 971 094', international: '256762971094' },
  { label: '0742 054 096', international: '256742054096' },
];
export const whatsappLink = (international: string) => `https://wa.me/${international}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

/** Fades and flies elements in as they scroll into view. Mark an element with data-fly="left|right|up|zoom". */
export function useReveal() {
  const [location] = useLocation();
  useEffect(() => {
    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-fly]'));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('in')); return; }
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add('in'); observer.unobserve(entry.target); } }), { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });
    items.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [location]);
}

export function Count({ to, suffix = '' }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setValue(to); return; }
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => { const p = Math.min(1, (now - start) / 1400); setValue(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) frame = requestAnimationFrame(tick); };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    observer.observe(node);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [to]);
  return <span ref={ref}>{value.toLocaleString('en-US')}{suffix}</span>;
}

export function Brand({ light = false }: { light?: boolean }) {
  return <span className={`js-brand${light ? ' js-brand--light' : ''}`}><img src="/icons/icon-192.png" alt="" width={38} height={38} /><span><strong>J-SCHOOLS</strong><small>SCHOOL SYSTEM</small></span></span>;
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [location] = useLocation();
  useEffect(() => { setOpen(false); }, [location]);
  useEffect(() => { const on = () => setScrolled(window.scrollY > 12); on(); window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on); }, []);
  return <header className={`js-header${scrolled ? ' is-scrolled' : ''}`}>
    <div className="js-header-in">
      <Link href="/" aria-label="J-SCHOOLS home" data-testid="link-brand-home"><Brand /></Link>
      <nav className={`js-nav${open ? ' is-open' : ''}`} aria-label="Main navigation">
        {NAV.map((item) => <Link key={item.href} href={item.href} className={location === item.href ? 'is-active' : ''}>{item.label}</Link>)}
        <span className="js-nav-actions">
          <InstallButton className="install-chip--header" testId="button-install-top" />
          <Link href="/login" className="js-login" data-testid="link-login">Log in</Link>
          <Link href="/register-school" className="js-btn js-btn--sm" data-testid="link-register-school">Register your school <ArrowRight size={15} /></Link>
        </span>
      </nav>
      <button className="js-burger" type="button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)} data-testid="button-menu-toggle">{open ? <X size={22} /> : <Menu size={22} />}</button>
    </div>
  </header>;
}

export function SiteFooter() {
  const secretTap = useSecretTaps();
  return <footer className="js-footer">
    <div className="js-footer-in">
      <div className="js-footer-brand"><Brand light /><p>School management for Uganda: students, marks, report cards, A-Level, fees and parents.</p><InstallButton className="install-chip--footer" testId="button-install-bottom" /></div>
      <div className="js-footer-col"><h4>Explore</h4>{NAV.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}</div>
      <div className="js-footer-col"><h4>Get started</h4><Link href="/register-school" data-testid="link-footer-register">Register your school</Link><Link href="/login" data-testid="link-footer-login">Log in</Link><Link href="/pricing">See plans</Link></div>
      <div className="js-footer-col"><h4>Talk to us</h4>{WHATSAPP_NUMBERS.map((n) => <a key={n.international} href={whatsappLink(n.international)} target="_blank" rel="noopener noreferrer">WhatsApp {n.label}</a>)}<a href="mailto:jschools.ug@gmail.com" data-testid="link-footer-email">jschools.ug@gmail.com</a><span className="js-footer-address">Wakiso, Uganda</span><a href="https://x.com/j_schools_ug?s=11" target="_blank" rel="noopener noreferrer">X (Twitter)</a><a href="https://www.linkedin.com/j_schools_ug" target="_blank" rel="noopener noreferrer">LinkedIn</a></div>
    </div>
    <div className="js-footer-bottom"><span onClick={secretTap}>© J-SCHOOLS</span><span>Powered by <b>JIIB TECHNOLOGIES</b> · Wakiso, Uganda</span></div>
  </footer>;
}

export function Page({ title, children }: { title: string; children: ReactNode }) {
  useReveal();
  useEffect(() => { document.title = title; window.scrollTo({ top: 0 }); }, [title]);
  return <main className="jsite"><SiteHeader />{children}<SiteFooter /></main>;
}

export function Heading({ eyebrow, title, text, center = true, light = false }: { eyebrow: string; title: ReactNode; text?: string; center?: boolean; light?: boolean }) {
  return <div className={`js-heading${center ? ' is-center' : ''}${light ? ' is-light' : ''}`} data-fly="up"><p className="js-eyebrow">{eyebrow}</p><h2>{title}</h2>{text && <p className="js-lead">{text}</p>}</div>;
}

export function PlanCards({ compact = false }: { compact?: boolean }) {
  const [year, setYear] = useState(false);
  return <div>
    <div className="js-toggle" data-fly="up"><button type="button" className={!year ? 'on' : ''} onClick={() => setYear(false)}>Per term</button><button type="button" className={year ? 'on' : ''} onClick={() => setYear(true)}>Full year <em>Save more</em></button></div>
    <div className="js-plans">
      {PLANS.map((plan, i) => <article key={plan.key} className={`js-plan${plan.popular ? ' is-popular' : ''}`} data-fly="up" style={{ ['--d' as string]: `${i * 110}ms` }}>
        {plan.popular && <span className="js-ribbon">Most popular</span>}
        <h3>{plan.name}</h3><p className="js-plan-blurb">{plan.blurb}</p>
        <p className="js-price"><strong>{ugx(year ? plan.year : plan.term)}</strong><span>{year ? 'for the full year' : 'per term'}</span></p>
        {year && <p className="js-save">You save {ugx(plan.term * 3 - plan.year)} compared with 3 terms</p>}
        <ul><li><Check size={16} /> Up to <b>{plan.learners}</b> learners</li><li><Check size={16} /> <b>{plan.teachers}</b> teachers</li>{(compact ? PLAN_FEATURES.slice(0, 3) : PLAN_FEATURES).map((f) => <li key={f}><Check size={16} /> {f}</li>)}</ul>
        <Link href="/register-school" className={`js-btn${plan.popular ? '' : ' js-btn--ghost'}`}>Start free for 21 days</Link>
      </article>)}
    </div>
    <p className="js-fineprint" data-fly="up">Every new school gets a free 21-day trial. Pay by MTN MoMo, Airtel Money or bank, using the reference we give you.</p>
  </div>;
}

export function FinalCta() {
  return <section className="js-cta"><div className="js-cta-in" data-fly="zoom"><span className="js-cta-mark"><GraduationCap size={28} /></span><h2>Ready to bring your school <em>in sync?</em></h2><p>Register in two minutes. We review your request, then your portal opens with 21 free days.</p><div className="js-cta-actions"><Link href="/register-school" className="js-btn js-btn--gold" data-testid="link-final-register">Register your school <ArrowRight size={17} /></Link><Link href="/login" className="js-btn js-btn--outline" data-testid="link-final-login">Log in</Link></div></div></section>;
}
