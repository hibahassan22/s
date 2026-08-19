import { useState, useEffect, useCallback } from "react";
import {
  fetchNationalities,
  NATIONALITIES_CHANGED_EVENT,
} from "../services/nationalityService.js";

/**
 * يحمّل الجنسيات من إدارة النظام (id + name).
 * @param {boolean} [enabled=true]
 */
export function useNationalities(enabled = true) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState("");

  const load = useCallback((signal) => {
    if (!enabled) {
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    setError("");
    return fetchNationalities(signal)
      .then((list) => setItems(Array.isArray(list) ? list : []))
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setItems([]);
        setError(err?.message || "فشل تحميل الجنسيات");
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return undefined;
    }
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [enabled, load]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return undefined;
    let ctrl = null;
    const onChanged = () => {
      ctrl?.abort();
      ctrl = new AbortController();
      load(ctrl.signal);
    };
    window.addEventListener(NATIONALITIES_CHANGED_EVENT, onChanged);
    return () => {
      ctrl?.abort();
      window.removeEventListener(NATIONALITIES_CHANGED_EVENT, onChanged);
    };
  }, [enabled, load]);

  const names = items.map((n) => n.name).filter(Boolean);

  return { items, names, loading, error };
}

/** يحوّل اسم/رقم الجنسية إلى id للـ API */
export function resolveNationalityId(value, items = []) {
  const v = String(value ?? "").trim();
  if (!v) return "";
  if (items.some((n) => String(n.id) === v)) return v;
  const byName = items.find((n) => String(n.name) === v);
  return byName ? String(byName.id) : v;
}

/** يعرض اسم الجنسية من id أو الاسم */
export function resolveNationalityLabel(value, items = []) {
  const v = String(value ?? "").trim();
  if (!v) return "";
  const byId = items.find((n) => String(n.id) === v);
  if (byId) return byId.name;
  return v;
}
