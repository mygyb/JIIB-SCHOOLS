import { useState } from 'react';
import { Link } from 'wouter';
import { AlertTriangle, Award, BarChart3, Building2, ClipboardList, FileText, GraduationCap, MessageCircle, ShieldCheck, Smartphone, UsersRound, Wallet } from 'lucide-react';
import { FinalCta, Heading, Page } from './shell';

const SHOWCASE = [
  { id: 'marks', tab: 'Marks register', title: 'Enter marks once, totals work themselves out', text: 'Teachers type AOI, midterm and end-of-term marks by class and subject. Totals, grades and progress update as they go, and the assessment columns are set by your school.', src: '/showcase/marks-register.webp', alt: 'J-SCHOOLS marks register showing a class list with AOI, midterm and end of term marks and totals' },
  { id: 'reports', tab: 'Report studio', title: 'Pick a design, preview, print the whole class', text: 'Choose one of four report card designs, preview any learner, then print or save PDFs for one student, a class or the whole school.', src: '/showcase/report-studio.webp', alt: 'J-SCHOOLS report studio with template choices and a live end of term report card preview' },
  { id: 'fees', tab: 'Fees dashboard', title: 'See the money at a glance, in UGX', text: 'The bursar sees what is expected, collected and still owed, split by Day and Boarding and by class, with the latest receipts alongside.', src: '/showcase/bursar-dashboard.webp', alt: 'J-SCHOOLS bursar fees dashboard with expected, collected, outstanding and defaulters in Uganda shillings' },
  { id: 'structures', tab: 'Fee structures', title: 'Fees set per class, for Day and Boarding', text: 'Each class has its own fee items for day scholars and boarders. Copy a term forward, and give any student their own fees when they need them.', src: '/showcase/fee-structures.webp', alt: 'J-SCHOOLS fee structures per class for day and boarding students' },
  { id: 'defaulters', tab: 'Defaulters', title: 'Know who owes, and follow up', text: 'Filter by class, Day or Boarding and amount owed. Include unpaid fees from earlier terms, print or download the list, and send a ready-made reminder to the parent.', src: '/showcase/defaulters.webp', alt: 'J-SCHOOLS defaulters list with filters, earlier term balances and reminder buttons' },
  { id: 'head', tab: 'Head teacher view', title: 'The head teacher sees everything, changes nothing', text: 'A calm, view-only workspace across every department, with the finance summary, totals and defaulter counts a head teacher needs.', src: '/showcase/head-teacher.webp', alt: 'J-SCHOOLS head teacher view-only finance summary' },
];


const FEATURES = [
  { icon: UsersRound, title: 'Students & classes', text: 'Enrol learners, organise them by class and house, and keep every record in one place from Nursery to A-Level.' },
  { icon: ClipboardList, title: 'Marks register', text: 'Enter AOI, midterm and end-of-term marks by class and subject. Totals add up for you, and teachers see only their own classes.' },
  { icon: FileText, title: 'Report cards', text: 'Print end-of-term report cards in four designs, plus midterm slips, with grades, descriptors, rank, comments and a QR code.' },
  { icon: Award, title: 'A-Level', text: 'Subject combinations, per-paper marks, points and results, with A-Level report cards for your Senior 5 and Senior 6 learners.' },
  { icon: BarChart3, title: 'Grading & performance', text: 'Set your own grading scale, follow class and subject performance, and print marksheets for any class.' },
  { icon: Wallet, title: 'Fees & receipts in UGX', text: 'Fee structures per class for Day and Boarding, custom fees for individual students, numbered receipts and optional Transaction IDs.' },
  { icon: AlertTriangle, title: 'Defaulters & reports', text: 'See who owes this term or from earlier terms, filter, print or download, and review collections term by term.' },
  { icon: GraduationCap, title: 'End-of-year promotion', text: 'Promote whole classes in one guided step, choose optional subjects, and undo within a month if something was wrong.' },
  { icon: Building2, title: 'Houses & terms', text: 'Manage houses, academic terms and publish deadlines without spreadsheets.' },
  { icon: MessageCircle, title: 'Parents portal', text: 'Parents sign in with phone verification to see their children’s results and talk with the school.' },
  { icon: ShieldCheck, title: 'Roles & access', text: 'Administrator, teacher, head teacher, bursar and parent each get the screens and permissions they need, and nothing more.' },
  { icon: Smartphone, title: 'Works on every phone', text: 'Use it in the browser or install it as an app on Android. Built to stay quick on ordinary mobile connections.' },
];

