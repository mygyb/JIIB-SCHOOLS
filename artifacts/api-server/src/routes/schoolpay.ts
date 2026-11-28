// SchoolPay integration: payments a parent makes through SchoolPay appear on the bursar's finance records by themselves.
//  - SchoolPay calls the school's webhook address (POST /public/schoolpay/:token) for every payment; we verify its signature.
//  - The bursar can also pull a date range with the SchoolPay Sync API (catches anything the webhook missed).
//  - A payment is matched to a student through the SchoolPay payment code; the codes come from the Excel export of SchoolPay.
//  - Every SchoolPay receipt number is stored once, so a payment can never be counted twice.
// The API password is encrypted on the server and is never sent back to any browser.
import crypto from "node:crypto";
import type { IRouter, Response } from "express";
import { z } from "zod";
import { asRows, supabaseAdminRequest } from "../lib/supabase.js";
import { pushToRole } from "./push.js";

type Row = Record<string, unknown>;
const enc = encodeURIComponent;
const SCHOOLPAY_BASE = "https://schoolpay.co.ug/paymentapi";
const admin = (path: string, init: RequestInit = {}) => supabaseAdminRequest(path, init);

// ---- password encryption ------------------------------------------------------------------------
function key(): Buffer {
  const secret = process.env.SCHOOLPAY_ENCRYPTION_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!secret) throw new Error("The SchoolPay encryption key is not configured.");
  return crypto.createHash("sha256").update(`schoolpay:${secret}`).digest();
}
function seal(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(".");
}
function unseal(token: string): string {
  const [, iv, tag, data] = token.split(".");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}

// ---- helpers -------------------------------------------------------------------------------------
const text = (v: unknown) => String(v ?? "").trim();
const todayKampala = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala" }).format(new Date());
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v));
const words = (v: unknown) => text(v).toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
const nameKey = (v: unknown) => words(v).sort().join(" ");
const classKey = (v: unknown) => text(v).toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^(primary|class)/, "p").replace(/^(senior|form)/, "s");
const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");
const md5 = (v: string) => crypto.createHash("md5").update(v).digest("hex").toUpperCase();

type Incoming = { receipt: string; code: string; name: string; amount: number; paidAt: string | null; channel: string; kind: "SCHOOL_FEES" | "OTHER_FEES"; status: string; raw: Row };
function toIncoming(p: Row, kind: Incoming["kind"]): Incoming | null {
  const receipt = text(p.schoolpayReceiptNumber);
  const amount = Math.round(Number(String(p.amount ?? "").replace(/,/g, "")));
  if (!receipt || !Number.isFinite(amount) || amount <= 0) return null;
  const when = text(p.paymentDateAndTime);
  const parsed = when ? new Date(/Z|[+-]\d{2}:?\d{2}$/.test(when) ? when.replace(" ", "T") : `${when.replace(" ", "T")}+03:00`) : null;
  return {
    receipt, code: text(p.studentPaymentCode), name: text(p.studentName), amount, kind,
    paidAt: parsed && Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null,
    channel: text(p.sourcePaymentChannel), status: text(p.transactionCompletionStatus) || "Completed", raw: p,
  };
}
const paidOn = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala" }).format(new Date(iso)) : todayKampala());

type Settings = { school_id: string; school_code: string; password_enc: string; webhook_token: string; enabled: boolean };
async function settingsOf(schoolId: string): Promise<Settings | null> {
  return (asRows(await admin(`/rest/v1/jsa_schoolpay_settings?school_id=eq.${enc(schoolId)}&select=*&limit=1`).catch(() => []))[0] as Settings | undefined) ?? null;
}

