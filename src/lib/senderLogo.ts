/**
 * Resolve a sender logo URL from their email address.
 *
 * Strategy: extract the domain, skip known platform/freemail hosts (whose
 * favicons represent the platform, not the newsletter brand), and return a
 * Google Favicon API URL for everything else.
 *
 * Returns `null` when no useful logo can be inferred — callers should fall
 * back to a coloured initial.
 */

const PLATFORM_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "aol.com",
  "protonmail.com",
  "substack.com",
  "beehiiv.com",
  "convertkit.com",
  "mailchimp.com",
  "sendgrid.net",
  "mailgun.org",
]);

function extractLogoDomain(email: string): string | null {
  const domain = email.split("@")[1]?.toLowerCase();
  if (!domain) return null;

  // Strip common mail-routing subdomains: mail.x.com → x.com
  const cleaned = domain.replace(/^(mail|email|newsletter|news|send|bulk)\./i, "");

  if (PLATFORM_DOMAINS.has(cleaned)) return null;

  return cleaned;
}

export function getSenderLogoUrl(email: string): string | null {
  const domain = extractLogoDomain(email);
  if (!domain) return null;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}
