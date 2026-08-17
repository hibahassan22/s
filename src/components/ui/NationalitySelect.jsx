import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNationalities } from "../../hooks/useNationalities.js";
import { modalInputClass } from "./AppModal.jsx";

function SearchableNationalitySelect({
  value,
  onChange,
  options,
  loading,
  disabled,
  placeholder,
  emptyLabel,
  className,
}) {
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState(null);

  const selectedLabel = useMemo(() => {
    if (value == null || value === "") return "";
    const hit = options.find((o) => String(o.value) === String(value));
    return hit?.label ?? String(value);
  }, [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => String(o.label).toLowerCase().includes(q));
  }, [options, query]);

  const updatePos = useCallback(() => {
    const el = buttonRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom;
    const spaceAbove = r.top;
    const openUp = spaceBelow < 240 && spaceAbove > spaceBelow;
    const maxHeight = Math.min(320, Math.max(160, (openUp ? spaceAbove : spaceBelow) - 16));
    setPos({
      left: Math.max(8, r.left),
      width: Math.max(r.width, 220),
      top: openUp ? undefined : r.bottom + 4,
      bottom: openUp ? window.innerHeight - r.top + 4 : undefined,
      maxHeight,
    });
  }, []);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    updatePos();
    const onWin = () => updatePos();
    window.addEventListener("resize", onWin);
    window.addEventListener("scroll", onWin, true);
    return () => {
      window.removeEventListener("resize", onWin);
      window.removeEventListener("scroll", onWin, true);
    };
  }, [open, updatePos]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (buttonRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const display = loading
    ? "جاري تحميل الجنسيات..."
    : selectedLabel || emptyLabel;

  const menu = open && !disabled && !loading && pos && typeof document !== "undefined"
    ? createPortal(
      <div
        ref={menuRef}
        dir="rtl"
        className="fixed z-[9999] bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden"
        style={{
          left: pos.left,
          width: pos.width,
          top: pos.top,
          bottom: pos.bottom,
        }}
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder || "ابحث..."}
          className="w-full border-b border-gray-100 px-3 py-2.5 text-sm text-right focus:outline-none"
          dir="rtl"
          autoFocus
        />
        <ul className="overflow-y-auto py-1" style={{ maxHeight: pos.maxHeight }}>
          {allowEmptyOption(emptyLabel) && (
            <li>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange(""); setOpen(false); }}
                className="w-full text-right px-3 py-2 text-sm text-gray-400 hover:bg-gray-50"
              >
                {emptyLabel}
              </button>
            </li>
          )}
          {filtered.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={`w-full text-right px-3 py-2 text-sm hover:bg-[#fdfaf3] ${
                  String(value) === String(o.value) ? "bg-[#fdfaf3] text-[#9C6402] font-medium" : "text-gray-700"
                }`}
              >
                {o.label}
              </button>
            </li>
          ))}
          {!filtered.length && (
            <li className="px-3 py-3 text-xs text-gray-400 text-center">لا توجد نتائج</li>
          )}
        </ul>
      </div>,
      document.body,
    )
    : null;

  return (
    <div className={className ?? ""}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled || loading}
        onClick={() => setOpen((p) => !p)}
        className={`w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-right bg-white disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed focus:border-[#c9a84c] focus:outline-none ${
          !selectedLabel && !loading ? "text-gray-400" : "text-gray-800"
        }`}
      >
        {display}
      </button>
      {menu}
    </div>
  );
}

function allowEmptyOption(emptyLabel) {
  return Boolean(emptyLabel && emptyLabel !== "—");
}

/**
 * قائمة جنسيات موحّدة من إدارة النظام (/api/nationalities).
 * @param {boolean} [searchable=false] — بحث في إنشاء الرحلة
 */
export default function NationalitySelect({
  value,
  onChange,
  disabled = false,
  loading: loadingProp,
  enabled = true,
  searchable = false,
  placeholder,
  emptyLabel = "اختر الجنسية",
  allowEmpty = true,
  className = "",
  inputClassName = modalInputClass,
  includeLegacyValue = true,
}) {
  const { names, loading: hookLoading, error } = useNationalities(enabled);
  const loading = loadingProp ?? hookLoading;

  const optionItems = useMemo(() => {
    const list = names.map((n) => ({ value: n, label: n }));
    const v = String(value ?? "").trim();
    if (includeLegacyValue && v && !names.includes(v)) {
      return [{ value: v, label: v }, ...list];
    }
    return list;
  }, [names, value, includeLegacyValue]);

  if (searchable) {
    return (
      <SearchableNationalitySelect
        value={value}
        onChange={onChange}
        options={optionItems}
        loading={loading}
        disabled={disabled}
        placeholder={placeholder || "ابحث عن الجنسية..."}
        emptyLabel={emptyLabel}
        className={className}
      />
    );
  }

  return (
    <div className={className}>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || loading}
        className={`${inputClassName} appearance-none disabled:opacity-60`}
      >
        {allowEmpty && (
          <option value="" disabled hidden>
            {loading ? "جاري تحميل الجنسيات..." : emptyLabel}
          </option>
        )}
        {!allowEmpty && loading && (
          <option value="" disabled>
            جاري تحميل الجنسيات...
          </option>
        )}
        {optionItems.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && !loading && (
        <p className="text-[11px] text-amber-600 text-right mt-1">تعذر تحميل الجنسيات — حاولي تحديث الصفحة</p>
      )}
    </div>
  );
}

/** فلتر الجنسيات (مع خيار «الكل») */
export function NationalityFilterSelect({
  value,
  onChange,
  extraOptions = [],
  className = "",
}) {
  const { names, loading } = useNationalities(true);

  const merged = useMemo(() => {
    const base = [...names];
    for (const n of extraOptions) {
      if (n && !base.includes(n)) base.push(n);
    }
    return base;
  }, [names, extraOptions]);

  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      disabled={loading}
      className={
        className
        || "h-9 border border-gray-200 rounded-xl px-3 text-sm focus:border-[#c9a84c] focus:outline-none bg-white text-right appearance-none"
      }
    >
      <option value="">{loading ? "جاري التحميل..." : "جميع الجنسيات"}</option>
      {merged.map((n) => (
        <option key={n} value={n}>{n}</option>
      ))}
    </select>
  );
}
