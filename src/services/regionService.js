import { trackedFetch } from "../lib/trackedApi.js";

const API_BASE = "/api";

function asList(json) {
  if (Array.isArray(json?.regions)) return json.regions;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json)) return json;
  return [];
}

export function getRegionName(item) {
  return String(item?.name ?? item?.region_name ?? item?.title ?? "").trim();
}

export function normalizeRegion(item) {
  if (!item) return null;
  const name = getRegionName(item);
  if (!name) return null;
  const cityId = item.city_id ?? item.city?.id ?? null;
  return {
    id: item.id,
    name,
    city_id: cityId,
    city: item.city ?? null,
    created_at: item.created_at ?? null,
    updated_at: item.updated_at ?? null,
  };
}

/** GET /api/regions */
export async function fetchRegions(signal) {
  const res = await fetch(`${API_BASE}/regions`, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) throw new Error(`فشل تحميل الأحياء (${res.status})`);
  const json = await res.json();
  return asList(json).map(normalizeRegion).filter(Boolean);
}

/** أحياء مدينة محددة */
export async function fetchRegionsForCity(cityId, signal) {
  const all = await fetchRegions(signal);
  const cid = String(cityId);
  return all.filter((r) => String(r.city_id) === cid);
}

/** POST /api/regions */
export async function createRegion({ city_id, name }) {
  const res = await trackedFetch(`${API_BASE}/regions`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      city_id: Number(city_id) || city_id,
      name: String(name ?? "").trim(),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || `فشل إضافة الحي (${res.status})`);
  }
  return normalizeRegion(json?.data ?? json) ?? json;
}

/** PUT /api/regions/:id */
export async function updateRegion(id, { city_id, name }) {
  const res = await trackedFetch(`${API_BASE}/regions/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      city_id: Number(city_id) || city_id,
      name: String(name ?? "").trim(),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || `فشل تعديل الحي (${res.status})`);
  }
  return normalizeRegion(json?.data ?? json) ?? json;
}

/** DELETE /api/regions/:id */
export async function deleteRegion(id) {
  const res = await trackedFetch(`${API_BASE}/regions/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Accept: "application/json" },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || `فشل حذف الحي (${res.status})`);
  }
  return json;
}
