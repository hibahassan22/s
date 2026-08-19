import { getCurrentSale, getIdToken } from "./authService.js";
import { trackedFetch } from "../lib/trackedApi.js";
import { REQUEST_TYPE_LABELS } from "../lib/approvalChangeDisplay.js";
import { refundMethodLabel } from "../lib/refundMethods.js";
import { fetchTrackingActor } from "../lib/assignmentContext.js";

const BASE = "/api";

async function authHeaders(json = false) {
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

function asList(json) {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  return [];
}

function parseChanges(raw) {
  let ch = raw;
  for (let i = 0; i < 3; i += 1) {
    if (typeof ch !== "string") break;
    try {
      ch = JSON.parse(ch.trim());
    } catch {
      return {};
    }
  }
  return ch && typeof ch === "object" && !Array.isArray(ch) ? ch : {};
}

export function getLoggedInSalesId() {
  const sale = getCurrentSale();
  const id = sale?.id ?? sale?.sale_id ?? sale?.sales_id;
  if (id == null || id === "") {
    throw new Error("يجب تسجيل الدخول لعرض طلباتك");
  }
  return String(id).trim();
}

function requestTypeLabel(type) {
  const key = String(type ?? "").toLowerCase();
  return REQUEST_TYPE_LABELS[key] ?? type ?? "طلب";
}

function statusInfo(raw) {
  const s = String(raw ?? "").toLowerCase();
  if (s === "pending" || s === "معلق" || s === "بانتظار") {
    return { label: "معلق", color: "bg-amber-100 text-amber-700" };
  }
  if (s === "approved" || s === "موافق") {
    return { label: "موافق", color: "bg-green-100 text-green-700" };
  }
  if (s === "cancelled" || s === "canceled" || s === "ملغي") {
    return { label: "ملغي", color: "bg-gray-100 text-gray-600" };
  }
  if (s === "rejected" || s === "مرفوض") {
    return { label: "مرفوض", color: "bg-red-100 text-red-700" };
  }
  return { label: String(raw ?? "—"), color: "bg-gray-100 text-gray-600" };
}

function fmtMoney(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString("ar-SA") : String(v ?? "—");
}

function buildSummary(row, changes) {
  const parts = [];
  const type = String(row?.request_type ?? "").toLowerCase();

  if (changes.refund_amount != null && changes.refund_amount !== "") {
    parts.push(`استرداد ${fmtMoney(changes.refund_amount)} ر.س`);
    if (changes.refund_method) {
      parts.push(refundMethodLabel(changes.refund_method));
    }
  }
  if (changes.paid_amount != null && changes.paid_amount !== "") {
    parts.push(`مبلغ ${fmtMoney(changes.paid_amount)} ر.س`);
  }
  if (changes.receiver_type) {
    parts.push(String(changes.receiver_type));
  }
  if (changes.notes && String(changes.notes).trim()) {
    parts.push(String(changes.notes).trim());
  }
  if (changes.cancel_note && String(changes.cancel_note).trim()) {
    parts.push(`ملاحظة الإلغاء: ${String(changes.cancel_note).trim()}`);
  }
  if (!parts.length) {
    parts.push(requestTypeLabel(type));
  }
  return parts.join(" · ");
}

export function canCancelSalesRequest(row) {
  const s = String(row?.status ?? "pending").toLowerCase().trim();
  if (!s) return true;
  if (s === "approved" || s === "موافق") return false;
  if (s === "rejected" || s === "مرفوض") return false;
  if (s === "cancelled" || s === "canceled" || s === "ملغي" || s === "ملغى") return false;
  return (
    s === "pending"
    || s === "معلق"
    || s === "معلقة"
    || s === "بانتظار"
    || s === "waiting"
    || s === "on_hold"
  );
}

function extractRejectNotes(row, changes) {
  const fromFields = [
    row?.reject_notes,
    row?.rejection_notes,
    row?.rejection_note,
    row?.rejected_notes,
    row?.reject_reason,
    row?.rejection_reason,
    row?.admin_notes,
    row?.refuse_notes,
    changes?.reject_notes,
    changes?.rejection_notes,
    changes?.rejection_note,
    changes?.reject_reason,
    changes?.rejection_reason,
  ];
  for (const v of fromFields) {
    const s = String(v ?? "").trim();
    if (s) return s;
  }
  const status = String(row?.status ?? "").toLowerCase();
  if (status === "rejected" || status === "مرفوض") {
    return String(row?.notes ?? "").trim();
  }
  return "";
}

export function canResubmitSalesRequest(row) {
  const s = String(row?.status ?? "").toLowerCase().trim();
  return s === "rejected" || s === "مرفوض";
}

export function normalizeSalesRequest(row) {
  const changes = parseChanges(row?.changes);
  const nested = parseChanges(changes?.changes);
  const merged =
    nested && Object.keys(nested).length
      ? { ...changes, ...nested }
      : changes;
  const status = statusInfo(row?.status);
  return {
    id: row.id,
    tripId: row.trip_id ?? merged.trip_id ?? null,
    salesId: row.sales_id ?? "",
    requestType: row.request_type ?? "",
    requestTypeLabel: requestTypeLabel(row.request_type),
    status: status.label,
    statusRaw: row.status ?? "",
    statusColor: status.color,
    isPaid: Number(row.is_paid ?? 0) === 1,
    createdAt: row.created_at ?? "",
    updatedAt: row.updated_at ?? "",
    summary: buildSummary(row, merged),
    canCancel: canCancelSalesRequest(row),
    canResubmit: canResubmitSalesRequest(row),
    rejectNotes: extractRejectNotes(row, merged),
    changes: merged,
    raw: row,
  };
}

/** GET /api/sales/{salesId}/requests */
export async function fetchSalesRequests(salesId, signal) {
  const sid = String(salesId ?? "").trim();
  if (!sid) throw new Error("معرّف الموظف غير متوفر");

  const res = await trackedFetch(`${BASE}/sales/${encodeURIComponent(sid)}/requests`, {
    headers: await authHeaders(),
    signal,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.message
      ?? (json.errors ? Object.values(json.errors).flat().join(" — ") : `HTTP ${res.status}`);
    throw new Error(msg);
  }
  return asList(json).map(normalizeSalesRequest);
}

/** DELETE الطلب المعلق — يسحبه كأنه متبعتش أصلاً (مش طلب إلغاء جديد) */
export async function cancelSalesRequest(requestId, { sales_id, salesId, note } = {}) {
  const id = requestId;
  const sid = String(sales_id ?? salesId ?? getLoggedInSalesId()).trim();
  const cancelNote = String(note ?? "").trim();
  if (!id) throw new Error("معرّف الطلب غير متوفر");
  if (!sid) throw new Error("معرّف الموظف غير متوفر");
  if (!cancelNote) throw new Error("اكتب ملاحظة لإلغاء الطلب");

  const enc = encodeURIComponent(id);
  const payload = { sales_id: sid, sale_id: sid, note: cancelNote };
  const attempts = [
    {
      url: `${BASE}/trip-edit-requests/${enc}`,
      method: "DELETE",
      json: true,
      body: payload,
    },
    {
      url: `${BASE}/sales/${encodeURIComponent(sid)}/requests/${enc}`,
      method: "DELETE",
      json: true,
      body: payload,
    },
    {
      url: `${BASE}/trip-edit-requests/${enc}?${new URLSearchParams({
        sales_id: sid,
        note: cancelNote,
      })}`,
      method: "DELETE",
      json: false,
      body: null,
    },
  ];

  let lastMessage = "فشل سحب الطلب";
  for (const attempt of attempts) {
    const res = await fetch(attempt.url, {
      method: attempt.method,
      headers: await authHeaders(attempt.json),
      body: attempt.body ? JSON.stringify(attempt.body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) return json;
    lastMessage =
      json?.message
      ?? (json.errors ? Object.values(json.errors).flat().join(" — ") : `HTTP ${res.status}`);
    if (res.status !== 404 && res.status !== 405) {
      throw new Error(lastMessage);
    }
  }
  throw new Error(lastMessage);
}

function sanitizeChangesPayload(changes) {
  const out = { ...(changes && typeof changes === "object" ? changes : {}) };
  delete out.changes;
  return out;
}

/** POST /api/trip-edit-requests/{id}/edit-and-resubmit */
export async function resubmitSalesRequest(requestId, changes = {}) {
  const id = String(requestId ?? "").trim();
  if (!id) throw new Error("معرّف الطلب غير متوفر");

  const tracking = await fetchTrackingActor();
  if (!tracking.sales_id) {
    throw new Error("لا يمكن تحديد الموظف — سجّل الدخول مرة أخرى");
  }

  const next = sanitizeChangesPayload(changes);
  next.sales_id = tracking.sales_id;
  next.sale_id = tracking.sale_id;
  if (tracking.account_id) next.account_id = tracking.account_id;

  const res = await trackedFetch(
    `${BASE}/trip-edit-requests/${encodeURIComponent(id)}/edit-and-resubmit`,
    {
      method: "POST",
      headers: await authHeaders(true),
      body: JSON.stringify({ changes: next }),
    },
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.message
      ?? (json.errors ? Object.values(json.errors).flat().join(" — ") : `HTTP ${res.status}`);
    throw new Error(msg);
  }
  return json;
}
