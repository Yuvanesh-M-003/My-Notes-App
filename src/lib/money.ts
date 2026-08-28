// ---------------------------------------------------------------------------
// Safe money handling.
//
// Values are stored as integer minor units (e.g. cents/paise) so we never do
// careless floating-point arithmetic on financial-style values. Parsing and
// formatting always go through these helpers.
// ---------------------------------------------------------------------------

/** Parse a user-typed decimal string (e.g. "9999.50") into integer minor units. */
export function parseAmountToMinor(input: string): number | null {
  const trimmed = input.trim().replace(/,/g, "");
  if (trimmed === "") return null;
  // allow an optional leading +/- but the operation is handled separately
  const cleaned = trimmed.replace(/^[+-]/, "");
  if (!/^\d*\.?\d*$/.test(cleaned) || cleaned === "" || cleaned === ".") {
    return null;
  }
  const [whole, frac = ""] = cleaned.split(".");
  const fracPadded = (frac + "00").slice(0, 2);
  const minor = Number(whole || "0") * 100 + Number(fracPadded || "0");
  if (!Number.isFinite(minor)) return null;
  return minor;
}

/** Format integer minor units into a plain decimal string, e.g. 99950 -> "999.50". */
export function formatMinor(minor: number): string {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const wholeStr = whole.toLocaleString("en-US");
  const body = frac === 0 ? `${wholeStr}` : `${wholeStr}.${String(frac).padStart(2, "0")}`;
  return negative ? `-${body}` : body;
}

/** Signed value of a single transaction in minor units. */
export function signedMinor(operation: string, amountMinor: number): number {
  return operation === "-" ? -amountMinor : amountMinor;
}

/** Format a currency + minor units for display, e.g. "₹999.50". */
export function formatCurrency(currency: string, minor: number): string {
  const negative = minor < 0;
  const body = formatMinor(Math.abs(minor));
  return `${negative ? "-" : ""}${currency}${body}`;
}
