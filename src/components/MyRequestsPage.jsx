import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGlobalSearch } from "../hooks/useGlobalSearch";
import { useToast } from "../lib/toast.jsx";
import { formatAppDateTime } from "../lib/appDateTime.js";
import AppModal, { ModalField, modalInputClass } from "./ui/AppModal";
import {
  cancelSalesRequest,
  fetchSalesRequests,
  getLoggedInSalesId,
} from "../services/salesRequestsService.js";
import ResubmitRequestModal from "./requests/ResubmitRequestModal.jsx";

function EmptyBlock({ text }) {
  return (
    <div className="text-center py-16 text-gray-400 text-sm bg-white rounded-2xl border border-gray-100">
      {text}
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="flex justify-center py-16">
      <div className="w-10 h-10 border-4 border-[#c9a84c] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function CancelRequestModal({ target, onClose, onSuccess }) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (target) setNote("");
  }, [target]);

  if (!target) return null;

  const submit = async () => {
    const trimmed = note.trim();
    if (!trimmed) {
      toast.error("اكتب ملاحظة لإلغاء الطلب");
      return;
    }
    setSubmitting(true);
    try {
      const json = await cancelSalesRequest(target.id, { note: trimmed });
      toast.success(json?.message || "اتشال الطلب — كأنه متبعتش");
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.message || "فشل إلغاء الطلب");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppModal
      isOpen={!!target}
      onClose={onClose}
      title="سحب الطلب"
      subtitle={`الطلب هيتشال كأنه متبعتش — #${target.id}${target.tripId ? ` — رحلة #${target.tripId}` : ""}`}
      isSubmitting={submitting}
      size="md"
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
            className="py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-medium disabled:opacity-50"
          >
            {submitting ? "جارٍ السحب..." : "اسحب الطلب"}
          </button>
        </div>
      }
    >
      <ModalField label="ملاحظة" required hint="بتتسجّل عند سحب الطلب — مش بيتبعت طلب إلغاء جديد">
        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={`${modalInputClass} resize-none`}
          placeholder="اكتب سبب سحب الطلب..."
          disabled={submitting}
        />
      </ModalField>
    </AppModal>
  );
}

function RequestCard({ row, onCancel, onResubmit, onOpenTrip }) {
  const { date, time } = formatAppDateTime(row.createdAt);

  return (
    <div
      className={`bg-white rounded-2xl p-4 ${
        row.canCancel
          ? "border-2 border-red-200"
          : row.canResubmit
            ? "border-2 border-[#c9a84c]"
            : "border border-gray-100"
      }`}
      dir="rtl"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1 text-right min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${row.statusColor}`}>
              {row.status}
            </span>
            <span className="text-xs text-gray-400">#{row.id}</span>
            <span className="text-xs font-semibold text-[#9C6402]">{row.requestTypeLabel}</span>
          </div>
          {row.tripId ? (
            <button
              type="button"
              onClick={() => onOpenTrip?.(row.tripId)}
              className="text-sm font-bold text-[#9C6402] hover:underline"
            >
              رحلة #{row.tripId}
            </button>
          ) : null}
          <p className="text-sm text-gray-700 leading-relaxed">{row.summary}</p>
          {row.rejectNotes ? (
            <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-right">
              <p className="text-[10px] font-bold text-red-600 mb-0.5">سبب الرفض</p>
              <p className="text-xs text-red-800 leading-relaxed">{row.rejectNotes}</p>
            </div>
          ) : null}
          {(date || time) && (
            <p className="text-xs text-gray-400 tabular-nums" dir="ltr">
              {[date, time].filter(Boolean).join(" — ")}
            </p>
          )}
        </div>
        <div className="shrink-0 flex flex-col gap-2">
          {row.canCancel ? (
            <button
              type="button"
              onClick={() => onCancel(row)}
              className="min-w-[140px] px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow-md border-2 border-red-700"
            >
              إلغاء
            </button>
          ) : null}
          {row.canResubmit ? (
            <button
              type="button"
              onClick={() => onResubmit(row)}
              className="min-w-[140px] px-5 py-3 rounded-xl bg-[#c9a84c] hover:bg-[#b8973d] text-white text-sm font-bold shadow-md border-2 border-[#b8973d]"
            >
              تعديل وإرسال
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function MyRequestsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { searchQuery } = useGlobalSearch();
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState([]);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [resubmitTarget, setResubmitTarget] = useState(null);
  const [salesId, setSalesId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sid = getLoggedInSalesId();
      setSalesId(sid);
      const list = await fetchSalesRequests(sid);
      setRequests(list);
    } catch (err) {
      toast.error(err.message || "فشل تحميل الطلبات");
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = String(searchQuery ?? "").trim().toLowerCase();
    const list = !q
      ? requests
      : requests.filter((r) => {
          const hay = [
            r.id,
            r.tripId,
            r.requestType,
            r.requestTypeLabel,
            r.status,
            r.summary,
            r.createdAt,
          ].map((v) => String(v ?? "").toLowerCase()).join(" ");
          return hay.includes(q);
        });
    return [...list].sort((a, b) => {
      const score = (r) => (r.canCancel ? 2 : r.canResubmit ? 1 : 0);
      return score(b) - score(a);
    });
  }, [requests, searchQuery]);

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800">طلباتي</h1>
          <p className="text-sm text-gray-500 mt-1">
            الطلبات المعلقة تقدر تسحبيها، والمرفوضة تعدّليها وتبعتيها تاني
          </p>
        </div>
        {salesId ? (
          <span className="text-xs text-gray-400 bg-gray-50 border border-gray-100 rounded-lg px-3 py-1.5">
            الموظف: <span className="font-mono text-gray-600">{salesId}</span>
          </span>
        ) : null}
      </div>

      {loading ? (
        <LoadingBlock />
      ) : !filtered.length ? (
        <EmptyBlock text={searchQuery ? "لا توجد طلبات مطابقة للبحث" : "لا توجد طلبات حالياً"} />
      ) : (
        <div className="space-y-3">
          {filtered.map((row) => (
            <RequestCard
              key={row.id}
              row={row}
              onCancel={setCancelTarget}
              onResubmit={setResubmitTarget}
              onOpenTrip={(id) => navigate(`/trips/${id}`)}
            />
          ))}
        </div>
      )}

      <CancelRequestModal
        target={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSuccess={load}
      />
      <ResubmitRequestModal
        target={resubmitTarget}
        onClose={() => setResubmitTarget(null)}
        onSuccess={load}
      />
    </div>
  );
}
