/** Deterministic hue from string — cycles through chromatic cyan-purple range (220–289). */
export function senderHue(email: string): number {
  let hash = 0;
  for (let i = 0; i < email.length; i++) hash = (hash * 31 + email.charCodeAt(i)) | 0;
  return 220 + (Math.abs(hash) % 70);
}
