import { useState, useEffect, useCallback } from "react";
import AppModal from "../ui/AppModal";
import {
  fetchRegionsForCity,
  createRegion,
  updateRegion,
  deleteRegion,
} from "../../services/regionService.js";

function DeleteBtn({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-6 h-6 rounded-md bg-red-500 flex items-center justify-center shrink-0 hover:bg-red-600 transition-colors"
      title="حذف"
    >
      <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  );
}

function EditBtn({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-6 h-6 rounded-md bg-blue-500 flex items-center justify-center shrink-0 hover:bg-blue-600 transition-colors"
      title="تعديل"
    >
      <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
      </svg>
    </button>
  );
}

export default function CityRegionsModal({
  city,
  onClose,
  canAdd = false,
  canEdit = false,
  canDelete = false,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");

  const [editing, setEditing] = useState(null);
  const [editName, setEditName] = useState("");

  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    if (!city?.id) return;
    setLoading(true);
    setError("");
    try {
      const list = await fetchRegionsForCity(city.id);
      setItems(list);
    } catch (err) {
      console.error("[CityRegionsModal] load:", err);
      setError(err.message || "حدث خطأ أثناء تحميل الأحياء");
    } finally {
      setLoading(false);
    }
  }, [city?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setActionLoading(true);
    try {
      await createRegion({ city_id: city.id, name: newName.trim() });
      setNewName("");
      setShowAdd(false);
      await load();
    } catch (err) {
      alert(err.message || "حدث خطأ أثناء إضافة الحي");
    } finally {
      setActionLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!editing || !editName.trim()) return;
    setActionLoading(true);
    try {
      await updateRegion(editing.id, { city_id: city.id, name: editName.trim() });
      setEditing(null);
      setEditName("");
      await load();
    } catch (err) {
      alert(err.message || "حدث خطأ أثناء تعديل الحي");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setActionLoading(true);
    try {
      await deleteRegion(deleting.id);
      setDeleting(null);
      await load();
    } catch (err) {
      alert(err.message || "حدث خطأ أثناء حذف الحي");
    } finally {
      setActionLoading(false);
    }
  };

  const cityLabel = city?.name ?? "المدينة";

  return (
    <>
      <AppModal
        isOpen
        onClose={onClose}
        title={`أحياء ${cityLabel}`}
        size="md"
        isSubmitting={actionLoading}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            {canAdd && (
              <button
                type="button"
                onClick={() => { setShowAdd(true); setNewName(""); }}
                className="flex items-center gap-1.5 bg-[#c9a84c] hover:bg-[#b8973d] text-white text-xs font-medium px-3 py-2 rounded-xl transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                </svg>
                إضافة حي
              </button>
            )}
            <p className="text-xs text-gray-400 mr-auto">
              {items.length} {items.length === 1 ? "حي" : "أحياء"}
            </p>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-4 border-[#c9a84c] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="text-center py-8 space-y-3 bg-[#faf7f0] rounded-xl border border-gray-100">
              <p className="text-sm text-red-500">{error}</p>
              <button
                type="button"
                onClick={load}
                className="px-4 py-2 bg-[#c9a84c] hover:bg-[#b8973d] text-white text-xs font-medium rounded-xl"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-10 bg-[#faf7f0] rounded-xl border border-gray-100">
              <p className="text-sm text-gray-400">لا توجد أحياء لهذه المدينة.</p>
              {canAdd && (
                <button
                  type="button"
                  onClick={() => { setShowAdd(true); setNewName(""); }}
                  className="mt-3 text-xs text-[#c9a84c] font-medium hover:underline"
                >
                  أضيفي أول حي
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2 max-h-[min(50vh,360px)] overflow-y-auto pr-0.5">
              {items.map((region) => (
                <div
                  key={region.id}
                  className="flex items-center justify-between bg-[#faf7f0] border border-gray-100 rounded-xl px-4 py-3"
                >
                  <span className="text-sm text-gray-700 font-medium">{region.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {canDelete && <DeleteBtn onClick={() => setDeleting(region)} />}
                    {canEdit && (
                      <EditBtn
                        onClick={() => {
                          setEditing(region);
                          setEditName(region.name);
                        }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </AppModal>

      {showAdd && (
        <AppModal
          isOpen
          onClose={() => { setShowAdd(false); setNewName(""); }}
          title={`إضافة حي — ${cityLabel}`}
          isSubmitting={actionLoading}
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs text-gray-500 text-right block">اسم الحي</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="مثال: حي العليا"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 text-right placeholder-gray-300"
                dir="rtl"
                disabled={actionLoading}
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              />
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => { setShowAdd(false); setNewName(""); }}
                className="px-5 py-2 border border-[#c9a84c] text-[#c9a84c] text-sm font-medium rounded-xl hover:bg-amber-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={actionLoading || !newName.trim()}
                onClick={handleAdd}
                className="px-5 py-2 bg-[#c9a84c] hover:bg-[#b8973d] text-white text-sm font-medium rounded-xl disabled:opacity-50"
              >
                {actionLoading ? "جارٍ الإضافة..." : "إضافة"}
              </button>
            </div>
          </div>
        </AppModal>
      )}

      {editing && (
        <AppModal
          isOpen
          onClose={() => { setEditing(null); setEditName(""); }}
          title="تعديل اسم الحي"
          isSubmitting={actionLoading}
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs text-gray-500 text-right block">اسم الحي</label>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="مثال: حي العليا"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 text-right placeholder-gray-300"
                dir="rtl"
                disabled={actionLoading}
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && handleEdit()}
              />
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => { setEditing(null); setEditName(""); }}
                className="px-5 py-2 border border-[#c9a84c] text-[#c9a84c] text-sm font-medium rounded-xl hover:bg-amber-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={actionLoading || !editName.trim()}
                onClick={handleEdit}
                className="px-5 py-2 bg-[#c9a84c] hover:bg-[#b8973d] text-white text-sm font-medium rounded-xl disabled:opacity-50"
              >
                {actionLoading ? "جارٍ التعديل..." : "تعديل"}
              </button>
            </div>
          </div>
        </AppModal>
      )}

      {deleting && (
        <AppModal
          isOpen
          onClose={() => setDeleting(null)}
          title="تأكيد الحذف"
          isSubmitting={actionLoading}
        >
          <div className="text-center space-y-4">
            <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <p className="text-sm text-gray-500">
              هل أنت متأكد أنك تريد حذف حي{" "}
              <span className="font-bold text-gray-800">{deleting.name}</span>؟
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setDeleting(null)}
                className="w-full bg-gray-100 text-gray-700 font-medium py-2 rounded-xl text-sm hover:bg-gray-200"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleDelete}
                className="w-full bg-red-500 text-white font-medium py-2 rounded-xl text-sm hover:bg-red-600 disabled:opacity-50"
              >
                {actionLoading ? "جارٍ الحذف..." : "حذف"}
              </button>
            </div>
          </div>
        </AppModal>
      )}
    </>
  );
}
