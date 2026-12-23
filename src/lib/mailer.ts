import nodemailer from "nodemailer";
import { formatBudget } from "./types";

export interface SantaEmailPayload {
  toEmail: string;
  giverName: string;
  receiverName: string;
  receiverGiftPreferences: string;
  roomName: string;
  roomCode: string;
  budget: number;
  currency: string;
  exchangeDate: string;
  notes: string;
}

export interface EmailSendResult {
  sent: boolean;
  error?: string;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user,
      pass,
    },
  });
}

export function isMailerConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

export async function sendSecretSantaEmail(
  payload: SantaEmailPayload
): Promise<EmailSendResult> {
  const transporter = getTransporter();
  if (!transporter) {
    return {
      sent: false,
      error:
        "Gmail SMTP is not configured (set GMAIL_USER and GMAIL_APP_PASSWORD).",
    };
  }

  const fromName = process.env.EMAIL_FROM_NAME || "North Pole Secret Santa";
  const fromAddress = process.env.GMAIL_USER!;
  const budgetText = formatBudget(payload.budget, payload.currency);
  const prefsText = payload.receiverGiftPreferences.trim()
    ? payload.receiverGiftPreferences.trim()
    : "No specific wishlist provided — surprise them with something thoughtful!";

  const safeGiver = escapeHtml(payload.giverName);
  const safeReceiver = escapeHtml(payload.receiverName);
  const safeRoom = escapeHtml(payload.roomName);
  const safePrefs = escapeHtml(prefsText).replaceAll("\n", "<br/>");
  const safeBudget = escapeHtml(budgetText);
  const safeDate = payload.exchangeDate
    ? escapeHtml(payload.exchangeDate)
    : "To be announced by your host";
  const safeNotes = payload.notes ? escapeHtml(payload.notes) : "";

  const html = `
  <!DOCTYPE html>
  <html>
    <body style="margin:0;padding:0;background-color:#0b1f17;font-family:Arial,Helvetica,sans-serif;color:#f8fafc;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b1f17;padding:28px 14px;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:linear-gradient(180deg,#132e23 0%,#0f241b 100%);border:2px solid #d4af37;border-radius:18px;overflow:hidden;">
              <tr>
                <td style="background-color:#b91c1c;padding:24px 24px 18px;text-align:center;border-bottom:3px solid #d4af37;">
                  <div style="font-size:34px;line-height:1;">🎅🎄🎁</div>
                  <h1 style="margin:10px 0 4px;font-size:24px;color:#ffffff;letter-spacing:0.5px;">Ho Ho Ho, ${safeGiver}!</h1>
                  <p style="margin:0;font-size:14px;color:#fde68a;">Official North Pole Dispatch · ${safeRoom}</p>
                </td>
              </tr>
              <tr>
                <td style="padding:26px 24px;">
                  <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#e2e8f0;">
                    The sleigh bells have rung and the elves have sealed the envelopes. Keep this email private — nobody else (not even the room host!) can see your match.
                  </p>
                  <div style="background-color:#091912;border:1px dashed #d4af37;border-radius:14px;padding:20px;text-align:center;margin:18px 0;">
                    <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.5px;color:#fbbf24;margin-bottom:6px;">You Are Secret Santa For</div>
                    <div style="font-size:28px;font-weight:bold;color:#ffffff;">${safeReceiver}</div>
                  </div>
                  <div style="background-color:#17382b;border-radius:12px;padding:16px;margin-bottom:16px;">
                    <div style="font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#86efac;margin-bottom:6px;font-weight:bold;">🎁 Their Gift Preferences &amp; Wishlist</div>
                    <div style="font-size:14px;line-height:1.55;color:#f1f5f9;">${safePrefs}</div>
                  </div>
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#10291f;border-radius:12px;padding:14px;">
                    <tr>
                      <td style="padding:6px 10px;font-size:13px;color:#cbd5e1;"><strong style="color:#fde68a;">💰 Budget Limit:</strong> ${safeBudget}</td>
                    </tr>
                    <tr>
                      <td style="padding:6px 10px;font-size:13px;color:#cbd5e1;"><strong style="color:#fde68a;">📅 Exchange Date:</strong> ${safeDate}</td>
                    </tr>
                    ${
                      safeNotes
                        ? `<tr><td style="padding:6px 10px;font-size:13px;color:#cbd5e1;"><strong style="color:#fde68a;">📝 Host Notes:</strong> ${safeNotes}</td></tr>`
                        : ""
                    }
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:16px 24px 22px;text-align:center;font-size:12px;color:#94a3b8;border-top:1px solid #1e4636;">
                  Shhh! Don't spoil the surprise. Sent via Secret Santa Room <strong>${escapeHtml(
                    payload.roomCode
                  )}</strong>.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>`;

  const text = `Ho Ho Ho, ${payload.giverName}!\n\nYou are Secret Santa for: ${payload.receiverName}\n\nGift Preferences / Wishlist:\n${prefsText}\n\nBudget Limit: ${budgetText}\nExchange Date: ${
    payload.exchangeDate || "TBA"
  }\n${payload.notes ? `Host Notes: ${payload.notes}\n` : ""}\nKeep it a secret! (Room ${
    payload.roomCode
  })`;

  try {
    await transporter.sendMail({
      from: `"${fromName}" <${fromAddress}>`,
      to: payload.toEmail,
      subject: `🎅 Shhh! Your Secret Santa Match for ${payload.roomName}`,
      text,
      html,
    });
    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send email";
    return { sent: false, error: message };
  }
}
