<<<<<<< HEAD
import { normalizeRefundMethodApi, refundMethodLabel, isWalletRefundMethod } from "../lib/refundMethods.js";
import { getCurrentSale, getIdToken } from "./authService.js";
import { trackedFetch } from "../lib/trackedApi.js";
import {
  buildApprovalChanges,
  enrichApprovalLookups,
  resolveRequestSubmitterAccount,
  resolveTripEditSubmitter,
} from "../lib/approvalChangeDisplay.js";
import { fetchTripRecordSilent, pickDriverIdFromTrip, resolveTripSalesNames } from "./tripService.js";
import { normalizeMediaUrl } from "../lib/driverMedia.js";
import { fetchDriverById } from "../lib/driverStatuses.js";
import { getDriverBankingData } from "../lib/driverBanking.js";
=======
import { normalizeRefundMethodApi } from "../lib/refundMethods.js";
import { getCurrentSale, getIdToken } from "./authService.js";
import { trackedFetch } from "../lib/trackedApi.js";
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1

const BASE = "/api";

async function refundApiHeaders(json = false) {
  const headers = { Accept: "application/json" };
  try {
    const token = await getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    /* ignore */
  }
  if (json) headers["Content-Type"] = "application/json";
  return headers;
}

function getRefundActorId() {
  const sale = getCurrentSale();
  const id = sale?.id ?? sale?.sale_id;
  if (id == null || id === "") {
    throw new Error("يجب تسجيل الدخول لإرسال طلب الاسترداد");
  }
  return String(id).trim();
}

function asList(json) {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  return [];
}

function isPendingRefundStatus(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return false;
  return (
    s === "pending"
    || s === "معلق"
    || s === "بانتظار"
    || s.includes("انتظار")
    || s.includes("معلق")
  );
}

<<<<<<< HEAD
function parseTripEditRefundChanges(row) {
  let ch = row?.changes;
  if (typeof ch === "string") {
    try {
      ch = JSON.parse(ch);
    } catch {
      ch = {};
    }
  }
  return ch && typeof ch === "object" && !Array.isArray(ch) ? ch : {};
}

function refundDisplayStatus(row) {
  const s = String(row?.status ?? "").toLowerCase();
  const isPaid = Number(row?.is_paid ?? 0) === 1;
  if (isPaid) return { label: "مدفوع", color: "bg-blue-100 text-blue-700" };
  if (s === "approved" || s === "موافق") return { label: "معتمد", color: "bg-green-100 text-green-700" };
  if (s === "pending" || s === "معلق" || s === "بانتظار") {
    return { label: "معلق", color: "bg-amber-100 text-amber-700" };
  }
  if (s === "rejected" || s === "مرفوض") return { label: "مرفوض", color: "bg-red-100 text-red-700" };
  return { label: String(row?.status ?? "—"), color: "bg-gray-100 text-gray-600" };
}

function collectRefundImages(ch = {}, detailRows = []) {
  const urls = new Set();
  const push = (raw) => {
    const url = normalizeMediaUrl(String(raw ?? "").trim());
    if (url) urls.add(url);
  };

  for (const key of [
    "transfer_image",
    "transfer_image_url",
    "image",
    "proof_image",
    "refund_image",
    "attachment",
    "attachments",
    "images",
  ]) {
    const val = ch[key];
    if (Array.isArray(val)) val.forEach(push);
    else if (val != null && val !== "") push(val);
  }

  for (const row of detailRows) {
    if (!row?.isImage) continue;
    push(row.to ?? row.from);
  }

  return [...urls];
}

function resolveRefundDriverName(row, trip, lookups) {
  const driver = trip?.driver ?? row?.driver ?? {};
  const fromTrip = [driver.name, driver.last_name].filter(Boolean).join(" ").trim();
  if (fromTrip) return fromTrip;
  if (row?.driver_name) return String(row.driver_name).trim();
  const driverId = pickDriverIdFromTrip(trip) ?? row?.driver_id ?? row?.driverId;
  if (driverId != null && lookups?.driversByKey?.has(String(driverId))) {
    return lookups.driversByKey.get(String(driverId));
  }
  const rec = lookups?.driverRecords?.get(String(driverId ?? ""));
  if (rec) {
    return [rec.name, rec.last_name].filter(Boolean).join(" ").trim() || rec.name || "—";
  }
  return driverId ? `سائق #${driverId}` : "—";
}

