import { getIdToken } from "./authService.js";
import {
  appendApiActorToFormData,
  applyTrackingActorToFormData,
  fetchTrackingActor,
} from "../lib/assignmentContext.js";
<<<<<<< HEAD
import {
  bankingStatusFromBalance,
  saveDriverBankingData,
} from "../lib/driverBanking.js";
import { fetchDriverById } from "../lib/driverStatuses.js";
=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1

const API_BASE = "/api";

async function driverAuthHeaders() {
  const token = await getIdToken();
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/** إلحاق sale_id + account_id لتتبع سجل النشاطات */
export async function applyDriverActorTracking(fd, overrides = {}) {
  const tracking = await fetchTrackingActor(overrides);
  if (!tracking.sales_id) {
    throw new Error("لا يمكن تحديد الموظف — سجّل الدخول مرة أخرى");
  }
  applyTrackingActorToFormData(fd, tracking);
  appendApiActorToFormData(fd, null, tracking);
  return tracking;
}

/** POST /api/drivers — إضافة سائق مع تتبع sale_id / account_id */
export async function createDriverRecord(formData) {
  await applyDriverActorTracking(formData);
  const res = await fetch(`${API_BASE}/drivers`, {
    method: "POST",
    headers: await driverAuthHeaders(),
    body: formData,
  });
  return res;
}

/** POST /api/driverstest/update/{id} — تعديل سائق مع تتبع */
export async function updateDriverRecord(driverId, formData) {
  await applyDriverActorTracking(formData);
  const id = encodeURIComponent(String(driverId ?? "").trim());
  const res = await fetch(`${API_BASE}/driverstest/update/${id}`, {
    method: "POST",
    headers: await driverAuthHeaders(),
    body: formData,
  });
  return res;
}
<<<<<<< HEAD

/** تحديث رصيد محفظة السائق بعد استرداد بطريقة رصيد */
export async function setDriverWalletBalance(driverId, nextBalance) {
  const id = String(driverId ?? "").trim();
  if (!id) throw new Error("معرّف السائق غير متوفر");
  const n = Number(nextBalance);
  if (!Number.isFinite(n)) throw new Error("رصيد غير صالح");
  const status = bankingStatusFromBalance(n);
  const fd = new FormData();
  const driver = await fetchDriverById(id).catch(() => null);
  if (driver && typeof driver === "object") {
    const skip = new Set([
      "id",
      "created_at",
      "updated_at",
      "fcm_token",
      "password",
      "trips",
      "trip",
    ]);
    for (const [key, value] of Object.entries(driver)) {
      if (skip.has(key) || value == null || typeof value === "object") continue;
      fd.append(key, String(value));
    }
  }
  fd.set("wallet_balance", String(n));
  fd.set("balance", String(n));
  fd.set("banking_status", status);
  fd.set("bank_status", status);
  const res = await updateDriverRecord(id, fd);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.message
      ?? (typeof json?.errors === "object"
        ? Object.values(json.errors).flat().join(" — ")
        : null)
      ?? `فشل تحديث رصيد السائق (${res.status})`;
    throw new Error(msg);
  }
  saveDriverBankingData(id, { balance: n, bankingStatus: status });
  return n;
}
=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
