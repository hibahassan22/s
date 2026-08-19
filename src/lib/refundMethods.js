/** قيم refund_method في POST /api/refund/process */
export const REFUND_METHOD_API = {
  company_account: "company_account",
  another_driver: "another_driver",
  wallet: "wallet",
};

export const REFUND_METHOD_OPTIONS = [
  {
    value: REFUND_METHOD_API.company_account,
    label: "تحويل من حسابنا",
    desc: "استرداد المبلغ من حساب الشركة",
  },
  {
    value: REFUND_METHOD_API.wallet,
    label: "إرجاع إلى رصيد السائق",
    desc: "بعد الموافقة يُضاف المبلغ إلى محفظة السائق",
  },
  {
    value: REFUND_METHOD_API.another_driver,
    label: "تحويل من سائق آخر",
    desc: "خصم المبلغ من سائق آخر (بعد الموافقة)",
  },
];

/** سحب من رصيد السائق — بدون خيار المحفظة */
export const DRIVER_BALANCE_WITHDRAW_OPTIONS = [
  {
    value: REFUND_METHOD_API.company_account,
    label: "تحويل من حسابنا",
    desc: "سحب المبلغ من حساب الشركة",
  },
  {
    value: REFUND_METHOD_API.another_driver,
    label: "تحويل من سائق آخر",
    desc: "خصم المبلغ من سائق آخر (بعد الموافقة)",
  },
];

/** @deprecated استخدم DRIVER_BALANCE_WITHDRAW_OPTIONS */
export const DRIVER_BALANCE_REFUND_OPTIONS = DRIVER_BALANCE_WITHDRAW_OPTIONS;

const LEGACY_TO_API = {
  "تحويل من حسابنا": REFUND_METHOD_API.company_account,
  "إرجاع إلى المحفظة": REFUND_METHOD_API.wallet,
  "إرجاع إلى رصيد السائق": REFUND_METHOD_API.wallet,
  رصيد: REFUND_METHOD_API.wallet,
  wallet: REFUND_METHOD_API.wallet,
  "تحويل من سائق آخر": REFUND_METHOD_API.another_driver,
};

export function normalizeRefundMethodApi(method) {
  const m = String(method ?? "").trim();
  if (Object.values(REFUND_METHOD_API).includes(m)) return m;
  return LEGACY_TO_API[m] ?? m;
}

export function isWalletRefundMethod(method) {
  const key = normalizeRefundMethodApi(method);
  const s = String(method ?? "").trim().toLowerCase();
  return (
    key === REFUND_METHOD_API.wallet
    || s === "رصيد"
    || s === "wallet"
    || s.includes("محفظة")
    || s.includes("رصيد السائق")
  );
}

export function refundMethodLabel(apiValue) {
  const key = normalizeRefundMethodApi(apiValue);
  return REFUND_METHOD_OPTIONS.find((o) => o.value === key)?.label ?? apiValue ?? "—";
}