function resolveRefundDriverPhone(row, trip, lookups) {
  const direct =
    row?.driver_phone
    ?? row?.driverPhone
    ?? trip?.driver?.phone
    ?? trip?.driver?.phone_number
    ?? "";
  if (String(direct ?? "").trim()) return String(direct).trim();
  const driverId = pickDriverIdFromTrip(trip) ?? row?.driver_id ?? row?.driverId;
  const rec = lookups?.driverRecords?.get(String(driverId ?? ""));
  return rec?.phone ? String(rec.phone).trim() : "";
}

/** تحويل صف GET /trip-edit-requests/refund لعرض تفصيلي في الحسابات */
export function mapTripEditRefundForAccountsDisplay(row, { trip = null, lookups = null } = {}) {
  const ch = parseTripEditRefundChanges(row);
  const tripId = row?.trip_id ?? row?.tripId ?? trip?.id ?? null;
  const statusInfo = refundDisplayStatus(row);
  const refundAmount = Number(ch.refund_amount ?? row.refund_amount ?? 0) || 0;
  const method = normalizeRefundMethodApi(ch.refund_method ?? row.refund_method ?? "") || ch.refund_method || "";
  const mergedItem = { ...row, trip_id: tripId, trip: trip ?? row.trip ?? {}, changes: ch };
  const changeRows = buildApprovalChanges(mergedItem, lookups);
  const detailRows = changeRows.map((r) => ({
    label: r.label,
    value: r.to ?? r.from ?? "—",
    isImage: Boolean(r.isImage),
    fieldKey: r.fieldKey,
  })).filter((r) => r.label && r.value && r.value !== "—");

  const images = collectRefundImages(ch, changeRows);
  const driverId = pickDriverIdFromTrip(trip) ?? row?.driver_id ?? row?.driverId ?? null;
  const notes = String(ch.notes ?? row.notes ?? "").trim();
  const methodLabel = refundMethodLabel(method) || method;

  return {
    id: row.id,
    request_id: row.id,
    tripId,
    trip_id: tripId,
    driverId,
    driver_id: driverId,
    driverName: resolveRefundDriverName(row, trip, lookups),
    driverPhone: resolveRefundDriverPhone(row, trip, lookups),
    from: trip?.from ?? trip?.pickup_location ?? trip?.origin ?? row?.from ?? "",
    to: trip?.to ?? trip?.dropoff_location ?? trip?.destination ?? row?.to ?? "",
    amountPaid: Number(trip?.amount_paid ?? trip?.paid_amount ?? row?.amount_paid ?? 0) || 0,
    totalPrice: Number(trip?.total_price ?? trip?.price ?? row?.total_price ?? 0) || 0,
    proposedAmount: refundAmount,
    proposed_refund_amount: refundAmount,
    refund_amount: refundAmount,
    refund_method: method,
    refundMethodLabel: methodLabel,
    reason: notes || (method === "another_driver" ? "استرداد — سائق آخر" : methodLabel || "استرداد"),
    refund_reason: notes || methodLabel,
    status: row.status,
    statusLabel: statusInfo.label,
    statusColor: statusInfo.color,
    isPaid: Number(row.is_paid ?? 0) === 1,
    sales_id: row.sales_id,
    salesNames: resolveTripSalesNames(trip),
    submittedBy: resolveTripEditSubmitter(row, lookups),
    submittedAccount: resolveRequestSubmitterAccount({ ...row, changes: ch }, lookups),
    createdAt: row.created_at ?? row.createdAt ?? "",
    updatedAt: row.updated_at ?? row.updatedAt ?? "",
    detailRows,
    images,
    transferImage: images[0] ?? "",
    raw: row,
  };
}

/** GET /api/trip-edit-requests/refund */
export async function fetchTripEditRefundRequests(signal) {
  const res = await fetch(`${BASE}/trip-edit-requests/refund`, {
    headers: await refundApiHeaders(),
    signal,
    credentials: "same-origin",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || `فشل تحميل الاستردادات (${res.status})`);
  }
  return asList(json);
}

