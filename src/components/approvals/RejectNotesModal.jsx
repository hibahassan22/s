import { useEffect, useState } from "react";
import AppModal, { ModalField, modalInputClass } from "../ui/AppModal";

export default function RejectNotesModal({ isOpen, onClose, onConfirm, submitting }) {
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (isOpen) setNotes("");
  }, [isOpen]);

  const submit = () => {
    const trimmed = notes.trim();
    if (!trimmed) return;
    onConfirm?.(trimmed);
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title="رفض الطلب"
      subtitle="اكتبي سبب الرفض — هيظهر للسيلز عشان يعدّل ويبعت تاني"
      isSubmitting={submitting}
      size="md"
      zIndex={80}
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
            disabled={submitting || !notes.trim()}
            onClick={submit}
            className="py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold disabled:opacity-50"
          >
            {submitting ? "جارٍ الرفض..." : "تأكيد الرفض"}
          </button>
        </div>
      }
    >
      <ModalField label="نوتس الرفض" required hint="مثال: تم الرفض لأن بيانات السائق غير مكتملة">
        <textarea
          rows={4}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={`${modalInputClass} resize-none`}
          placeholder="اكتبي سبب الرفض..."
          disabled={submitting}
        />
      </ModalField>
    </AppModal>
  );
}
