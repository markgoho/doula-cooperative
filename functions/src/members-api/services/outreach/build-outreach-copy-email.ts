import { NO_REPLY_EMAIL } from "../../../constants/email-addresses.js";
import type { EmailMessage } from "../../../shared-api/services/email/index.js";
import { escapeHtml } from "../../../shared-api/utils/html-escape.js";

/**
 * Build the Member's copy of an Outreach they sent: what the requester
 * received, quoted under a short note.
 *
 * The cooperative stores no message bodies, so this is the Member's only
 * record of it. It names the requester by first name only and carries no
 * contact details; those stay in the member portal, behind the link.
 */
export function buildOutreachCopyEmail({
  outreachEmail,
  memberEmail,
  requesterFirstName,
  referralUrl,
}: {
  outreachEmail: EmailMessage;
  memberEmail: string;
  requesterFirstName: string;
  referralUrl: string;
}): EmailMessage {
  const requester = requesterFirstName || "the requester";
  const subject = outreachEmail.subject ?? "";
  const note = `This is your copy of the Outreach you sent to ${requester}. Their contact details are in the member portal; replies to this email aren't read.`;

  return {
    from: `Doula Cooperative <${NO_REPLY_EMAIL}>`,
    to: memberEmail,
    subject: `Your copy: Outreach to ${requester}`,
    text: [
      note,
      `View referral: ${referralUrl}`,
      `Subject: ${subject}`,
      outreachEmail.text ?? "",
    ].join("\n\n"),
    html: [
      `<p>${escapeHtml(note)}</p>`,
      `<p><a href="${escapeHtml(referralUrl)}">View referral</a></p>`,
      `<hr>`,
      `<p><strong>Subject:</strong> ${escapeHtml(subject)}</p>`,
      `<blockquote>${outreachEmail.html ?? ""}</blockquote>`,
    ].join("\n"),
  };
}