// ---- students of the current term and the code book --------------------------------------------------
type Student = { id: string; name: string; className: string };
type Context = { termKey: string; students: Student[]; codes: Map<string, Row> };
async function loadContext(schoolId: string): Promise<Context> {
  const cfg = asRows(await admin(`/rest/v1/school_data?school_id=eq.${enc(schoolId)}&select=data&limit=1`))[0]?.data as Row | undefined;
  const termKey = text(cfg?.activeTerm);
  const byId = new Map<string, Student>();
  if (termKey) {
    for (const r of asRows(await admin(`/rest/v1/students?school_id=eq.${enc(schoolId)}&term_key=eq.${enc(termKey)}&select=id,name,class&limit=20000`))) byId.set(String(r.id), { id: String(r.id), name: text(r.name), className: text(r.class) });
    const terms = cfg?.terms && typeof cfg.terms === "object" ? (cfg.terms as Record<string, Row>) : {};
    const legacy = terms[termKey]?.students;
    if (Array.isArray(legacy)) for (const s of legacy as Row[]) { const id = text(s?.id); if (id && !byId.has(id)) byId.set(id, { id, name: text(s.name), className: text(s.class ?? s.className) }); }
  }
  const codes = new Map<string, Row>();
  for (let offset = 0; ; offset += 1000) {
    const rows = asRows(await admin(`/rest/v1/jsa_schoolpay_codes?school_id=eq.${enc(schoolId)}&select=*&order=payment_code.asc&limit=1000&offset=${offset}`));
    rows.forEach((r) => codes.set(text(r.payment_code), r));
    if (rows.length < 1000) break;
  }
  return { termKey, students: Array.from(byId.values()), codes };
}

/** Finds the student for a name (and class) among the term's students. Returns null when there is no single clear match. */
function findStudent(students: Student[], name: string, className: string): Student | null {
  const key = nameKey(name);
  if (!key) return null;
  const pick = (list: Student[]) => {
    if (list.length === 1) return list[0];
    const sameClass = className ? list.filter((s) => classKey(s.className) === classKey(className)) : [];
    return sameClass.length === 1 ? sameClass[0] : null;
  };
  const exact = pick(students.filter((s) => nameKey(s.name) === key));
  if (exact) return exact;
  const mine = words(name);
  if (mine.length < 2) return null;
  return pick(students.filter((s) => { const theirs = words(s.name); const [short, long] = mine.length <= theirs.length ? [mine, theirs] : [theirs, mine]; return short.length >= 2 && short.every((w) => long.includes(w)); }));
}

// ---- recording ----------------------------------------------------------------------------------
type Ledger = { id?: string; school_id: string; receipt_no: string; payment_code: string; student_name: string; amount: number; paid_at: string | null; channel: string; source: string; status: string; fee_payment_id?: string | null; raw?: Row };

/** Turns matched, unrecorded SchoolPay payments into receipts in the finance records. Returns what was recorded. */
async function settle(schoolId: string, rows: Ledger[], ctx: Context): Promise<Array<{ amount: number; name: string; className: string }>> {
  const recorded: Array<{ amount: number; name: string; className: string }> = [];
  const todo: Array<{ ledger: Ledger; student: Student }> = [];
  for (const ledger of rows) {
    const code = ctx.codes.get(ledger.payment_code);
    if (!code) continue;
    const student = ctx.students.find((s) => s.id === text(code.student_id)) ?? findStudent(ctx.students, text(code.student_name), text(code.class_name));
    if (student) todo.push({ ledger, student });
  }
  if (!todo.length || !ctx.termKey) return recorded;
  // A receipt the bursar already typed in by hand (same transaction number) is linked instead of added again.
  const already = new Map<string, string>();
  for (let i = 0; i < todo.length; i += 80) {
    const ids = todo.slice(i, i + 80).map((t) => enc(`"${t.ledger.receipt_no}"`)).join(",");
    for (const r of asRows(await admin(`/rest/v1/jsa_fee_payments?school_id=eq.${enc(schoolId)}&status=eq.valid&tid=in.(${ids})&select=id,tid`))) already.set(text(r.tid), text(r.id));
  }
  const fresh = todo.filter((t) => !already.has(t.ledger.receipt_no));
  const made = new Map<string, string>();
  if (fresh.length) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const last = asRows(await admin(`/rest/v1/jsa_fee_payments?school_id=eq.${enc(schoolId)}&select=seq&order=seq.desc&limit=1`))[0];
      let seq = Number(last?.seq ?? 0);
      const body = fresh.map((t) => {
        seq += 1;
        return {
          school_id: schoolId, seq, receipt_no: `RC${String(seq).padStart(6, "0")}`, term_key: ctx.termKey, student_id: t.student.id, student_name: t.student.name, class_name: t.student.className,
          amount: t.ledger.amount, method: /mtn|airtel|momo|mobile|wallet/i.test(t.ledger.channel) ? "mobile_money" : "bank", tid: t.ledger.receipt_no,
          paid_on: paidOn(t.ledger.paid_at), paid_by: "SchoolPay", note: `SchoolPay${t.ledger.channel ? ` · ${t.ledger.channel}` : ""}`, recorded_by: "SchoolPay",
        };
      });
      try {
        const created = asRows(await admin(`/rest/v1/jsa_fee_payments`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(body) }));
        created.forEach((r) => made.set(text(r.tid), text(r.id)));
        break;
      } catch (error) {
        if (!/duplicate key|unique/i.test(error instanceof Error ? error.message : "") || attempt === 5) throw error;
      }
    }
  }
  const updates = todo.map((t) => ({ ...t.ledger, status: "recorded", fee_payment_id: already.get(t.ledger.receipt_no) ?? made.get(t.ledger.receipt_no) ?? null }));
  await admin(`/rest/v1/jsa_schoolpay_payments?on_conflict=school_id,receipt_no`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(updates) });
  for (const t of todo) if (made.has(t.ledger.receipt_no)) recorded.push({ amount: t.ledger.amount, name: t.student.name, className: t.student.className });
  return recorded;
}