const ROLES = [
  { name: 'School administrator', text: 'Runs the school: students, subjects, terms, staff accounts, settings and promotion.' },
  { name: 'Teacher', text: 'Enters marks for their own classes and subjects, and sees only what they need.' },
  { name: 'Head teacher', text: 'A view-only window across every department, including the finance summary.' },
  { name: 'Bursar', text: 'A focused accounts workspace: fee structures, payments, receipts, defaulters and reports.' },
  { name: 'Parent', text: 'Signs in with a verified phone number to follow their child’s results.' },
];


export function FeaturesPage() {
  const [shot, setShot] = useState(SHOWCASE[0].id);
  const active = SHOWCASE.find((item) => item.id === shot) ?? SHOWCASE[0];
  return <Page title="Features | J-SCHOOLS">
    <section className="js-pagehead"><div className="js-blob js-blob--a" /><div className="js-pagehead-in"><p className="js-pill" data-fly="up">Features</p><h1 data-fly="left">Everything a school runs on, <em>in one system.</em></h1><p data-fly="left" style={{ ['--d' as string]: '120ms' }}>From the first enrolment to the last report card, and from fee structures to defaulters.</p></div></section>

    <section className="js-section">
      <Heading eyebrow="What you get" title={<>All the work, <em>in one place.</em></>} />
      <div className="js-features">{FEATURES.map(({ icon: Icon, title, text }, i) => <article key={title} data-fly={i % 3 === 0 ? 'left' : i % 3 === 1 ? 'up' : 'right'} style={{ ['--d' as string]: `${(i % 3) * 90}ms` }}><span><Icon size={22} /></span><h3>{title}</h3><p>{text}</p></article>)}</div>
    </section>

    <section className="js-section js-soft">
      <Heading eyebrow="See it in action" title={<>This is what your team <em>will use.</em></>} text="Real screens from J-SCHOOLS, shown with sample school data." />
      <div className="js-tabs" role="tablist" aria-label="Screens" data-fly="up">{SHOWCASE.map((item) => <button key={item.id} type="button" role="tab" aria-selected={shot === item.id} className={shot === item.id ? 'on' : ''} onClick={() => setShot(item.id)} data-testid={`tab-shot-${item.id}`}>{item.tab}</button>)}</div>
      <div className="js-stage" data-fly="zoom">
        <figure className="sc-laptop"><div className="sc-laptop-bar"><i /><i /><i /></div><img key={active.id} src={active.src} alt={active.alt} loading="lazy" /></figure>
        <div className="js-stage-copy"><h3 data-testid="text-shot-title">{active.title}</h3><p>{active.text}</p><div className="js-phones"><img src="/showcase/phone-fees.webp" width={520} height={1125} alt="J-SCHOOLS student fees on a phone" loading="lazy" /><img src="/showcase/phone-defaulters.webp" width={520} height={1125} alt="J-SCHOOLS defaulters on a phone" loading="lazy" /><span>Made to work on phones too</span></div></div>
      </div>
    </section>

    <section className="js-section">
      <Heading eyebrow="The right view for everyone" title={<>Everyone gets <em>their own workspace.</em></>} text="Each person sees the screens that match their job. A head teacher can look at everything without changing a thing." />
      <ul className="js-roles">{ROLES.map((role, i) => <li key={role.name} data-fly="up" style={{ ['--d' as string]: `${i * 80}ms` }}><span>0{i + 1}</span><h3>{role.name}</h3><p>{role.text}</p></li>)}</ul>
    </section>

    <section className="js-section js-dark">
      <Heading eyebrow="Every stage" light title={<>Built around how schools <em>actually grow.</em></>} />
      <div className="js-stages">{[['Nursery', 'Early years'], ['Primary', 'Growing foundations'], ['O-Level', 'New direction'], ['A-Level', 'Next steps']].map(([n, d], i) => <article key={n} data-fly="up" style={{ ['--d' as string]: `${i * 110}ms` }}><b>0{i + 1}</b><h3>{n}</h3><p>{d}</p></article>)}</div>
      <p className="js-center" data-fly="up"><Link href="/register-school" className="js-btn js-btn--gold">Register your school</Link></p>
    </section>
    <FinalCta />
  </Page>;
}
