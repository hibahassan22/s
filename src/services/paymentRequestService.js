import { fetchTripRecordSilent, pickDriverIdFromTrip } from "./tripService.js";
import { getIdToken } from "./authService.js";
import {
  fetchTrackingActor,
  applyTrackingActorToFormData,
} from "../lib/assignmentContext.js";
import { trackedFetch } from "../lib/trackedApi.js";
import { normalizeMediaUrl } from "../lib/driverMedia.js";
import {
  buildPaymentDetailRows,
  PAYMENT_TRANSFER_LABELS,
  resolvePaymentDriver,
  resolvePaymentCreatedBy,
<<<<<<< HEAD
  resolvePaymentCreatedById,
=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
  resolvePaymentApprovedBy,
  PaymentDetailLine,
} from "../lib/paymentRequestDisplay.jsx";

const API_BASE = "/api";

async function paymentRequestHeaders() {
  const token = await getIdToken();
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function parseList(json) {
  if (Array.isArray(json)) return json;
  return json?.data ?? [];
}

/** GET /api/trip/payment-requests — طلبات تقديم دفعات جديدة */
export async function fetchPaymentRequests({ status } = {}) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);

  const qs = params.toString();
  const url = `${API_BASE}/trip/payment-requests${qs ? `?${qs}` : ""}`;
  const res = await fetch(url, { headers: await paymentRequestHeaders() });
  if (!res.ok) throw new Error(`فشل تحميل طلبات الدفعات (${res.status})`);
  return parseList(await res.json());
}

<<<<<<< HEAD
/** GET /api/trip-payments — دفعات الرحلات المسجّلة */
export async function fetchTripPayments(signal) {
  const res = await fetch(`${API_BASE}/trip-payments`, {
    headers: await paymentRequestHeaders(),
    signal,
  });
  if (!res.ok) throw new Error(`فشل تحميل الدفعات (${res.status})`);
  return parseList(await res.json());
}

function pickNested(...vals) {
  for (const v of vals) {
    if (v == null) continue;
    const s = String(v).trim();
    if (s !== "") return s;
  }
  return "";
}

function flattenTripPaymentRecord(item) {
  if (!item || typeof item !== "object") return item;
  const trip = item.trip && typeof item.trip === "object" ? item.trip : {};
  const driver = item.driver && typeof item.driver === "object" ? item.driver : {};
  const saleObj = item.sale && typeof item.sale === "object" ? item.sale : {};
  return {
    ...item,
    trip_id: item.trip_id ?? trip.id ?? null,
    driver_id: item.driver_id ?? driver.id ?? null,
    sales_id: pickNested(
      item.sales_id,
      item.sale_id,
      saleObj.id,
      item.created_by_id,
      trip.assigned_to,
      driver.sales_id,
    ) || null,
    sale_id: pickNested(item.sale_id, saleObj.id, trip.assigned_to, driver.sales_id) || null,
    account_id: item.account_id ?? trip.account_id ?? driver.account_id ?? null,
    bank_name: item.bank_name ?? driver.bank_name ?? trip.bank_name ?? "",
    from_account: item.from_account ?? trip.account_number ?? driver.iban ?? driver.bank_account_number ?? "",
    to_account: item.to_account ?? trip.recipient_account ?? "",
    total_price: item.total_price ?? trip.total_price ?? "",
    our_commission: item.our_commission ?? trip.our_commission ?? "",
    from: pickNested(item.from, trip.from, trip.pickup_location, trip.from_city),
    to: pickNested(item.to, trip.to, trip.destination, trip.to_city),
    trip_date: pickNested(item.trip_date, trip.trip_date, trip.start_date, trip.date_from),
    start_date: pickNested(item.start_date, trip.start_date, trip.date_from, trip.trip_date),
    status: item.status ?? "paid",
  };
}

export function normalizeTripPayment(item, lookups = null) {
  return normalizeApprovedPayment(flattenTripPaymentRecord(item), lookups);
}

