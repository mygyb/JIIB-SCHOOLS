import { Link } from 'wouter';
import { ChevronDown, Download, MessageCircle } from 'lucide-react';
import { FinalCta, Heading, Page, WHATSAPP_NUMBERS, whatsappLink } from './shell';
import { APK_URL, useApkAvailable } from '@/lib/pwa';

export function ContactPage() {
  const apk = useApkAvailable();
  return <Page title="Contact | J-SCHOOLS">
    <section className="js-pagehead"><div className="js-blob js-blob--a" /><div className="js-pagehead-in"><p className="js-pill" data-fly="up">Contact</p><h1 data-fly="left">Talk to us. <em>We reply fast.</em></h1><p data-fly="left" style={{ ['--d' as string]: '120ms' }}>Questions about plans, setting up your school, or how J-SCHOOLS works? Message us on WhatsApp.</p></div></section>

    <section className="js-section">
      <div className="js-contact">
        {WHATSAPP_NUMBERS.map((n, i) => <a key={n.international} className="js-contact-card" href={whatsappLink(n.international)} target="_blank" rel="noopener noreferrer" data-fly={i ? 'right' : 'left'} data-testid={`link-whatsapp-${n.international}`}><span><MessageCircle size={24} /></span><b>WhatsApp</b><strong>{n.label}</strong><small>Tap to start a chat</small></a>)}
        {apk && <a className="js-contact-card" href={APK_URL} download="J-SCHOOLS.apk" data-fly="up"><span><Download size={24} /></span><b>Android app</b><strong>Download the app</strong><small>Installs like any other app</small></a>}
      </div>
    </section>

    <section className="js-section js-soft">
      <Heading eyebrow="Getting started" title={<>Open your school in <em>three steps.</em></>} />
      <ol className="js-steps js-steps--three">
        <li data-fly="up"><b>1</b><h3>Register your school</h3><p>Fill in the short form with your school name, type, size and your details.</p></li>
        <li data-fly="up" style={{ ['--d' as string]: '110ms' }}><b>2</b><h3>We approve it</h3><p>We review your request, then send you a welcome e-mail with a guide.</p></li>
        <li data-fly="up" style={{ ['--d' as string]: '220ms' }}><b>3</b><h3>Log in and begin</h3><p>Set up classes and subjects, add your teachers, and start entering marks.</p></li>
      </ol>
      <p className="js-center" data-fly="up"><Link href="/register-school" className="js-btn">Register your school</Link></p>
    </section>

    <section className="js-section">
      <Heading eyebrow="Questions" title={<>A few useful <em>answers.</em></>} />
      <div className="js-faq" data-fly="up">
        <details><summary>What is J-SCHOOLS?<ChevronDown size={18} /></summary><p>J-SCHOOLS is a school management system built for schools in Uganda. It covers student records, marks, report cards, A-Level, fees and receipts in Uganda shillings, defaulters, end-of-year promotion and a parents portal.</p></details>
        <details><summary>Can it print report cards?<ChevronDown size={18} /></summary><p>Yes. Choose from four report card designs, preview any learner, then print or save a PDF for one student, a class or the whole school. Midterm slips are included.</p></details>
        <details><summary>Does it handle school fees?<ChevronDown size={18} /></summary><p>Yes. The bursar sets fee structures per class for Day and Boarding students, records payments with numbered receipts and an optional Transaction ID, and follows up defaulters.</p></details>
        <details><summary>Does it support A-Level?<ChevronDown size={18} /></summary><p>Yes. A-Level has subject combinations, per-paper marks, points and results, and report cards.</p></details>
        <details><summary>How do teachers and the bursar get accounts?<ChevronDown size={18} /></summary><p>The school administrator creates them inside the portal and chooses each person's role. Staff do not sign up on this website.</p></details>
        <details><summary>Can parents sign up here?<ChevronDown size={18} /></summary><p>No. Parents sign in to the parent portal with a phone number registered by the school.</p></details>
        <details><summary>Does it work on a phone?<ChevronDown size={18} /></summary><p>Yes. J-SCHOOLS works in any modern phone browser and can be installed as an app on Android.</p></details>
      </div>
    </section>
    <FinalCta />
  </Page>;
}