/** Stores new SchoolPay payments (each receipt number only once) and records the ones that match a student. */
async function ingest(schoolId: string, items: Incoming[], source: "webhook" | "sync") {
  const seen = new Set<string>();
  const list = items.filter((i) => !seen.has(i.receipt) && seen.add(i.receipt));
  const completed = list.filter((i) => /^complete/i.test(i.status));
  const claimRows: Ledger[] = completed.map((i) => ({
    school_id: schoolId, receipt_no: i.receipt, payment_code: i.code, student_name: i.name, amount: i.amount, paid_at: i.paidAt, channel: i.channel, source,
    status: i.kind === "OTHER_FEES" ? "ignored" : "unmatched", raw: i.raw,
  }));
  const claimed: Ledger[] = [];
  for (let i = 0; i < claimRows.length; i += 200) {
    // "ignore-duplicates" returns only the rows that were really new: a payment we already hold is skipped.
    claimed.push(...(asRows(await admin(`/rest/v1/jsa_schoolpay_payments?on_conflict=school_id,receipt_no`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify(claimRows.slice(i, i + 200)) })) as unknown as Ledger[]));
  }
  const toSettle = claimed.filter((c) => c.status === "unmatched");
  const recorded = toSettle.length ? await settle(schoolId, toSettle, await loadContext(schoolId)) : [];
  return { received: list.length, isNew: claimed.length, recorded, unmatched: toSettle.length - recorded.length };
}

async function notifyBursar(schoolId: string, recorded: Array<{ amount: number; name: string; className: string }>) {
  if (!recorded.length) return;
  const money = (n: number) => `UGX ${n.toLocaleString("en-US")}`;
  if (recorded.length === 1) {
    const r = recorded[0];
    await pushToRole(schoolId, "bursar", { title: "SchoolPay payment received", body: `${money(r.amount)} for ${r.name}${r.className ? ` (${r.className})` : ""}`, url: "/finance" });
  } else {
    await pushToRole(schoolId, "bursar", { title: `${recorded.length} SchoolPay payments received`, body: `${money(recorded.reduce((t, r) => t + r.amount, 0))} in total`, url: "/finance" });
  }
}

