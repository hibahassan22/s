import {
  parseCoordsFromMapsInput,
  sanitizeMapsPaste,
  extractMapsUrlFromText,
<<<<<<< HEAD
  extractPlaceNameFromShare,
  looksLikeShortMapsLink,
} from "./tripMapLocation.js";

function coordinatesApiUrl() {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/api/get-coordinates-from-link`;
  }
  return "/api/get-coordinates-from-link";
}

=======
} from "./tripMapLocation.js";

>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
function pointFromExpandPayload(data) {
  if (!data || typeof data !== "object") return null;
  if (data.ok === false) return null;
  if (data.point?.lat != null && data.point?.lng != null) {
    const lat = Number(data.point.lat);
    const lng = Number(data.point.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }
  if (data.finalUrl) {
    return parseCoordsFromMapsInput(data.finalUrl);
  }
  return null;
}

<<<<<<< HEAD
function pointFromCoordinatesApiPayload(data) {
  if (!data || typeof data !== "object") return null;
  const lat = Number(data.latitude ?? data.lat);
  const lng = Number(data.longitude ?? data.lng ?? data.lon);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  const fromUrl = parseCoordsFromMapsInput(
    data.google_maps_url ?? data.resolved_url ?? data.final_url ?? data.url,
  );
  if (fromUrl) return fromUrl;
  if (data.status === false) return null;
  return null;
}

function apiErrorMessage(data, resStatus, candidateUrl) {
  const msg = String(data?.message ?? data?.error ?? "").trim();
  if (msg.includes("لم يتم العثور على الإحداثيات")) {
    const resolved = String(data?.resolved_url ?? data?.google_maps_url ?? "").trim();
    const input = String(candidateUrl ?? "").trim();
    if (
      !resolved
      || resolved === input
      || (looksLikeShortMapsLink(input) && looksLikeShortMapsLink(resolved))
    ) {
      return "اللينك منتهي أو ناقص — افتحي الموقع في Google Maps وانسخي «مشاركة → نسخ الرابط» من جديد";
    }
  }
  if (msg) return msg;
  if (resStatus === 404) return "خدمة فك اللينك غير متاحة على السيرفر";
  if (resStatus === 422) return "تعذر استخراج الإحداثيات من اللينك — تأكدي أن اللينك كامل ومنسوخ من Google Maps";
  return "";
}

async function geocodePlaceQuery(query) {
  const q = String(query ?? "").trim();
  if (q.length < 3) return null;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1`,
      {
        headers: {
          Accept: "application/json",
          "Accept-Language": "ar,en",
          "User-Agent": "DrivoAdmin/1.0",
        },
      },
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || !data[0]) return null;
    const lat = Number(data[0].lat);
    const lng = Number(data[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
}

async function geocodeFromShareText(raw) {
  const name = extractPlaceNameFromShare(raw);
  if (!name) return null;
  const variants = [name];
  const parts = name.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) variants.push(parts.slice(-2).join(", "));
  if (parts.length >= 1) variants.push(parts[parts.length - 1]);

  for (const q of [...new Set(variants)]) {
    const point = await geocodePlaceQuery(q);
    if (point) return point;
  }
  return null;
}

/** POST /api/get-coordinates-from-link — فك لينك خرائط إلى lat/lng */
async function expandViaCoordinatesApi(raw) {
  const cleaned = sanitizeMapsPaste(raw);
  if (!cleaned) return { point: null, error: null };

  const urlOnly = extractMapsUrlFromText(cleaned) || cleaned;
  const candidates = [urlOnly, cleaned].filter(
    (v, i, arr) => v && arr.indexOf(v) === i,
  );

  let lastError = "";

  for (const candidate of candidates) {
    try {
      const res = await fetch(coordinatesApiUrl(), {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: candidate }),
      });

      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("application/json")) {
        if (!res.ok) lastError = apiErrorMessage(null, res.status, candidate);
        continue;
      }

      const data = await res.json().catch(() => null);
      const point = pointFromCoordinatesApiPayload(data);
      if (point) return { point, error: null };

      if (!res.ok || data?.status === false) {
        lastError = apiErrorMessage(data, res.status, candidate)
          || "تعذر تحديد الموقع من اللينك";
      }
    } catch {
      lastError = "فشل الاتصال بخدمة فك اللينك";
    }
  }

  return { point: null, error: lastError || null };
}

=======
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
async function expandViaLocalApi(raw) {
  const cleaned = sanitizeMapsPaste(raw);
  if (!cleaned) return null;
  const urlOnly = extractMapsUrlFromText(cleaned) || cleaned;
  const candidates = [cleaned, urlOnly].filter(
    (v, i, arr) => v && arr.indexOf(v) === i,
  );

  for (const candidate of candidates) {
<<<<<<< HEAD
=======
    // POST أولاً — أكثر ثباتاً مع النصوص الطويلة / العربية
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
    try {
      const res = await fetch("/api/admin/maps/expand", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: candidate }),
      });
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const data = await res.json().catch(() => null);
        const point = pointFromExpandPayload(data);
        if (point) return point;
      }
    } catch {
      /* try GET */
    }

    try {
      const res = await fetch(
        `/api/admin/maps/expand?url=${encodeURIComponent(candidate)}`,
        { headers: { Accept: "application/json" } },
      );
      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("application/json")) continue;
      const data = await res.json().catch(() => null);
      const point = pointFromExpandPayload(data);
      if (point) return point;
    } catch {
      /* try next candidate */
    }
  }
  return null;
}

