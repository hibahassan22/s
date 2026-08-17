<<<<<<< HEAD
import { useState, useEffect, useCallback } from "react";
import {
  fetchNationalities,
  NATIONALITIES_CHANGED_EVENT,
} from "../services/nationalityService.js";
=======
import { useState, useEffect } from "react";
import { fetchNationalities } from "../services/nationalityService.js";
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1

/**
 * يحمّل الجنسيات من إدارة النظام (id + name).
 * @param {boolean} [enabled=true]
 */
export function useNationalities(enabled = true) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState("");

<<<<<<< HEAD
  const load = useCallback((signal) => {
=======
  useEffect(() => {
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
    if (!enabled) {
      setLoading(false);
      return undefined;
    }
<<<<<<< HEAD
    setLoading(true);
    setError("");
    return fetchNationalities(signal)
=======
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    fetchNationalities(ctrl.signal)
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1
      .then((list) => setItems(Array.isArray(list) ? list : []))
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setItems([]);
        setError(err?.message || "فشل تحميل الجنسيات");
      })
      .finally(() => {
<<<<<<< HEAD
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
=======
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [enabled]);
>>>>>>> ceb1b566419a941bca854e0fa5ce420ddf0901a1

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