// ---- SchoolPay Sync API -----------------------------------------------------------------------------
async function fetchRange(code: string, password: string, from: string, to: string): Promise<Incoming[]> {
  const url = `${SCHOOLPAY_BASE}/AndroidRS/SchoolRangeTransactions/${enc(code)}/${from}/${to}/${md5(code + from + password)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  const data = (await response.json().catch(() => null)) as Row | null;
  if (!response.ok || !data) throw new Error("SchoolPay did not answer. Try again in a moment.");
  const items = Array.isArray(data.transactions) ? (data.transactions as Row[]) : [];
  const supp = Array.isArray(data.supplementaryFeePayments) ? (data.supplementaryFeePayments as Row[]) : [];
  const out = [...items.map((p) => toIncoming(p, "SCHOOL_FEES")), ...supp.map((p) => toIncoming(p, "OTHER_FEES"))].filter((x): x is Incoming => !!x);
  if (!out.length && Number(data.returnCode) !== 0) throw new Error(text(data.returnMessage) || "SchoolPay refused the request. Check the school code and password.");
  return out;
}
const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 86_400_000).toISOString().slice(0, 10);

async function runSync(schoolId: string, from: string, to: string) {
  const s = await settingsOf(schoolId);
  if (!s) throw new Error("SchoolPay is not connected for this school yet.");
  const password = unseal(s.password_enc);
  const totals = { received: 0, isNew: 0, recorded: [] as Array<{ amount: number; name: string; className: string }>, unmatched: 0 };
  try {
    for (let start = from; start <= to; start = addDays(start, 31)) {
      const end = addDays(start, 30) < to ? addDays(start, 30) : to;
      const result = await ingest(schoolId, await fetchRange(s.school_code, password, start, end), "sync");
      totals.received += result.received; totals.isNew += result.isNew; totals.unmatched += result.unmatched; totals.recorded.push(...result.recorded);
    }
    await admin(`/rest/v1/jsa_schoolpay_settings?school_id=eq.${enc(schoolId)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ last_sync_at: new Date().toISOString(), last_error: null }) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync failed.";
    await admin(`/rest/v1/jsa_schoolpay_settings?school_id=eq.${enc(schoolId)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ last_error: message.slice(0, 300) }) }).catch(() => undefined);
    throw error;
  }
  await notifyBursar(schoolId, totals.recorded);
  return { received: totals.received, new: totals.isNew, recorded: totals.recorded.length, unmatched: totals.unmatched };
}

/** After new codes arrive (or one is assigned by hand), records the payments that were waiting for them. */
async function settleWaiting(schoolId: string): Promise<number> {
  const waiting = asRows(await admin(`/rest/v1/jsa_schoolpay_payments?school_id=eq.${enc(schoolId)}&status=eq.unmatched&select=*&limit=500`)) as unknown as Ledger[];
  if (!waiting.length) return 0;
  const recorded = await settle(schoolId, waiting, await loadContext(schoolId));
  await notifyBursar(schoolId, recorded);
  return recorded.length;
}

// ---- routes ----------------------------------------------------------------------------------------
export function registerSchoolpayRoutes(router: IRouter, deps: { sendError: (res: Response, error: unknown) => void }) {
  // SchoolPay calls this for every payment. The secret token in the address says which school it is; the signature proves it came from SchoolPay.
  router.post("/public/schoolpay/:token", async (req, res) => {
    try {
      const token = text(req.params.token);
      const s = /^[a-f0-9]{48}$/.test(token) ? asRows(await admin(`/rest/v1/jsa_schoolpay_settings?webhook_token=eq.${token}&select=*&limit=1`))[0] as Settings | undefined : undefined;
      if (!s) { res.status(404).json({ error: "Unknown address." }); return; }
      const body = (req.body ?? {}) as Row;
      const payment = (body.payment && typeof body.payment === "object" ? body.payment : {}) as Row;
      const expected = sha256(unseal(s.password_enc) + text(payment.schoolpayReceiptNumber));
      const given = text(body.signature).toLowerCase();
      if (!given || given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) { res.status(401).json({ error: "Bad signature." }); return; }
      if (!s.enabled) { res.json({ ok: true, ignored: true }); return; }
      const item = toIncoming(payment, text(body.type) === "OTHER_FEES" ? "OTHER_FEES" : "SCHOOL_FEES");
      if (!item) { res.status(400).json({ error: "Nothing to record." }); return; }
      const result = await ingest(s.school_id, [item], "webhook");
      await admin(`/rest/v1/jsa_schoolpay_settings?school_id=eq.${enc(s.school_id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ last_webhook_at: new Date().toISOString(), last_error: null }) }).catch(() => undefined);
      await notifyBursar(s.school_id, result.recorded);
      res.json({ ok: true });
    } catch (error) { deps.sendError(res, error); }
  });

  // School routes live under /finance, so the finance gate already lets in only the Bursar and the Head teacher.
  const base = "/schools/:schoolId/finance/schoolpay";
  const bursarOnly = (res: Response) => {
    if (res.locals.jiibRole !== "bursar") { res.status(403).json({ error: "Only the Bursar can change SchoolPay settings." }); return false; }
    return true;
  };
  const siteUrl = () => (process.env.API_PUBLIC_URL || process.env.PUBLIC_SITE_URL || "https://j-schools-ug.vercel.app").replace(/\/+$/, "");

  router.get(base, async (req, res) => {
    try {
      const schoolId = String(req.params.schoolId);
      const s = await settingsOf(schoolId);
      const [codes, payments] = await Promise.all([
        asRows(await admin(`/rest/v1/jsa_schoolpay_codes?school_id=eq.${enc(schoolId)}&select=payment_code,student_id,student_name,class_name&limit=20000`).catch(() => [])),
        asRows(await admin(`/rest/v1/jsa_schoolpay_payments?school_id=eq.${enc(schoolId)}&select=id,receipt_no,payment_code,student_name,amount,paid_at,channel,source,status&order=created_at.desc&limit=60`).catch(() => [])),
      ]);
      const unmatchedCount = asRows(await admin(`/rest/v1/jsa_schoolpay_payments?school_id=eq.${enc(schoolId)}&status=eq.unmatched&select=id&limit=1000`).catch(() => [])).length;
      res.json({
        connected: !!s, enabled: s?.enabled ?? false, schoolCode: s?.school_code ?? "",
        webhookUrl: s && res.locals.jiibRole === "bursar" ? `${siteUrl()}/api/public/schoolpay/${s.webhook_token}` : null,
        lastWebhookAt: (s as Row | null)?.last_webhook_at ?? null, lastSyncAt: (s as Row | null)?.last_sync_at ?? null, lastError: (s as Row | null)?.last_error ?? null,
        codes: { total: codes.length, matched: codes.filter((c) => c.student_id).length },
        waitingPayments: unmatchedCount,
        codesToFix: codes.filter((c) => !c.student_id).slice(0, 300).map((c) => ({ code: text(c.payment_code), name: text(c.student_name), className: text(c.class_name) })),
        payments: payments.map((p) => ({ id: text(p.id), receiptNo: text(p.receipt_no), code: text(p.payment_code), name: text(p.student_name), amount: Number(p.amount), paidAt: p.paid_at, channel: text(p.channel), source: text(p.source), status: text(p.status) })),
      });
    } catch (error) { deps.sendError(res, error); }
  });

  router.put(base, async (req, res) => {
    try {
      if (!bursarOnly(res)) return;
      const schoolId = String(req.params.schoolId);
      const body = z.object({ schoolCode: z.string().trim().min(2).max(30), password: z.string().min(1).max(200).optional(), enabled: z.boolean().optional() }).strict().parse(req.body);
      const existing = await settingsOf(schoolId);
      if (!existing && !body.password) { res.status(400).json({ error: "Enter the SchoolPay API password." }); return; }
      const row = {
        school_id: schoolId, school_code: body.schoolCode, enabled: body.enabled ?? existing?.enabled ?? true, updated_at: new Date().toISOString(),
        password_enc: body.password ? seal(body.password) : existing!.password_enc,
        webhook_token: existing?.webhook_token ?? crypto.randomBytes(24).toString("hex"),
      };
      await admin(`/rest/v1/jsa_schoolpay_settings?on_conflict=school_id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(row) });
      // Check the details against SchoolPay right away so a typo is caught now, not on the first payment.
      let check: { ok: boolean; message: string } = { ok: true, message: "Connected to SchoolPay." };
      try { await fetchRange(body.schoolCode, body.password ?? unseal(row.password_enc), todayKampala(), todayKampala()); }
      catch (error) { check = { ok: false, message: error instanceof Error ? error.message : "Could not check with SchoolPay." }; }
      res.json({ ok: true, check });
    } catch (error) { deps.sendError(res, error); }
  });

  router.delete(base, async (req, res) => {
    try {
      if (!bursarOnly(res)) return;
      await admin(`/rest/v1/jsa_schoolpay_settings?school_id=eq.${enc(String(req.params.schoolId))}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      res.json({ ok: true });
    } catch (error) { deps.sendError(res, error); }
  });

  // The Excel export from SchoolPay arrives here as rows: payment code, student name, class.
  router.post(`${base}/codes`, async (req, res) => {
    try {
      if (!bursarOnly(res)) return;
      const schoolId = String(req.params.schoolId);
      const { rows } = z.object({ rows: z.array(z.object({ code: z.string().trim().min(1).max(40), name: z.string().trim().max(120).default(""), className: z.string().trim().max(60).default(""), regNo: z.string().trim().max(40).default("") })).min(1).max(20000) }).strict().parse(req.body);
      const ctx = await loadContext(schoolId);
      if (!ctx.students.length) { res.status(400).json({ error: "This term has no students yet. Add students first, then import the SchoolPay list." }); return; }
      const unique = new Map(rows.map((r) => [r.code, r]));
      const out = Array.from(unique.values()).map((r) => {
        const student = findStudent(ctx.students, r.name, r.className);
        return { school_id: schoolId, payment_code: r.code, student_id: student?.id ?? null, student_name: student?.name ?? r.name, class_name: student?.className ?? r.className, reg_no: r.regNo || null, updated_at: new Date().toISOString() };
      });
      for (let i = 0; i < out.length; i += 500) await admin(`/rest/v1/jsa_schoolpay_codes?on_conflict=school_id,payment_code`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(out.slice(i, i + 500)) });
      const recorded = await settleWaiting(schoolId);
      const matched = out.filter((o) => o.student_id).length;
      res.json({ total: out.length, matched, needAttention: out.length - matched, recordedFromWaiting: recorded });
    } catch (error) { deps.sendError(res, error); }
  });

  router.post(`${base}/codes/assign`, async (req, res) => {
    try {
      if (!bursarOnly(res)) return;
      const schoolId = String(req.params.schoolId);
      const body = z.object({ code: z.string().trim().min(1).max(40), studentId: z.string().trim().min(1) }).strict().parse(req.body);
      const ctx = await loadContext(schoolId);
      const student = ctx.students.find((s) => s.id === body.studentId);
      if (!student) { res.status(404).json({ error: "Student not found in this term." }); return; }
      await admin(`/rest/v1/jsa_schoolpay_codes?on_conflict=school_id,payment_code`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ school_id: schoolId, payment_code: body.code, student_id: student.id, student_name: student.name, class_name: student.className, updated_at: new Date().toISOString() }) });
      res.json({ ok: true, recordedFromWaiting: await settleWaiting(schoolId) });
    } catch (error) { deps.sendError(res, error); }
  });

  router.post(`${base}/sync`, async (req, res) => {
    try {
      if (!bursarOnly(res)) return;
      const body = z.object({ from: z.string().optional(), to: z.string().optional() }).strict().parse(req.body ?? {});
      const to = body.to && isDate(body.to) ? body.to : todayKampala();
      const from = body.from && isDate(body.from) ? body.from : addDays(to, -7);
      if (from > to) { res.status(400).json({ error: "The start date must be before the end date." }); return; }
      if (Date.parse(to) - Date.parse(from) > 93 * 86_400_000) { res.status(400).json({ error: "Pull at most 3 months at a time." }); return; }
      res.json(await runSync(String(req.params.schoolId), from, to));
    } catch (error) { deps.sendError(res, error); }
  });

  router.post(`${base}/payments/:id/ignore`, async (req, res) => {
    try {
      if (!bursarOnly(res)) return;
      await admin(`/rest/v1/jsa_schoolpay_payments?id=eq.${enc(String(req.params.id))}&school_id=eq.${enc(String(req.params.schoolId))}&status=eq.unmatched`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status: "ignored" }) });
      res.json({ ok: true });
    } catch (error) { deps.sendError(res, error); }
  });
}