/** استردادات الحسابات مع تفاصيل الرحلة والسائق */
export async function fetchAccountsRefundsList(lookups = null, signal) {
  const rows = await fetchTripEditRefundRequests(signal);
  if (lookups) {
    await enrichApprovalLookups(rows, lookups).catch(() => {});
  }

  const tripIds = [...new Set(rows.map((r) => String(r.trip_id ?? "").trim()).filter(Boolean))];
  const tripMap = new Map();
  await Promise.all(
    tripIds.map(async (id) => {
      const trip = await fetchTripRecordSilent(id).catch(() => null);
      if (trip) tripMap.set(id, trip);
    }),
  );

  return rows
    .map((row) => mapTripEditRefundForAccountsDisplay(row, {
      trip: tripMap.get(String(row.trip_id ?? "")) ?? null,
      lookups,
    }))
    .sort((a, b) => {
      const ta = new Date(String(a.createdAt ?? "").replace(" ", "T")).getTime();
      const tb = new Date(String(b.createdAt ?? "").replace(" ", "T")).getTime();
      return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
    });
}

=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
function tripIdFromRefundRow(row) {
  if (!row || typeof row !== "object") return "";
  let ch = row.changes;
  if (typeof ch === "string") {
    try {
      ch = JSON.parse(ch);
    } catch {
      ch = {};
    }
  }
  if (!ch || typeof ch !== "object" || Array.isArray(ch)) ch = {};
  return String(
    row.trip_id
    ?? row.tripId
    ?? row.tripNumber
    ?? row.trip?.id
    ?? ch.trip_id
    ?? ch.tripId
    ?? "",
  );
}

async function fetchPendingTripEditRefundRows(signal) {
  for (const segment of ["trip-edit-requests", "trip-edit-requeststest"]) {
    try {
      const res = await fetch(`${BASE}/${segment}`, {
        headers: await refundApiHeaders(),
        signal,
        credentials: "same-origin",
      });
      if (!res.ok) continue;
      const json = await res.json().catch(() => ({}));
      return asList(json).filter((row) => {
        const type = String(row?.request_type ?? "").toLowerCase();
        if (type !== "refund") return false;
        return isPendingRefundStatus(row?.status ?? row?.request_status ?? "pending");
      });
    } catch (err) {
      if (err?.name === "AbortError") throw err;
    }
  }
  return [];
}

/** هل الرحلة عليها طلب استرداد معلّق (من بيانات الرحلة نفسها) */
export function tripIndicatesPendingRefund(trip) {
  if (!trip || typeof trip !== "object") return false;
  return isPendingRefundStatus(
    trip.refund_request_status
    ?? trip.refund_status
    ?? trip.pending_refund_status,
  );
}

/**
 * يبحث عن طلب استرداد معلّق لنفس الرحلة (مركز الموافقات / all-refunds).
 * @returns {Promise<{ id: *, source: string, raw: object } | null>}
 */
export async function findPendingTripRefund(tripId, signal) {
  const id = String(tripId ?? "").trim();
  if (!id) return null;

  const editRows = await fetchPendingTripEditRefundRows(signal).catch(() => []);
  const fromEdit = editRows.find((row) => tripIdFromRefundRow(row) === id);
  if (fromEdit) {
    return {
      id: fromEdit.id ?? fromEdit.request_id,
      source: "trip_edit",
      raw: fromEdit,
    };
  }

  const allRows = await fetchAllRefunds().catch(() => []);
  const fromAll = (Array.isArray(allRows) ? allRows : []).find((row) => {
    if (tripIdFromRefundRow(row) !== id) return false;
    return isPendingRefundStatus(row.status ?? row.request_status);
  });
  if (fromAll) {
    return {
      id: fromAll.id ?? fromAll.request_id,
      source: "all_refunds",
      raw: fromAll,
    };
  }

  return null;
}

export const PENDING_TRIP_REFUND_MESSAGE =
  "يوجد طلب استرداد معلّق لهذه الرحلة. انتظري حتى تتم معالجته قبل إرسال طلب جديد.";

