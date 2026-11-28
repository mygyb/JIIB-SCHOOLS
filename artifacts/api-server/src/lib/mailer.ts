// Sends an e-mail. Uses Gmail (GMAIL_USER + GMAIL_APP_PASSWORD) when set, otherwise Resend (RESEND_API_KEY + MAIL_FROM).
import nodemailer from "nodemailer";

type Result = { ok: boolean; error?: string };

async function viaGmail(user: string, pass: string, list: string[], subject: string, html: string): Promise<Result> {
  try {
    const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: pass.replace(/\s+/g, "") }, connectionTimeout: 15_000, socketTimeout: 20_000 });
    const name = process.env.MAIL_FROM_NAME || "J-SCHOOLS";
    await transport.sendMail({ from: `"${name}" <${user}>`, to: list.length === 1 ? list[0] : user, bcc: list.length === 1 ? undefined : list, subject, html });
    return { ok: true };
  } catch (error) {
    const code = (error as { responseCode?: number; code?: string })?.responseCode ?? (error as { code?: string })?.code;
    return { ok: false, error: `Gmail could not send the message${code ? ` (${code})` : ""}.` };
  }
}

export async function sendEmail(to: string[], subject: string, html: string): Promise<Result> {
  const list = Array.from(new Set(to.map((address) => address.trim().toLowerCase()).filter((address) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address))));
  if (!list.length) return { ok: false, error: "No e-mail address to send to." };
  const gmailUser = process.env.GMAIL_USER, gmailPass = process.env.GMAIL_APP_PASSWORD;
  if (gmailUser && gmailPass) return viaGmail(gmailUser, gmailPass, list, subject, html);
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) return { ok: false, error: "E-mail is not set up (set GMAIL_USER and GMAIL_APP_PASSWORD)." };
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: list, subject, html }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return { ok: false, error: `The e-mail service refused the message (${response.status}).` };
    return { ok: true };
  } catch {
    return { ok: false, error: "The e-mail service could not be reached." };
  }
}

const esc = (value: string) => value.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
export function emailShell(title: string, bodyHtml: string): string {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#15203e"><div style="background:#15203e;color:#fff;padding:14px 20px;border-radius:12px 12px 0 0;font-weight:700;font-size:18px"><img src="${process.env.PUBLIC_SITE_URL ?? "https://j-schools-ug.vercel.app"}/icons/icon-192.png" width="40" height="40" alt="" style="vertical-align:middle;border-radius:50%;margin-right:12px;border:0"/><span style="vertical-align:middle">J-SCHOOLS</span></div><div style="border:1px solid #e3e6ee;border-top:0;padding:20px;border-radius:0 0 12px 12px"><h2 style="margin:0 0 12px;font-size:18px">${esc(title)}</h2>${bodyHtml}<p style="margin-top:24px;color:#6b7280;font-size:12px">J-SCHOOLS · school management for Uganda</p></div></div>`;
}
export { esc as escapeHtml };
