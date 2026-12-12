const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const number = new Intl.NumberFormat("en-IN");
const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });
const dateOnly = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });

export const formatMoney = (v: number | null | undefined) => (v == null ? "—" : currency.format(v));
export const formatNumber = (v: number) => number.format(v);
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
/**
 * Format a date or datetime. A bare "YYYY-MM-DD" is a calendar date, so it is read as local
 * midnight: `new Date("2026-12-12")` would be UTC midnight and show as the 11th west of UTC.
 */
export const formatDate = (iso: string | null) => {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return dateOnly.format(m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(iso));
};
export const formatSigned = (v: number) => (v > 0 ? `+${number.format(v)}` : number.format(v));

/** Turn "" into null so optional fields are sent as "no value". */
export const blankToNull = (v: string) => (v.trim() === "" ? null : v.trim());

export const todayIso = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
