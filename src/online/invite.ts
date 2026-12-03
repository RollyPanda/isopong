/** A code or an invite from this deployment. Never follows arbitrary pasted URLs. */
export function parseInvite(raw: string, origin: string): string | null {
  const value = raw.trim();
  const valid = (code: string) =>
    /^[A-HJ-NP-Z2-9]{6}$/.test(code) ? code : null;
  const code = valid(value.toUpperCase());
  if (code) return code;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || url.username || url.password) return null;
    const match = /^\/party\/([A-HJ-NP-Z2-9]{6})\/?$/i.exec(url.pathname);
    return match ? valid(match[1].toUpperCase()) : null;
  } catch {
    return null;
  }
}
