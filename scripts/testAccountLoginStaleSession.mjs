/**
 * اختبار منطق كشف جلسة عالقة + sale_id
 * node scripts/testAccountLoginStaleSession.mjs
 */

function resolveSaleIdForApi(saleOrId) {
  if (saleOrId == null || saleOrId === "") return "";
  if (typeof saleOrId === "object") {
    return String(
      saleOrId.id ?? saleOrId.sales_id ?? saleOrId.sale_id ?? saleOrId.uid ?? "",
    ).trim();
  }
  return String(saleOrId).trim();
}

function extractSaleIdFromLoginPayload(data) {
  if (!data || typeof data !== "object") return "";
  const payload =
    data?.data && typeof data.data === "object" && !Array.isArray(data.data)
      ? data.data
      : data;
  const sale = payload?.sale ?? data?.sale ?? data?.user ?? payload?.user;
  return resolveSaleIdForApi(sale ?? { sale_id: data?.sale_id ?? payload?.sale_id });
}

function isAccountSessionBlockedError(res, data) {
  const code = data?.code ?? data?.error_code;
  const msgText = String(data?.message ?? data?.error ?? "");
  return (
    code === "ACCOUNT_SESSION_ACTIVE"
    || res?.status === 409
    || /logged\s*in|already\s*(logged|active|open)|session\s*active|is_logged_in/i.test(msgText)
    || /جلسة|مسجّ?\s*دخول|فاتح|مفتوح|مستخدم\s*آخر/i.test(msgText)
  );
}

const cases = [
  {
    name: "409 already logged in",
    res: { status: 409 },
    data: { message: "User is already logged in" },
    blocked: true,
  },
  {
    name: "Arabic session message",
    res: { status: 422 },
    data: { message: "يوجد مستخدم آخر مسجّل دخوله" },
    blocked: true,
  },
  {
    name: "wrong password",
    res: { status: 401 },
    data: { message: "Invalid credentials" },
    blocked: false,
  },
  {
    name: "sale id from nested sale",
    res: { status: 200 },
    data: { data: { sale: { id: "abcldpjemg00" } } },
    id: "abcldpjemg00",
  },
];

for (const c of cases) {
  if ("blocked" in c) {
    const got = isAccountSessionBlockedError(c.res, c.data);
    if (got !== c.blocked) throw new Error(`${c.name}: expected blocked=${c.blocked}, got ${got}`);
    console.log("OK:", c.name);
  } else {
    const got = extractSaleIdFromLoginPayload(c.data);
    if (got !== c.id) throw new Error(`${c.name}: expected ${c.id}, got ${got}`);
    console.log("OK:", c.name);
  }
}

console.log("All stale-session helper tests passed");