async function expandViaProxyFetch(url) {
  const endpoints = [
    `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`,
    `https://corsproxy.io/?${encodeURIComponent(url)}`,
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        headers: { Accept: "application/json, text/plain, */*" },
      });
      if (!res.ok) continue;
      const text = await res.text();
      let contents = text;
      let resolvedUrl = "";
      try {
        const json = JSON.parse(text);
        contents = String(json.contents ?? json.data ?? text);
        resolvedUrl = String(json.status?.url || json.url || json.resolved_url || "");
      } catch {
        /* raw */
      }

      for (const candidate of [resolvedUrl, contents]) {
        const point = parseCoordsFromMapsInput(candidate);
        if (point) return point;
      }

      const embedded = String(contents).match(
        /https?:\/\/(?:www\.)?google\.[^\s"'<>]+\/maps[^\s"'<>]+/i,
      );
      if (embedded?.[0]) {
        const point = parseCoordsFromMapsInput(embedded[0].replace(/&amp;/g, "&"));
        if (point) return point;
      }
    } catch {
      /* try next */
    }
  }
  return null;
}

async function expandViaUnshorten(url) {
  const endpoints = [
    `https://unshorten.me/json/${encodeURIComponent(url)}`,
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        headers: { Accept: "application/json, text/plain, */*" },
      });
      if (!res.ok) continue;
      const text = await res.text();
      let resolved = "";
      try {
        const json = JSON.parse(text);
        resolved = String(json.resolved_url || json.destination || json.url || "");
      } catch {
        const m = text.match(/resolved_url\s*:\s*(\S+)/i);
        resolved = m ? m[1] : "";
      }
      if (!resolved) continue;
      const point = parseCoordsFromMapsInput(resolved);
      if (point) return point;
    } catch {
      /* try next */
    }
  }
  return null;
}

/**
<<<<<<< HEAD
 * يفك لينك خرائط ويعيد { point, error }.
 */
export async function expandShortMapsLinkDetailed(raw) {
  const text = sanitizeMapsPaste(raw);
  if (!text) return { point: null, error: "أدخلي لينك أو إحداثيات" };

  const direct = parseCoordsFromMapsInput(text);
  if (direct) return { point: direct, error: null };

  const viaApi = await expandViaCoordinatesApi(text);
  if (viaApi.point) return viaApi;

  const urlOnly = extractMapsUrlFromText(text) || (looksLikeShortMapsLink(text) ? text : null);
  if (urlOnly) {
    const viaProxy = await expandViaProxyFetch(urlOnly);
    if (viaProxy) return { point: viaProxy, error: null };

    const viaUnshorten = await expandViaUnshorten(urlOnly);
    if (viaUnshorten) return { point: viaUnshorten, error: null };
  }

  const local = await expandViaLocalApi(text);
  if (local) return { point: local, error: null };

  const viaGeocode = await geocodeFromShareText(text);
  if (viaGeocode) return { point: viaGeocode, error: null };

  const defaultError = urlOnly || looksLikeShortMapsLink(text)
    ? (viaApi.error || "تعذر تحديد الموقع من اللينك — انسخي اللينك كامل من Google Maps أو أدخلي إحداثيات")
    : "تعذر تحديد الموقع";

  return { point: null, error: defaultError };
}

/**
 * يفك أي لينك خرائط (مثل maps.app.goo.gl) إلى { lat, lng } عبر الـ API.
 */
export async function getCoordinatesFromLink(raw) {
  const { point } = await expandShortMapsLinkDetailed(raw);
  return point;
}

/**
 * يفك لينك maps.app.goo.gl / share.google ويعيد {lat,lng}.
 */
export async function expandShortMapsLink(raw) {
  const { point } = await expandShortMapsLinkDetailed(raw);
  return point;
=======
 * يفك لينك maps.app.goo.gl / share.google ويعيد {lat,lng}.
 */
export async function expandShortMapsLink(raw) {
  const text = sanitizeMapsPaste(raw);
  if (!text) return null;

  const direct = parseCoordsFromMapsInput(text);
  if (direct) return direct;

  const local = await expandViaLocalApi(text);
  if (local) return local;

  const urlOnly = extractMapsUrlFromText(text);
  if (urlOnly) {
    const viaProxy = await expandViaProxyFetch(urlOnly);
    if (viaProxy) return viaProxy;
    const viaUnshorten = await expandViaUnshorten(urlOnly);
    if (viaUnshorten) return viaUnshorten;
  }

  return null;
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
}
