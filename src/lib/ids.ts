const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function trackingCode() {
  // Reject bytes past the last full multiple so every character is equally likely.
  let out = '';
  while (out.length < 10) {
    const [b] = crypto.getRandomValues(new Uint8Array(1));
    if (b < 248) out += ALPHABET[b % 31];
  }
  return out;
}

/** Students sign in with a roll number; Firebase Auth needs an email, so one is derived from it. */
export const loginEmail = (id: string) =>
  id.includes('@') ? id.trim() : `${id.trim().toLowerCase()}@student.hkadc.invalid`;
