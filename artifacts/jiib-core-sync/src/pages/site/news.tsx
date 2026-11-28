import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { X } from 'lucide-react';
import { FinalCta, Heading, Page } from './shell';

type Article = { id: string; tag: string; title: string; excerpt: string; date: string; image?: string; tone: string; body: string[] };

const ARTICLES: Article[] = [
  { id: 'phone-marks', tag: 'Teachers', title: 'Marks on a phone: hours back in every term', excerpt: 'Teachers enter AOI, midterm and end-of-term marks wherever they are.', date: 'November 2026', image: '/site/phone.webp', tone: '#15203e',
    body: ['Most teachers already carry a phone. J-SCHOOLS makes that phone a marks register: open the class, type the marks, and the totals and grades are worked out automatically.', 'Each teacher sees only their own classes and subjects, so there is no scrolling through other people\'s work. If the network drops, the marks are kept on the phone and sent as soon as it is back online.', 'The administrator and head teacher see the same marks as they come in, so nobody has to collect papers or retype results before report cards.'] },
  { id: 'report-cards', tag: 'Report cards', title: 'Report cards in four professional designs', excerpt: 'Pick a design, preview any learner, then print or save a PDF.', date: 'November 2026', image: '/site/classroom.webp', tone: '#22305a',
    body: ['Schools can choose between Classic Navy, Elegant Ledger, Modern Minimal and Bold Contemporary. Each one carries the school name, logo, motto and stamp.', 'Preview any learner before printing, then print or save a PDF for one student, a whole class or the whole school. Midterm slips are included.', 'Because the report cards are built from the same marks the teachers entered, there is nothing to copy across.'] },
  { id: 'fees', tag: 'Bursar', title: 'Fees by mobile money, receipts by default', excerpt: 'Record each payment with its Transaction ID and issue a numbered receipt.', date: 'November 2026', tone: '#0f5f56',
    body: ['Parents pay by MTN MoMo, Airtel Money or bank. The bursar records the payment, adds the Transaction ID if there is one, and a numbered receipt is issued in Uganda shillings.', 'Fee structures are set per class, for Day and Boarding learners. The dashboard shows what is expected, collected and outstanding, and the defaulters list can be printed or sent as an SMS.', 'The head teacher can see the same totals at any time, without asking for a report.'] },
  { id: 'plans', tag: 'Billing', title: 'Plans, and 21 days free: how it works', excerpt: 'Choose Starter, Growth or Premium, pay by term or for a full year.', date: 'November 2026', tone: '#2c3f7c',
    body: ['Every new school gets a free 21-day trial that starts when it is approved. Then you choose a plan by the number of learners: Starter up to 150, Growth up to 500 and Premium up to 1,000.', 'On the Billing page you pick a plan and either one term or a full year, and you get a payment reference made from your school code. Pay by MTN MoMo, Airtel Money or bank using that reference, then submit the transaction ID. We approve it and send your receipt, and the date your subscription runs to is worked out from the term dates.', 'If a payment is late, the school has a 21-day grace period. After that the portal becomes read-only, so records can still be viewed, and nothing is ever deleted.'] },
  { id: 'safe', tag: 'Security', title: 'Every school sees only its own records', excerpt: 'Separate schools, separate roles, and a head teacher view that cannot change anything.', date: 'November 2026', tone: '#15203e',
    body: ['J-SCHOOLS keeps each school\'s data apart from every other school\'s. Inside a school, each role sees only what it needs: teachers their classes, the bursar the fees, the administrator everything.', 'The head teacher has a view-only workspace, so they can look at all the school\'s records without changing a thing.', 'Parents sign in with a phone number registered by the school, and see only their own child.'] },
  { id: 'register', tag: 'Getting started', title: 'Register your school in two minutes', excerpt: 'Tell us your school name, type and size. We review it and open your portal.', date: 'November 2026', image: '/site/girls.webp', tone: '#a06d00',
    body: ['Use Register your school on this website. Enter the school name, whether it is a primary or secondary school, roughly how many students you have, and your own contact details.', 'We review each request. Once approved, you receive a welcome e-mail with a short guide, and your portal opens with 21 free days.', 'From there you set up classes and subjects, add your teachers, and start entering marks.'] },
];

const bg = (a: Article) => ({ backgroundImage: a.image ? `url(${a.image})` : `linear-gradient(135deg, ${a.tone}, #0d1530)` });

function Card({ a, feature = false, onOpen }: { a: Article; feature?: boolean; onOpen: () => void }) {
  return <button type="button" className={feature ? 'js-news-feature' : 'js-news-card'} onClick={onOpen} data-testid={`article-${a.id}`}>
    <span className="js-news-bg" style={bg(a)} /><span className="js-news-shade" />
    <span className="js-news-text"><span className="js-news-tag">{a.tag}</span><h3>{a.title}</h3><p>{a.excerpt}</p><small>J-SCHOOLS team · {a.date} · Read more</small></span>
  </button>;
}

export function NewsPage() {
  const [open, setOpen] = useState<string | null>(null);
  const article = ARTICLES.find((a) => a.id === open) ?? null;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open]);
  const [first, ...rest] = ARTICLES;
  return <Page title="News | J-SCHOOLS">
    <section className="js-pagehead"><div className="js-blob js-blob--b" /><div className="js-pagehead-in"><p className="js-pill" data-fly="up">News</p><h1 data-fly="left">Stories from the <em>J-SCHOOLS</em> desk.</h1><p data-fly="left" style={{ ['--d' as string]: '120ms' }}>How schools use the system, what is new, and how billing and security work.</p></div></section>

    <section className="js-section">
      <div className="js-news-wrap" data-fly="up"><Card a={first} feature onOpen={() => setOpen(first.id)} /></div>
      <div className="js-news-grid">{rest.map((a, i) => <div key={a.id} data-fly="up" style={{ ['--d' as string]: `${(i % 3) * 100}ms` }}><Card a={a} onOpen={() => setOpen(a.id)} /></div>)}</div>
    </section>

    <section className="js-section js-soft">
      <Heading eyebrow="Voices" title={<>What schools say <em>about us.</em></>} />
      <div className="js-voices" data-fly="up"><h3>Your words go here</h3><p>We publish quotes from head teachers, bursars, teachers and parents once they have agreed to share them. Used J-SCHOOLS? Send us a few lines on WhatsApp and we will feature your school.</p><p style={{ marginBottom: 0 }}><Link href="/contact" className="js-link">Contact us</Link></p></div>
    </section>
    <FinalCta />

    {article && <div className="js-article" role="dialog" aria-modal="true" aria-label={article.title} onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(null); }}>
      <div className="js-article-in">
        <div className="js-article-hero"><span className="js-news-bg" style={bg(article)} /><span className="js-news-shade" /><button type="button" className="js-article-close" aria-label="Close" onClick={() => setOpen(null)}><X size={20} /></button><span className="js-news-text"><span className="js-news-tag">{article.tag}</span><h3>{article.title}</h3><small>J-SCHOOLS team · {article.date}</small></span></div>
        <div className="js-article-body">{article.body.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}<div className="js-article-cta"><Link href="/register-school" className="js-btn">Register your school</Link><Link href="/pricing" className="js-btn js-btn--ghost">See plans</Link></div></div>
      </div>
    </div>}
  </Page>;
}
