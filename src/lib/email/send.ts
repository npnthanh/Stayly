import "server-only";
import { env } from "@/env";
import { reportError, reportProblem } from "@/lib/observability/report";

export type Email = { to: string; subject: string; text: string; html: string };

/**
 * Sends one transactional email through Resend's HTTP API. Without RESEND_API_KEY the
 * email is printed to the server log instead (local development only); in production
 * that is reported as a failure so a missing key does not go unnoticed.
 */
export async function sendEmail(email: Email): Promise<boolean> {
  if (!env.RESEND_API_KEY) {
    if (process.env.NODE_ENV === "production") {
      reportProblem("email", "RESEND_API_KEY is not set; email not sent");
      return false;
    }
    console.log(`[email] (dev, not sent) to=${email.to} subject=${email.subject}\n${email.text}`);
    return true;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [email.to], subject: email.subject, text: email.text, html: email.html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      reportProblem("email", `Resend refused: ${res.status} ${(await res.text()).slice(0, 300)}`);
      return false;
    }
    return true;
  } catch (err) {
    reportError("email", err);
    return false;
  }
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A short plain email with one button, readable in any mail app. */
export function simpleEmail(opts: { to: string; subject: string; lines: string[]; button?: { label: string; url: string }; footer?: string }): Email {
  const text = [...opts.lines, ...(opts.button ? ["", `${opts.button.label}: ${opts.button.url}`] : []), ...(opts.footer ? ["", opts.footer] : [])].join("\n");
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,sans-serif;color:#18181b">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:24px">
<p style="margin:0 0 16px;font-weight:bold;color:#047857">Stayly</p>
${opts.lines.map((l) => `<p style="margin:0 0 12px;line-height:1.5">${escapeHtml(l)}</p>`).join("")}
${opts.button ? `<p style="margin:20px 0"><a href="${escapeHtml(opts.button.url)}" style="display:inline-block;background:#047857;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">${escapeHtml(opts.button.label)}</a></p><p style="margin:0 0 12px;font-size:12px;color:#71717a;word-break:break-all">${escapeHtml(opts.button.url)}</p>` : ""}
${opts.footer ? `<p style="margin:16px 0 0;font-size:12px;color:#71717a">${escapeHtml(opts.footer)}</p>` : ""}
</div></body></html>`;
  return { to: opts.to, subject: opts.subject, text, html };
}
