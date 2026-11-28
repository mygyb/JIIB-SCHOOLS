// Animated product scenes for the public site: marks on a phone, a mobile-money payment, and the bursar dashboard updating live.
import { useEffect, useState } from 'react';
import { BellRing, Check, CheckCircle2, Landmark, Receipt, Smartphone, TrendingUp } from 'lucide-react';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ROWS = [
  ['Nakato Grace', 18, 27, 44], ['Okello Brian', 15, 24, 39], ['Namubiru Joy', 19, 28, 47], ['Mugisha David', 12, 21, 35], ['Achieng Ruth', 17, 26, 42],
];

/** A teacher's phone: marks get typed in row by row, totals add up, then "Saved". */
export function PhoneMarks() {
  const [step, setStep] = useState(reduced() ? ROWS.length * 3 + 1 : 0);
  useEffect(() => {
    if (reduced()) return;
    const id = window.setInterval(() => setStep((s) => (s >= ROWS.length * 3 + 3 ? 0 : s + 1)), 650);
    return () => window.clearInterval(id);
  }, []);
  const filled = (row: number, col: number) => step > row * 3 + col;
  const saved = step >= ROWS.length * 3 + 1;
  return <div className="sc-phone" aria-label="A teacher entering marks on a phone">
    <div className="sc-phone-notch" />
    <div className="sc-phone-head"><b>Marks · S.3 Mathematics</b><span>Term 3</span></div>
    <div className="sc-cols"><span>Learner</span><span>AOI</span><span>Mid</span><span>End</span><span>Total</span></div>
    {ROWS.map((r, i) => {
      const done = filled(i, 2);
      return <div className="sc-row" key={r[0]}>
        <span className="sc-name">{r[0]}</span>
        {[1, 2, 3].map((c, k) => <span key={c} className={`sc-cell${filled(i, k) ? ' is-in' : ''}${step === i * 3 + k ? ' is-typing' : ''}`}>{filled(i, k) ? r[c] : ''}</span>)}
        <span className={`sc-total${done ? ' is-in' : ''}`}>{done ? Number(r[1]) + Number(r[2]) + Number(r[3]) : ''}</span>
      </div>;
    })}
    <div className={`sc-saved${saved ? ' is-in' : ''}`}><CheckCircle2 size={16} /> All marks saved</div>
  </div>;
}

/** Mobile money to the school: coins travel from a phone to the bursar, and a receipt appears. */
export function MoneyTransfer() {
  return <div className="sc-money" aria-label="A parent paying school fees by mobile money, and the bursar receiving it">
    <div className="sc-node sc-node--from"><span className="sc-node-icon"><Smartphone size={26} /></span><b>Parent</b><small>Pays by mobile money</small><div className="sc-logos"><img src="/pay/mtn.png" alt="MTN MoMo" /><img src="/pay/airtel.png" alt="Airtel Money" /></div></div>
    <div className="sc-track" aria-hidden="true"><i /><i /><i /><i /><span className="sc-spark" /></div>
    <div className="sc-node sc-node--to"><span className="sc-node-icon sc-node-icon--gold"><Landmark size={26} /></span><b>School bursar</b><small>Records the payment</small>
      <div className="sc-receipt"><Receipt size={15} /><div><b>Receipt R-0246</b><small>UGX 180,000 · S.2</small></div><Check size={16} className="sc-tick" /></div>
    </div>
  </div>;
}

const EVENTS = [
  ['Payment received', 'S.2 Namubiru Joy · UGX 180,000'],
  ['Receipt issued', 'R-0246 sent to the parent'],
  ['Defaulters list updated', '3 learners cleared'],
  ['Dashboard updated', 'Collected fees now 71%'],
];

/** The bursar dashboard with live toasts and a collection bar that climbs. */
export function BursarLive() {
  const [n, setN] = useState(0);
  const [pct, setPct] = useState(reduced() ? 71 : 58);
  useEffect(() => {
    if (reduced()) return;
    const id = window.setInterval(() => { setN((v) => v + 1); setPct((p) => (p >= 74 ? 58 : p + 4)); }, 2600);
    return () => window.clearInterval(id);
  }, []);
  const shown = [n, n - 1, n - 2].filter((x) => x >= 0).map((x) => ({ key: x, e: EVENTS[x % EVENTS.length] }));
  return <div className="sc-bursar">
    <div className="sc-laptop"><div className="sc-laptop-bar"><i /><i /><i /></div><img src="/showcase/bursar-dashboard.webp" alt="J-SCHOOLS bursar dashboard" loading="lazy" /></div>
    <div className="sc-meter"><div><TrendingUp size={16} /> Fees collected this term</div><div className="sc-meter-bar"><span style={{ width: `${pct}%` }} /></div><b>{pct}%</b></div>
    <div className="sc-toasts" aria-live="polite">{shown.map(({ key, e }, i) => <div key={key} className="sc-toast" style={{ ['--i' as string]: i }}><span><BellRing size={15} /></span><div><b>{e[0]}</b><small>{e[1]}</small></div></div>)}</div>
  </div>;
}