/** يمنع إنشاء طلب استرداد جديد لو فيه طلب معلّق لنفس الرحلة */
export async function assertNoPendingTripRefund(tripId, signal) {
  const pending = await findPendingTripRefund(tripId, signal);
  if (pending) {
    throw new Error(PENDING_TRIP_REFUND_MESSAGE);
  }
  return null;
}

export async function fetchAllRefunds() {
  const res = await fetch(`${BASE}/all-refunds`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return asList(json);
}

/** صف واحد من GET /refund/drivers — رحلة أو استرداد رصيد سائق */
export function mapRefundDriversApiRow(row) {
  if (!row || typeof row !== "object") return null;
  if (Number(row.is_paid ?? 0) === 1) return null;

  const driver = row.driver ?? {};
  const driverName = [driver.name, driver.last_name].filter(Boolean).join(" ").trim()
    || driver.name
    || "";
  const requestId = row.request_id ?? row.trip_edit_request_id ?? row.id;
  const tripId = row.trip_id ?? row.tripId ?? null;
  const driverId = row.driver_id ?? driver.id ?? null;
  if (!requestId) return null;

  const hasTrip = tripId != null && tripId !== "";
  const hasDriver = driverId != null && driverId !== "";
  if (!hasTrip && !hasDriver) return null;

  return {
    requestId,
    tripEditRequestId: requestId,
    tripId: hasTrip ? String(tripId) : null,
    driverId: hasDriver ? String(driverId) : null,
    refundAmount:
      Number(row.refund_amount ?? row.amount ?? row.proposed_refund_amount ?? 0) || 0,
    refundMethod: normalizeRefundMethodApi(row.refund_method ?? "") || row.refund_method || "",
    driverName: driverName || null,
    driverPhone: driver.phone ?? "",
    salesName: row.sales_name ? String(row.sales_name).trim() : "",
    isDriverBalanceRefund: !hasTrip && hasDriver,
    raw: row,
  };
}

/** عرض موحّد لطلبات الاسترداد (حسابات / طلبات) */
export function mapApprovedRefundDriverToDisplayRow(r) {
  if (!r) return null;
  const method = r.refundMethod ?? r.raw?.refund_method ?? "";
  return {
    id: r.requestId ?? r.tripEditRequestId,
    request_id: r.requestId ?? r.tripEditRequestId,
    tripId: r.tripId,
    trip_id: r.tripId,
    driverId: r.driverId,
    driver_id: r.driverId,
    driverName: r.driverName ?? "—",
    driverPhone: r.driverPhone ?? "",
    proposedAmount: r.refundAmount,
    proposed_refund_amount: r.refundAmount,
    refund_amount: r.refundAmount,
    status: "موافق",
    isDriverBalanceRefund: Boolean(r.isDriverBalanceRefund),
    refund_method: method,
    reason: r.isDriverBalanceRefund
      ? `استرداد رصيد سائق — ${method === "another_driver" ? "سائق آخر" : method}`
      : method === "another_driver"
        ? "استرداد — سائق آخر"
        : String(method || "استرداد معتمد"),
    source: "refund_drivers_api",
  };
}

<<<<<<< HEAD
/** دمج all-refunds مع GET /trip-edit-requests/refund */
export async function fetchMergedApprovedRefunds(signal, lookups = null) {
  try {
    return await fetchAccountsRefundsList(lookups, signal);
  } catch {
    const [tripRows, approvedDriverRows] = await Promise.all([
      fetchAllRefunds().catch(() => []),
      fetchApprovedRefundDriverRows(signal).catch(() => []),
    ]);
    const byKey = new Map();

    for (const row of Array.isArray(tripRows) ? tripRows : []) {
      const key = String(row.id ?? row.request_id ?? row.tripId ?? row.trip_id ?? "");
      if (key) byKey.set(`trip:${key}`, row);
    }

    for (const r of approvedDriverRows ?? []) {
      const display = mapApprovedRefundDriverToDisplayRow(r);
      if (!display) continue;
      const key = `drv:${display.request_id ?? display.id}`;
      byKey.set(key, display);
    }

    return Array.from(byKey.values());
  }
=======
/** دمج all-refunds مع GET /refund/drivers (المصدر المعتمد للسائق الآخر) */
export async function fetchMergedApprovedRefunds(signal) {
  const [tripRows, approvedDriverRows] = await Promise.all([
    fetchAllRefunds().catch(() => []),
    fetchApprovedRefundDriverRows(signal).catch(() => []),
  ]);
  const byKey = new Map();

  for (const row of Array.isArray(tripRows) ? tripRows : []) {
    const key = String(row.id ?? row.request_id ?? row.tripId ?? row.trip_id ?? "");
    if (key) byKey.set(`trip:${key}`, row);
  }

  for (const r of approvedDriverRows ?? []) {
    const display = mapApprovedRefundDriverToDisplayRow(r);
    if (!display) continue;
    const key = `drv:${display.request_id ?? display.id}`;
    byKey.set(key, display);
  }

  return Array.from(byKey.values());
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
}

/** GET /refund/drivers — استردادات معتمدة (رحلة أو رصيد سائق) */
export async function fetchApprovedRefundDriverRows(signal) {
  const res = await fetch(`${BASE}/refund/drivers`, {
    headers: await refundApiHeaders(),
    signal,
    credentials: "same-origin",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || `فشل تحميل الاستردادات المعتمدة (${res.status})`);
  }
  return asList(json).map(mapRefundDriversApiRow).filter(Boolean);
}

/** @deprecated استخدم fetchApprovedRefundDriverRows */
export async function fetchApprovedRefundDrivers(signal) {
  const rows = await fetchApprovedRefundDriverRows(signal);
  return rows.map((r) => ({
    requestId: r.requestId,
    tripId: r.tripId,
    driverId: r.driverId,
    driverName: r.driverName ?? "—",
    driverPhone: r.driverPhone ?? "",
    refundAmount: r.refundAmount,
    refundMethod: r.refundMethod,
    raw: r.raw,
  }));
}

<<<<<<< HEAD
/** الرصيد المتوقع بعد إضافة مبلغ الاسترداد لمحفظة السائق */
export async function resolveNextDriverWalletAfterRefund(driverId, refundAmount) {
  const id = String(driverId ?? "").trim();
  const amount = Number(refundAmount) || 0;
  if (!id) throw new Error("معرّف السائق غير متوفر لإرجاع الرصيد");
  let current = 0;
  try {
    const driver = await fetchDriverById(id);
    current = getDriverBankingData(driver)?.balance ?? 0;
  } catch {
    current = getDriverBankingData({ id })?.balance ?? 0;
  }
  if (!Number.isFinite(Number(current))) current = 0;
  return Number(current) + amount;
}

=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
/** POST /refund/process — إرسال معالجة استرداد الرحلة لمركز الموافقات */
export async function processRefund({
  trip_id,
  tripId,
<<<<<<< HEAD
  driver_id,
  driverId,
=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
  refund_method,
  refundMethod,
  refund_amount,
  refundAmount,
  notes,
<<<<<<< HEAD
  wallet_balance,
  walletBalance,
=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
}) {
  const tid = trip_id ?? tripId;
  const method = normalizeRefundMethodApi(refund_method ?? refundMethod);
  const amount = Number(refund_amount ?? refundAmount);
  const sales_id = getRefundActorId();
<<<<<<< HEAD
  const did = driver_id ?? driverId;
=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1

  if (tid == null || tid === "") throw new Error("معرّف الرحلة مطلوب");
  if (!method) throw new Error("اختر طريقة الاسترداد");
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("أدخل مبلغ الاسترداد");
<<<<<<< HEAD
  if (isWalletRefundMethod(method) && (did == null || did === "")) {
    throw new Error("لا يوجد سائق لإرجاع المبلغ إلى رصيده");
  }

  const body = {
    trip_id: Number(tid) || tid,
    sales_id,
    refund_method: method,
    refund_amount: amount,
    notes: String(notes ?? "").trim(),
  };
  if (did != null && did !== "") body.driver_id = String(did);

  if (isWalletRefundMethod(method)) {
    let nextWallet = Number(wallet_balance ?? walletBalance);
    if (!Number.isFinite(nextWallet)) {
      nextWallet = await resolveNextDriverWalletAfterRefund(did, amount);
    }
    body.refund_to_wallet = 1;
    body.wallet_refund_amount = amount;
    body.wallet_balance = nextWallet;
    body.driver_balance = nextWallet;
    body.receiver_type = "wallet";
  }
=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1

  const res = await trackedFetch(`${BASE}/refund/process`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
<<<<<<< HEAD
    body: JSON.stringify(body),
  });
  let json = await res.json().catch(() => ({}));
  if (!res.ok && isWalletRefundMethod(method) && (res.status === 422 || res.status === 400)) {
    const retry = await trackedFetch(`${BASE}/refund/process`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: body.trip_id,
        sales_id,
        refund_method: method,
        refund_amount: amount,
        notes: body.notes,
        ...(did != null && did !== "" ? { driver_id: String(did) } : {}),
      }),
    });
    json = await retry.json().catch(() => ({}));
    if (!retry.ok) {
      const msg = json.message
        ?? (json.errors ? Object.values(json.errors).flat().join(" — ") : `HTTP ${retry.status}`);
      throw new Error(msg);
    }
    return json;
  }
