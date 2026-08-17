/** توقيت العرض في التطبيق: السعودية (بدون توقيت صيفي) */
export const APP_TIMEZONE = "Asia/Riyadh";
const RIYADH_OFFSET_HOURS = 3;

const NAIVE_RE = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/;

function hasExplicitOffset(value) {
  const s = String(value).replace(/\.\d+/, "");
  return /[zZ]$/.test(s) || /[+-]\d{2}:?\d{2}$/.test(s);
}

/** Laravel أحياناً يرسل ميكروثانية بـ 6 خانات فـ Date يفشل */
function normalizeIsoFraction(value) {
  return String(value).replace(/(\.\d{3})\d+(?=[zZ]|[+-])/, "$1");
}

/**
 * created_at من Laravel غالباً `Y-m-d H:i:s` بتوقيت الرياض بدون Z.
 * لو فيه Z/offset نعتبره UTC ونحوّله للرياض عند العرض.
 */
export function parseAppDateTime(raw) {
  if (raw == null || raw === "") return null;
  const s = String(raw).trim();
  if (!s) return null;

  if (hasExplicitOffset(s)) {
    const d = new Date(normalizeIsoFraction(s));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const m = s.match(NAIVE_RE);
  if (m) {
    const y = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const hour = Number(m[4]);
    const minute = Number(m[5]);
    const second = Number(m[6] || 0);
    return new Date(Date.UTC(y, month - 1, day, hour - RIYADH_OFFSET_HOURS, minute, second));
  }

  const d = new Date(s.replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatAppDateTime(raw) {
  const s = raw == null ? "" : String(raw).trim();
  if (!s) return { date: "", time: "", sortAt: 0 };

  const naive = s.match(NAIVE_RE);
  if (naive && !hasExplicitOffset(s)) {
    const parsed = parseAppDateTime(s);
    return {
      date: `${naive[1]}-${naive[2]}-${naive[3]}`,
      time: `${naive[4]}:${naive[5]}`,
      sortAt: parsed ? parsed.getTime() : 0,
    };
  }

  const d = parseAppDateTime(s);
  if (!d) return { date: s, time: "", sortAt: 0 };

  const zone = { timeZone: APP_TIMEZONE, numberingSystem: "latn" };
  return {
    date: d.toLocaleDateString("en-CA", { ...zone, year: "numeric", month: "2-digit", day: "2-digit" }),
    time: d.toLocaleTimeString("en-GB", {
      ...zone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
    sortAt: d.getTime(),
  };
}