/** قائمة دفعات الحسابات: trip-payments أولاً ثم طلبات الدفع المعتمدة */
export async function fetchAccountsPaymentsList(lookups = null) {
  try {
    const list = await fetchTripPayments();
    if (Array.isArray(list) && list.length) return list;
  } catch {
    /* fallback */
  }
  return fetchApprovedPayments().catch(() => []);
=======
/** GET /api/trip/payment-requests?status=approved — الدفعات المعتمدة للحسابات */
export async function fetchApprovedPayments() {
  return fetchPaymentRequests({ status: "approved" });
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
}

export function normalizeApprovedPayment(item, lookups = null) {
  const { driverId, driverName } = resolvePaymentDriver(item, lookups);
  const transferMethodKey = String(item.transfer_method ?? "").toLowerCase();
  const transferImageRaw = item.transfer_image ?? item.transfer_image_url ?? "";
<<<<<<< HEAD
  const createdById = resolvePaymentCreatedById(item);
  const tripFrom = String(item.from ?? item.trip?.from ?? item.trip?.pickup_location ?? "").trim();
  const tripTo = String(item.to ?? item.trip?.to ?? item.trip?.destination ?? "").trim();
  const tripStartDate = item.start_date ?? item.trip_date ?? item.date_from ?? item.trip?.start_date ?? item.trip?.trip_date ?? item.trip?.date_from ?? "";
=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1

  return {
    id: item.id,
    tripId: item.trip_id,
    driverId,
    driverName,
    senderName: item.sender_name ?? "",
    receiverName: item.receiver_name ?? item.cash_recipient_name ?? "",
    amount: Number(item.paid_amount ?? item.amount_paid ?? 0),
    fromAccount: item.from_account ?? item.account_number ?? "",
    toAccount: item.to_account ?? item.recipient_account ?? "",
    receiverAccountNumber: item.receiver_account_number ?? "",
    transferMethod: item.transfer_method ?? "",
    transferMethodLabel:
      PAYMENT_TRANSFER_LABELS[transferMethodKey] ?? item.transfer_method ?? "",
    receiverType: item.receiver_type ?? "",
    paymentType: item.payment_type ?? "",
    tripEditRequestId: item.trip_edit_request_id ?? null,
    bankId: item.bank_id ?? null,
    bankName: item.bank_name ?? "",
    nextPaymentDate: item.next_payment_date ?? "",
    nextPaymentAmount: item.next_payment_amount ?? "",
    isSettlement: item.is_settlement,
    transferImage: transferImageRaw ? normalizeMediaUrl(transferImageRaw) : "",
    paymentDate: item.payment_date ?? "",
    notes: item.notes ?? "",
    status: item.status ?? "approved",
    createdAt: item.created_at ?? "",
    approvedAt: item.approved_at ?? item.updated_at ?? "",
    createdByName: resolvePaymentCreatedBy(item, lookups) ?? "",
<<<<<<< HEAD
    createdById: createdById || "",
    tripFrom,
    tripTo,
    tripStartDate,
=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
    approvedByName: resolvePaymentApprovedBy(item) ?? "",
    driverPhone: (() => {
      const fromObj = item.driver?.phone ?? item.driver_phone ?? item.driverPhone ?? "";
      if (fromObj) return String(fromObj).trim();
      const id = driverId ?? item.driver_id;
      if (id != null && lookups?.driverRecords instanceof Map) {
        const d = lookups.driverRecords.get(String(id));
        return String(d?.phone ?? "").trim();
      }
      return "";
    })(),
    detailRows: buildPaymentDetailRows(item, lookups),
    raw: item,
  };
}

/** سائق الرحلة المسند — لموافقة طلب الدفعة */
export async function resolveDriverIdForTrip(tripId, paymentItem = null) {
  const tid = String(tripId ?? "").trim();
  if (!tid) return null;

  if (paymentItem) {
    const fromPayment = resolvePaymentDriver(paymentItem)?.driverId;
    if (fromPayment) return fromPayment;
    const rawId = paymentItem.driver_id ?? paymentItem.driver?.id;
    if (rawId != null && rawId !== "") return String(rawId);
  }

  const trip = await fetchTripRecordSilent(tid);
  return pickDriverIdFromTrip(trip);
}

/** POST /api/trip/payment/approve/{id} */
export async function approvePaymentRequest(id, { driver_id, driverId } = {}) {
  const resolvedDriver = driver_id ?? driverId;
  const fd = new FormData();
  if (resolvedDriver != null && resolvedDriver !== "") {
    fd.append("driver_id", String(resolvedDriver));
  }
  const tracking = await fetchTrackingActor();
  applyTrackingActorToFormData(fd, tracking);

  const res = await fetch(`${API_BASE}/trip/payment/approve/${id}`, {
    method: "POST",
    headers: { Accept: "application/json" },
    body: fd,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message ?? json?.error ?? `فشل الموافقة (${res.status})`);
  }
  return json;
}

/** POST /api/trip/payment/reject/{id} */
export async function rejectPaymentRequest(id) {
  const res = await trackedFetch(`${API_BASE}/trip/payment/reject/${id}`, {
    method: "POST",
    headers: { Accept: "application/json" },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message ?? json?.error ?? `فشل الرفض (${res.status})`);
  }
  return json;
}