=======
    body: JSON.stringify({
      trip_id: Number(tid) || tid,
      sales_id,
      refund_method: method,
      refund_amount: amount,
      notes: String(notes ?? "").trim(),
    }),
  });
  const json = await res.json().catch(() => ({}));
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
  if (!res.ok) {
    const msg = json.message
      ?? (json.errors ? Object.values(json.errors).flat().join(" — ") : `HTTP ${res.status}`);
    throw new Error(msg);
  }
  return json;
}

/** POST /driver-refund-request — طلب استرداد من رصيد السائق (مركز الموافقات) */
export async function submitDriverRefundRequest({
  driver_id,
  driverId,
  refund_method,
  refundMethod,
  refund_amount,
  refundAmount,
  notes,
}) {
  const did = driver_id ?? driverId;
  const method = normalizeRefundMethodApi(refund_method ?? refundMethod);
  const amount = Number(refund_amount ?? refundAmount);
  const sales_id = getRefundActorId();

  if (did == null || did === "") throw new Error("معرّف السائق غير متوفر");
  if (!method) throw new Error("اختر طريقة الاسترداد");
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("أدخل مبلغ الاسترداد");

  const res = await trackedFetch(`${BASE}/driver-refund-request`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      driver_id: String(did),
      sales_id,
      refund_method: method,
      refund_amount: amount,
      notes: String(notes ?? "").trim(),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json.message
      ?? (json.errors ? Object.values(json.errors).flat().join(" — ") : `HTTP ${res.status}`);
    throw new Error(msg);
  }
  return json;
}

