import { NO_REPLY_EMAIL } from "../../../constants/email-addresses.js";
import type { EmailMessage } from "../../../shared-api/services/email/index.js";
import { escapeHtml } from "../../../shared-api/utils/html-escape.js";

const ORGANIZATION_NAME = "Rochester Doula Cooperative";

/** Strip characters that could break or inject into the From header. */
function toDisplayName(name: string): string {
  return name
    .replaceAll(/["<>\\]/g, "")
    .replaceAll(/\s+/g, " ")
    .trim();
}

/** Names the doula, so several Outreach emails don't look alike. */
function formatSubject(displayName: string): string {
  return displayName
    ? `${displayName}, a doula with the ${ORGANIZATION_NAME}`
    : `A doula from the ${ORGANIZATION_NAME}`;
}

function formatFrom(displayName: string): string {
  const label = displayName
    ? `${displayName} via Doula Cooperative`
    : "Doula Cooperative";
  return `"${label}" <${NO_REPLY_EMAIL}>`;
}

function toHtmlParagraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map(
      paragraph => `<p>${escapeHtml(paragraph).replaceAll("\n", "<br>")}</p>`,
    )
    .join("\n");
}

/**
 * Build a Member's Outreach email to a requester.
 *
 * From "‹Member› via Doula Cooperative" at the no-reply address, Reply-To the
 * Member, with the Member's name in the subject. The body is the Member's own
 * message, plus their Doula Profile link when published and the message
 * doesn't already include it. The Member's copy is a separate email.
 */
export function buildOutreachEmail({
  memberName,
  memberEmail,
  requesterEmail,
  message,
  profileUrl,
}: {
  memberName: string;
  memberEmail: string;
  requesterEmail: string;
  message: string;
  profileUrl: string | undefined;
}): EmailMessage {
  const displayName = toDisplayName(memberName);
  const body = message.trim();
  const profileLine =
    profileUrl && !body.includes(profileUrl)
      ? `Doula Profile: ${profileUrl}`
      : undefined;
  const footer = `You're receiving this because you asked the ${ORGANIZATION_NAME} to help you find a doula. Reply to this email to reach this doula directly.`;

  const text = [body, profileLine, `--\n${footer}`]
    .filter(Boolean)
    .join("\n\n");

  const profileHtml = profileUrl
    ? `<p>Doula Profile: <a href="${escapeHtml(profileUrl)}">${escapeHtml(profileUrl)}</a></p>`
    : "";
  const html = [
    toHtmlParagraphs(body),
    profileLine ? profileHtml : "",
    `<hr>\n<p style="color:#666;font-size:12px">${escapeHtml(footer)}</p>`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    from: formatFrom(displayName),
    to: requesterEmail,
    "h:Reply-To": memberEmail,
    subject: formatSubject(displayName),
    text,
    html,
  };
}
