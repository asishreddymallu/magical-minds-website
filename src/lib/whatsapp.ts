/**
 * Builds a click-to-chat link. `number` is the full international number (country code first);
 * spaces, dashes and a leading plus are ignored. Throws when no digits are left, so a broken
 * link fails a test or the build instead of shipping.
 */
export function buildWhatsAppUrl(number: string, message: string): string {
  const digits = number.replace(/\D/g, "");
  if (digits === "") {
    throw new Error(`WhatsApp number must contain digits, got "${number}"`);
  }
  const base = `https://wa.me/${digits}`;
  return message === "" ? base : `${base}?text=${encodeURIComponent(message)}`;
}