/** طلب استرداد لرحلة محددة من قائمة all-refunds */
export async function fetchRefundByTripId(tripId) {
  const list = await fetchAllRefunds();
  const id = String(tripId ?? "");
  return list.find((item) => String(item.tripId ?? item.tripNumber ?? "") === id) ?? null;
}

/** POST /trip-refund/request — إنشاء طلب استرداد (قديم) */
export async function createTripRefundRequest(payload) {
  const res = await trackedFetch(`${BASE}/trip-refund/request`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      trip_id: Number(payload.tripId),
      driver_id: String(payload.driverId ?? ""),
      refund_reason: String(payload.refundReason ?? payload.notes ?? "").trim(),
      proposed_refund_amount: Number(payload.proposedRefundAmount),
      refund_method: normalizeRefundMethodApi(payload.refundMethod ?? ""),
      bank_transfer_details: String(payload.bankTransferDetails ?? payload.notes ?? "").trim(),
      notes: String(payload.notes ?? payload.refundReason ?? "").trim(),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json.message
      ?? (json.errors ? Object.values(json.errors).flat().join(" — ") : `HTTP ${res.status}`);
    throw new Error(msg);
  }
  return json;
}

/** PUT /trip-refund/handle/{tripId} — رفض أو معالجة قديمة */
export async function handleTripRefund(tripId, { confirmedRefundAmount, status, refundMethod }) {
  const body = {
    confirmed_refund_amount: Number(confirmedRefundAmount),
    status,
  };
  if (refundMethod) body.refund_method = normalizeRefundMethodApi(refundMethod);

  const res = await trackedFetch(`${BASE}/trip-refund/handle/${tripId}`, {
    method: "PUT",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `HTTP ${res.status}`);
  }
  return res.json();
}
