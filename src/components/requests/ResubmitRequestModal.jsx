import { useEffect, useMemo, useState } from "react";
import AppModal, { ModalField, modalInputClass } from "../ui/AppModal";
import { APPROVAL_FIELD_LABELS } from "../../lib/approvalChangeDisplay.js";
import { resubmitSalesRequest } from "../../services/salesRequestsService.js";
import { useToast } from "../../lib/toast.jsx";

const HIDDEN_KEYS = new Set([
  "changes",
  "password",
  "token",
  "_method",
  "reject_notes",
  "rejection_notes",
  "rejection_note",
  "rejected_notes",
  "reject_reason",
  "rejection_reason",
]);

function isPlainObject(v) {
  return v != null && typeof v === "object" && !Array.isArray(v);
}

function toDraftValue(value) {
  if (value == null) return "";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return "";
    }
  }
  return String(value);
}

function parseDraftValue(raw, original) {
  if (isPlainObject(original) || Array.isArray(original)) {
    const text = String(raw ?? "").trim();
    if (!text) return original == null ? null : (Array.isArray(original) ? [] : {});
    return JSON.parse(text);
  }
  if (typeof original === "boolean") {
    const s = String(raw ?? "").trim().toLowerCase();
    return s === "1" || s === "true" || s === "yes" || s === "on";
  }
  if (typeof original === "number") {
    const n = Number(raw);
    return Number.isFinite(n) ? n : raw;
  }
  return raw;
}

export default function ResubmitRequestModal({ target, onClose, onSuccess }) {
  const toast = useToast();
  const [draft, setDraft] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const fields = useMemo(() => {
    const changes = target?.changes && typeof target.changes === "object" ? target.changes : {};
    return Object.keys(changes).filter((key) => !HIDDEN_KEYS.has(key));
  }, [target]);

  useEffect(() => {
    if (!target) {
      setDraft({});
      return;
    }
    const next = {};
    for (const key of fields) {
      next[key] = toDraftValue(target.changes?.[key]);
    }
    setDraft(next);
  }, [target, fields]);

  if (!target) return null;

  const submit = async () => {
    const changes = { ...(target.changes ?? {}) };
    try {
      for (const key of fields) {
        changes[key] = parseDraftValue(draft[key], target.changes?.[key]);
      }
    } catch (err) {
      toast.error(err.message || "قيمة JSON غير صالحة");
      return;
    }

    setSubmitting(true);
    try {
      const json = await resubmitSalesRequest(target.id, changes);
      toast.success(json?.message || "تم تعديل الطلب وإعادة إرساله");
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.message || "فشل إعادة إرسال الطلب");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppModal
      isOpen={!!target}
      onClose={onClose}
      title="تعديل وإعادة إرسال"
      subtitle={`طلب #${target.id}${target.tripId ? ` — رحلة #${target.tripId}` : ""} — ${target.requestTypeLabel || ""}`}
      isSubmitting={submitting}
      size="lg"
      footer={
        <div className="grid grid-cols-2 gap-3 w-full">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            تراجع
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={submit}
            className="py-2.5 rounded-xl bg-[#c9a84c] hover:bg-[#b8973d] text-white text-sm font-bold disabled:opacity-50"
          >
            {submitting ? "جارٍ الإرسال..." : "تعديل وإرسال تاني"}
          </button>
        </div>
      }
    >
      <div className="space-y-3 text-right" dir="rtl">
        {target.rejectNotes ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2">
            <p className="text-[10px] font-bold text-red-600 mb-0.5">سبب الرفض من الإدارة</p>
            <p className="text-sm text-red-800 leading-relaxed">{target.rejectNotes}</p>
          </div>
        ) : null}
        <p className="text-xs text-gray-500">
          عدّلي أي خانة من الـ changes وبعدين ابعتي الطلب تاني للموافقة.
        </p>
        {fields.length ? (
          fields.map((key) => {
            const original = target.changes?.[key];
            const multiline = isPlainObject(original) || Array.isArray(original);
            return (
              <ModalField key={key} label={APPROVAL_FIELD_LABELS[key] || key}>
                {multiline ? (
                  <textarea
                    rows={4}
                    value={draft[key] ?? ""}
                    onChange={(e) => setDraft((p) => ({ ...p, [key]: e.target.value }))}
                    className={`${modalInputClass} resize-y font-mono text-xs`}
                    disabled={submitting}
                    dir="ltr"
                  />
                ) : (
                  <input
                    type="text"
                    value={draft[key] ?? ""}
                    onChange={(e) => setDraft((p) => ({ ...p, [key]: e.target.value }))}
                    className={modalInputClass}
                    disabled={submitting}
                  />
                )}
              </ModalField>
            );
          })
        ) : (
          <p className="text-sm text-gray-400 py-4 text-center">لا توجد حقول changes على هذا الطلب</p>
        )}
      </div>
    </AppModal>
  );
}
