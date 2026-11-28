import { Link } from 'wouter';
import { ChevronDown, ClipboardCheck, CreditCard, Rocket, UserPlus } from 'lucide-react';
import { FinalCta, Heading, Page, PLANS, PlanCards, ugx } from './shell';

const STEPS = [
  [UserPlus, 'Register', 'Tell us your school name, type and size. We review your request.'],
  [Rocket, 'Try free for 21 days', 'After approval your portal opens at once. The trial counts toward your subscription.'],
  [ClipboardCheck, 'Choose a plan', 'Pick a plan and a term or a full year. You get a payment reference made from your school code.'],
  [CreditCard, 'Pay and submit', 'Pay by MTN MoMo, Airtel Money or bank using the reference, then submit the transaction ID. We approve it and send your receipt.'],
] as const;

export function PricingPage() {
  return <Page title="Pricing | J-SCHOOLS">
    <section className="js-pagehead"><div className="js-blob js-blob--b" /><div className="js-pagehead-in"><p className="js-pill" data-fly="up">Pricing</p><h1 data-fly="left">Simple plans, <em>fair prices.</em></h1><p data-fly="left" style={{ ['--d' as string]: '120ms' }}>Priced in Uganda shillings, by the number of learners. No set-up fee. No surprises.</p></div></section>

    <section className="js-section"><PlanCards /></section>

    <section className="js-section js-soft">
      <Heading eyebrow="Compare" title={<>What each plan <em>includes.</em></>} />
      <div className="js-table-wrap" data-fly="up"><table className="js-table"><thead><tr><th />{PLANS.map((p) => <th key={p.key}>{p.name}</th>)}</tr></thead><tbody>
        <tr><td>Per term</td>{PLANS.map((p) => <td key={p.key}>{ugx(p.term)}</td>)}</tr>
        <tr><td>Full year</td>{PLANS.map((p) => <td key={p.key}>{ugx(p.year)}</td>)}</tr>
        <tr><td>Learners</td>{PLANS.map((p) => <td key={p.key}>Up to {p.learners}</td>)}</tr>
        <tr><td>Teachers</td>{PLANS.map((p) => <td key={p.key}>{p.teachers}</td>)}</tr>
        <tr><td>Marks, report cards and A-Level</td>{PLANS.map((p) => <td key={p.key}>✓</td>)}</tr>
        <tr><td>Fees, receipts and defaulters</td>{PLANS.map((p) => <td key={p.key}>✓</td>)}</tr>
        <tr><td>SMS and parents portal</td>{PLANS.map((p) => <td key={p.key}>✓</td>)}</tr>
      </tbody></table></div>
    </section>

    <section className="js-section">
      <Heading eyebrow="How billing works" title={<>From registration <em>to receipt.</em></>} />
      <ol className="js-steps">{STEPS.map(([Icon, title, text], i) => <li key={title} data-fly="up" style={{ ['--d' as string]: `${i * 110}ms` }}><span><Icon size={22} /></span><b>{i + 1}</b><h3>{title}</h3><p>{text}</p></li>)}</ol>
      <div className="js-pay" data-fly="up"><p>Pay with</p><img src="/pay/mtn.png" alt="MTN MoMo" /><img src="/pay/airtel.png" alt="Airtel Money" /><span>or bank transfer</span></div>
    </section>

    <section className="js-section js-soft">
      <Heading eyebrow="Billing questions" title={<>Good to <em>know.</em></>} />
      <div className="js-faq" data-fly="up">
        <details><summary>Is there a free trial?<ChevronDown size={18} /></summary><p>Yes. Every new school gets 21 free days from the day it is approved. Those days count toward your subscription, so if you pay, access runs to the end of the term with nothing added on top.</p></details>
        <details><summary>What happens if we do not pay on time?<ChevronDown size={18} /></summary><p>You have a 21-day grace period after the term opens. After that the portal becomes read-only: you can still view all your records, but cannot add records or create report cards until you pay. Nothing is ever deleted.</p></details>
        <details><summary>What if we have more learners than our plan allows?<ChevronDown size={18} /></summary><p>Choose a bigger plan. A school over its plan's learner limit cannot register more learners until it upgrades.</p></details>
        <details><summary>How do we pay?<ChevronDown size={18} /></summary><p>Choose your plan on the Billing page. You get a payment reference made from your school code. Pay by MTN MoMo, Airtel Money or bank using that reference, then submit the transaction ID. We confirm it and send you a receipt by e-mail.</p></details>
        <details><summary>Is the price per term or per year?<ChevronDown size={18} /></summary><p>You choose. A full year costs less than three separate terms.</p></details>
      </div>
      <p className="js-center" data-fly="up"><Link href="/register-school" className="js-btn">Start your free 21 days</Link></p>
    </section>
    <FinalCta />
  </Page>;
}
