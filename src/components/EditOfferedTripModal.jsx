import { useState, useEffect, useRef, useMemo } from "react";
import { useToast } from "../lib/toast";
import AppModal, { ModalField, ModalActions, modalInputClass } from "./ui/AppModal";
import {
  buildOfferedTripEditForm,
  updateOfferedTrip,
  OFFERED_STATUS_OPTIONS,
  normalizeTripSales,
  fetchTripWithoutDriverById,
  isMultiRouteType,
} from "../services/tripService.js";
import { fetchSalesList } from "../services/salesService.js";
import {
  calcOurCommission15,
  OPERATION_DAY_OPTIONS,
  parseOperationDayIds,
  formatOperationDaysText,
  mapOperationDays,
} from "../lib/tripFormUtils.js";
import MapPickerModal, { MapPointButton } from "./ui/MapPickerModal";

const API_BASE = "/api";

const EMPTY_PASSENGER = {
  customer_id: "",
  full_name: "",
  nationality: "سعودي",
  gender: "ذكر",
  operation_days: [],
  start_lat: "",
  start_lng: "",
  end_lat: "",
  end_lng: "",
  departure_time: "",
  return_time: "",
  notes: "",
};

const EMPTY_EXCEPTION = { exception_date: "", departure_time: "", return_time: "", notes: "" };
const EMPTY_STOP = { from: "", to: "", start_lat: "", start_lng: "", end_lat: "", end_lng: "", notes: "" };

function coordsPoint(lat, lng) {
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { lat: a, lng: b };
}

function DayPills({ selectedLabels, onToggle, disabled }) {
  const selectedIds = parseOperationDayIds(selectedLabels);
  return (
    <div className="flex gap-1.5 flex-wrap justify-end">
      {OPERATION_DAY_OPTIONS.map((d) => {
        const active = selectedIds.includes(d.id);
        return (
          <button
            key={d.id}
            type="button"
            disabled={disabled}
            onClick={() => onToggle(d.id)}
            className={`flex flex-col items-center justify-center w-11 h-11 rounded-xl text-xs font-bold border transition-all disabled:opacity-50 ${
              active
                ? "bg-[#c9a84c] border-[#c9a84c] text-white"
                : "bg-white border-gray-200 text-gray-600 hover:border-[#c9a84c]"
            }`}
          >
            <span className="text-sm">{d.short}</span>
            <span className="text-[9px] leading-tight">{d.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function toggleDayLabels(currentLabels, dayId) {
  const current = parseOperationDayIds(currentLabels);
  const next = current.includes(dayId)
    ? current.filter((id) => id !== dayId)
    : [...current, dayId];
  const ordered = OPERATION_DAY_OPTIONS.map((d) => d.id).filter((id) => next.includes(id));
  return mapOperationDays(ordered);
}

export default function EditOfferedTripModal({ isOpen, onClose, trip, onSuccess, title, zIndex }) {
  const toast = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState(buildOfferedTripEditForm(null));
  const [salesOptions, setSalesOptions] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const originalRef = useRef(null);
  const commissionManualRef = useRef(false);
  const [mapTarget, setMapTarget] = useState(null);
  const [draftException, setDraftException] = useState(EMPTY_EXCEPTION);

  useEffect(() => {
    if (!isOpen) return;
    Promise.all([
      fetchSalesList().catch(() => []),
      fetch(`${API_BASE}/drivers`, { headers: { Accept: "application/json" } })
        .then((r) => r.json())
        .then((d) => (Array.isArray(d) ? d : d?.data ?? []))
        .catch(() => []),
    ]).then(([sales, driverList]) => {
      setSalesOptions(Array.isArray(sales) ? sales : []);
      setDrivers(Array.isArray(driverList) ? driverList : []);
    });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !trip) return;
    let cancelled = false;
    commissionManualRef.current = false;
    setDraftException(EMPTY_EXCEPTION);
    setMapTarget(null);

    const applyForm = (source) => {
      const initial = buildOfferedTripEditForm(source);
      if (!initial.our_commission && initial.total_price) {
        initial.our_commission = calcOurCommission15(initial.total_price);
      }
      if (cancelled) return;
      setForm(initial);
      originalRef.current = initial;
    };

    applyForm(trip);
    fetchTripWithoutDriverById(trip.id)
      .then((full) => {
        if (!full || cancelled) return;
        applyForm({ ...trip, ...full });
      })
      .catch(() => {});

    return () => { cancelled = true; };
  }, [isOpen, trip?.id]);

  const selectedDayIds = useMemo(
    () => parseOperationDayIds(form.operation_days_text),
    [form.operation_days_text],
  );

  const tripCreators = useMemo(() => {
    if (!trip) return [];
    const fromTrip = normalizeTripSales(trip).filter((s) => s.id || s.name);
    if (fromTrip.length) {
      return fromTrip.map((s) => {
        const match = salesOptions.find((o) => String(o.id) === String(s.id));
        return {
          id: String(s.id ?? match?.id ?? ""),
          name: s.name || match?.name || String(s.id ?? ""),
          phone: s.phone || match?.phone || "",
        };
      });
    }
    const ids = (form.sales_ids ?? []).map(String).filter(Boolean);
    if (ids.length) {
      return ids.map((id) => {
        const match = salesOptions.find((o) => String(o.id) === id);
        return { id, name: match?.name || id, phone: match?.phone || "" };
      });
    }
    const fallbackName =
      trip.created_by_name
      || trip.sale_name
      || trip.sales_name
      || trip.created_by?.name
      || "";
    if (fallbackName) return [{ id: "", name: fallbackName, phone: "" }];
    return [];
  }, [trip, form.sales_ids, salesOptions]);

  if (!trip) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "total_price") {
      setForm((p) => ({
        ...p,
        total_price: value,
        our_commission: commissionManualRef.current ? p.our_commission : calcOurCommission15(value),
      }));
      return;
    }
    if (name === "our_commission") {
      commissionManualRef.current = true;
    }
    setForm((p) => ({ ...p, [name]: value }));
  };

  const toggleOperationDay = (dayId) => {
    setForm((p) => {
      const current = parseOperationDayIds(p.operation_days_text);
      const next = current.includes(dayId)
        ? current.filter((id) => id !== dayId)
        : [...current, dayId];
      // حافظ على ترتيب أيام الأسبوع
      const ordered = OPERATION_DAY_OPTIONS.map((d) => d.id).filter((id) => next.includes(id));
      return {
        ...p,
        operation_days_text: formatOperationDaysText(ordered),
        trip_days_count: String(ordered.length || p.trip_days_count || ""),
      };
    });
  };

  const isMulti = isMultiRouteType(form.route_type);

  const patchPrimary = (patch) => {
    setForm((p) => ({ ...p, primary_passenger: { ...EMPTY_PASSENGER, ...p.primary_passenger, ...patch } }));
  };

  const patchPassenger = (index, patch) => {
    setForm((p) => ({
      ...p,
      trip_passengers: (p.trip_passengers ?? []).map((row, i) => (
        i === index ? { ...EMPTY_PASSENGER, ...row, ...patch } : row
      )),
    }));
  };

  const patchStop = (index, patch) => {
    setForm((p) => ({
      ...p,
      trip_stops: (p.trip_stops ?? []).map((row, i) => (
        i === index ? { ...EMPTY_STOP, ...row, ...patch } : row
      )),
    }));
  };

  const patchException = (index, patch) => {
    setForm((p) => ({
      ...p,
      trip_exceptions: (p.trip_exceptions ?? []).map((row, i) => (
        i === index ? { ...EMPTY_EXCEPTION, ...row, ...patch } : row
      )),
    }));
  };

  const applyMapPoint = (point) => {
    if (!mapTarget || !point) return;
    if (mapTarget === "trip-from") {
      setForm((p) => ({ ...p, start_lat: point.lat, start_lng: point.lng }));
    } else if (mapTarget === "trip-to") {
      setForm((p) => ({ ...p, end_lat: point.lat, end_lng: point.lng }));
    } else if (mapTarget === "primary-from") {
      patchPrimary({ start_lat: point.lat, start_lng: point.lng });
    } else if (mapTarget === "primary-to") {
      patchPrimary({ end_lat: point.lat, end_lng: point.lng });
    } else if (mapTarget?.scope === "extra") {
      const key = mapTarget.point === "from"
        ? { start_lat: point.lat, start_lng: point.lng }
        : { end_lat: point.lat, end_lng: point.lng };
      patchPassenger(mapTarget.index, key);
    } else if (mapTarget?.scope === "stop") {
      const key = mapTarget.point === "from"
        ? { start_lat: point.lat, start_lng: point.lng }
        : { end_lat: point.lat, end_lng: point.lng };
      patchStop(mapTarget.index, key);
    }
    setMapTarget(null);
  };

  const mapInitialPoint = (() => {
    if (mapTarget === "trip-from") return coordsPoint(form.start_lat, form.start_lng);
    if (mapTarget === "trip-to") return coordsPoint(form.end_lat, form.end_lng);
    if (mapTarget === "primary-from") return coordsPoint(form.primary_passenger?.start_lat, form.primary_passenger?.start_lng);
    if (mapTarget === "primary-to") return coordsPoint(form.primary_passenger?.end_lat, form.primary_passenger?.end_lng);
    if (mapTarget?.scope === "extra") {
      const row = form.trip_passengers?.[mapTarget.index];
      return mapTarget.point === "from"
        ? coordsPoint(row?.start_lat, row?.start_lng)
        : coordsPoint(row?.end_lat, row?.end_lng);
    }
    if (mapTarget?.scope === "stop") {
      const row = form.trip_stops?.[mapTarget.index];
      return mapTarget.point === "from"
        ? coordsPoint(row?.start_lat, row?.start_lng)
        : coordsPoint(row?.end_lat, row?.end_lng);
    }
    return null;
  })();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    try {
      const result = await updateOfferedTrip(trip.id, form, originalRef.current);
      toast.success(result?.message || "تم تعديل الرحلة بنجاح");
      onSuccess?.(result);
      onClose();
    } catch (err) {
      toast.error(err.message || "حدث خطأ أثناء التعديل");
    } finally {
      setIsSubmitting(false);
    }
  };

  const sectionTitle = "text-xs font-bold text-[#c9a84c] mb-3";

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={title ?? `تعديل الرحلة #${trip?.id}`}
      isSubmitting={isSubmitting}
      size={isMulti ? "2xl" : "xl"}
      zIndex={zIndex}
    >
      <form onSubmit={handleSubmit} className="space-y-5" dir="rtl">
        <div>
          <h3 className={sectionTitle}>بيانات الرحلة</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ModalField label="تاريخ الرحلة">
              <input
                name="trip_date"
                type="date"
                value={form.trip_date}
                onChange={handleChange}
                className={modalInputClass}
                disabled={isSubmitting}
              />
            </ModalField>
            <ModalField label="الحالة">
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                className={modalInputClass}
                disabled={isSubmitting}
              >
                {OFFERED_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </ModalField>
            <ModalField label="السائق">
              <select
                name="driver_id"
                value={form.driver_id}
                onChange={handleChange}
                className={modalInputClass}
                disabled={isSubmitting}
              >
                <option value="">بدون سائق</option>
                {drivers.map((d) => {
                  const id = String(d.id);
                  const name = [d.name, d.last_name].filter(Boolean).join(" ").trim() || id;
                  return (
                    <option key={id} value={id}>{name}</option>
                  );
                })}
                {form.driver_id && !drivers.some((d) => String(d.id) === String(form.driver_id)) && (
                  <option value={form.driver_id}>
                    {trip.driver?.name ?? form.driver_id}
                  </option>
                )}
              </select>
            </ModalField>
            <ModalField label="من">
              <input name="from" value={form.from} onChange={handleChange} className={modalInputClass} disabled={isSubmitting} />
            </ModalField>
            <ModalField label="إلى">
              <input name="to" value={form.to} onChange={handleChange} className={modalInputClass} disabled={isSubmitting} />
            </ModalField>
            <ModalField label="نوع الرحلة">
              <input name="trip_type" value={form.trip_type} onChange={handleChange} className={modalInputClass} disabled={isSubmitting} />
            </ModalField>
            <ModalField label="نوع المسار">
              <input name="route_type" value={form.route_type} onChange={handleChange} className={modalInputClass} disabled={isSubmitting} />
            </ModalField>
            <ModalField label="اتجاه المسار">
              <input name="route_direction" value={form.route_direction} onChange={handleChange} className={modalInputClass} disabled={isSubmitting} />
            </ModalField>
            <ModalField label="نوع الاشتراك">
              <input name="subscription_type" value={form.subscription_type} onChange={handleChange} className={modalInputClass} disabled={isSubmitting} />
            </ModalField>
            <ModalField label="عدد الركاب">
              <input
                name="passengers_count"
                type="number"
                value={form.passengers_count}
                onChange={handleChange}
                className={modalInputClass}
                disabled={isSubmitting}
              />
            </ModalField>
            {isMulti && (
              <ModalField label="عدد أيام الرحلة">
                <input
                  name="trip_days_count"
                  type="number"
                  value={form.trip_days_count}
                  onChange={handleChange}
                  className={modalInputClass}
                  disabled={isSubmitting}
                />
              </ModalField>
            )}
            <div className="sm:col-span-2">
              <ModalField label="أيام التشغيل (اختياري)" hint="اختياري — اضغطي لاختيار أو إلغاء أي يوم">
                <div className="flex gap-1.5 flex-wrap justify-end">
                  {OPERATION_DAY_OPTIONS.map((d) => {
                    const active = selectedDayIds.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => toggleOperationDay(d.id)}
                        className={`flex flex-col items-center justify-center w-11 h-11 rounded-xl text-xs font-bold border transition-all disabled:opacity-50 ${
                          active
                            ? "bg-[#c9a84c] border-[#c9a84c] text-white"
                            : "bg-white border-gray-200 text-gray-600 hover:border-[#c9a84c]"
                        }`}
                      >
                        <span className="text-sm">{d.short}</span>
                        <span className="text-[9px] leading-tight">{d.label}</span>
                      </button>
                    );
                  })}
                </div>
              </ModalField>
            </div>
          </div>
        </div>

        <div>
          <h3 className={sectionTitle}>المواعيد والمالية</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ModalField label="وقت الانطلاق">
              <input name="departure_time" type="time" value={form.departure_time || ""} onChange={handleChange} className={modalInputClass} disabled={isSubmitting} />
            </ModalField>
            <ModalField label="وقت العودة" hint={form.return_time ? undefined : "لو فاضي تقدري تكتبيه يدوياً"}>
              <input name="return_time" type="time" value={form.return_time || ""} onChange={handleChange} className={modalInputClass} disabled={isSubmitting} />
            </ModalField>
            <ModalField label="السعر الكلي">
              <input name="total_price" type="number" value={form.total_price} onChange={handleChange} className={modalInputClass} disabled={isSubmitting} />
            </ModalField>
            <ModalField label="عمولتنا (15%)" hint="تُحسب تلقائياً من السعر — يمكن تعديلها يدوياً">
              <input
                name="our_commission"
                type="number"
                value={form.our_commission}
                onChange={handleChange}
                className={modalInputClass}
                disabled={isSubmitting}
                placeholder="15% من السعر الكلي"
              />
            </ModalField>
          </div>
        </div>

        {isMulti && (
          <div>
            <h3 className={sectionTitle}>مسار الرحلة (إحداثيات)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ModalField label="إحداثيات الانطلاق">
                <MapPointButton
                  label={coordsPoint(form.start_lat, form.start_lng) ? `${form.start_lat}, ${form.start_lng}` : ""}
                  hasCoords={coordsPoint(form.start_lat, form.start_lng)}
                  onClick={() => setMapTarget("trip-from")}
                  onCoords={(point) => setForm((p) => ({ ...p, start_lat: point.lat, start_lng: point.lng }))}
                />
              </ModalField>
              <ModalField label="إحداثيات الوصول">
                <MapPointButton
                  label={coordsPoint(form.end_lat, form.end_lng) ? `${form.end_lat}, ${form.end_lng}` : ""}
                  hasCoords={coordsPoint(form.end_lat, form.end_lng)}
                  onClick={() => setMapTarget("trip-to")}
                  onCoords={(point) => setForm((p) => ({ ...p, end_lat: point.lat, end_lng: point.lng }))}
                />
              </ModalField>
            </div>
          </div>
        )}

        {isMulti && (
          <div>
            <h3 className={sectionTitle}>الراكب الأساسي</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ModalField label="رقم العميل">
                <input
                  value={form.primary_passenger?.customer_id ?? ""}
                  onChange={(e) => patchPrimary({ customer_id: e.target.value })}
                  className={modalInputClass}
                  disabled={isSubmitting}
                />
              </ModalField>
              <ModalField label="الاسم">
                <input
                  value={form.primary_passenger?.full_name ?? ""}
                  onChange={(e) => patchPrimary({ full_name: e.target.value })}
                  className={modalInputClass}
                  disabled={isSubmitting}
                />
              </ModalField>
              <ModalField label="الجنسية">
                <input
                  value={form.primary_passenger?.nationality ?? ""}
                  onChange={(e) => patchPrimary({ nationality: e.target.value })}
                  className={modalInputClass}
                  disabled={isSubmitting}
                />
              </ModalField>
              <ModalField label="الجنس">
                <select
                  value={form.primary_passenger?.gender ?? ""}
                  onChange={(e) => patchPrimary({ gender: e.target.value })}
                  className={modalInputClass}
                  disabled={isSubmitting}
                >
                  <option value="">اختر</option>
                  <option value="ذكر">ذكر</option>
                  <option value="أنثى">أنثى</option>
                </select>
              </ModalField>
              <ModalField label="وقت الانطلاق">
                <input
                  type="time"
                  value={form.primary_passenger?.departure_time || ""}
                  onChange={(e) => patchPrimary({ departure_time: e.target.value })}
                  className={modalInputClass}
                  disabled={isSubmitting}
                />
              </ModalField>
              <ModalField label="وقت العودة">
                <input
                  type="time"
                  value={form.primary_passenger?.return_time || ""}
                  onChange={(e) => patchPrimary({ return_time: e.target.value })}
                  className={modalInputClass}
                  disabled={isSubmitting}
                />
              </ModalField>
              <div className="sm:col-span-2">
                <ModalField label="أيام تشغيل الراكب">
                  <DayPills
                    selectedLabels={form.primary_passenger?.operation_days}
                    disabled={isSubmitting}
                    onToggle={(dayId) => patchPrimary({
                      operation_days: toggleDayLabels(form.primary_passenger?.operation_days, dayId),
                    })}
                  />
                </ModalField>
              </div>
              <ModalField label="انطلاق الراكب">
                <MapPointButton
                  hasCoords={coordsPoint(form.primary_passenger?.start_lat, form.primary_passenger?.start_lng)}
                  onClick={() => setMapTarget("primary-from")}
                  onCoords={(point) => patchPrimary({ start_lat: point.lat, start_lng: point.lng })}
                />
              </ModalField>
              <ModalField label="وصول الراكب">
                <MapPointButton
                  hasCoords={coordsPoint(form.primary_passenger?.end_lat, form.primary_passenger?.end_lng)}
                  onClick={() => setMapTarget("primary-to")}
                  onCoords={(point) => patchPrimary({ end_lat: point.lat, end_lng: point.lng })}
                />
              </ModalField>
              <div className="sm:col-span-2">
                <ModalField label="ملاحظات الراكب">
                  <textarea
                    rows={2}
                    value={form.primary_passenger?.notes ?? ""}
                    onChange={(e) => patchPrimary({ notes: e.target.value })}
                    className={`${modalInputClass} resize-none`}
                    disabled={isSubmitting}
                  />
                </ModalField>
              </div>
            </div>
          </div>
        )}

        {isMulti && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setForm((p) => ({ ...p, trip_passengers: [...(p.trip_passengers ?? []), { ...EMPTY_PASSENGER }] }))}
                className="text-xs border border-[#c9a84c] text-[#c9a84c] px-3 py-1.5 rounded-lg hover:bg-amber-50"
              >
                إضافة راكب
              </button>
              <h3 className={`${sectionTitle} mb-0`}>الركاب الإضافيون</h3>
            </div>
            {(form.trip_passengers ?? []).length === 0 ? (
              <p className="text-xs text-gray-400 text-right">لا يوجد ركاب إضافيون</p>
            ) : (
              <div className="space-y-3">
                {(form.trip_passengers ?? []).map((row, idx) => (
                  <div key={idx} className="rounded-xl border border-gray-100 p-3 space-y-3">
                    <div className="flex justify-between items-center">
                      <button
                        type="button"
                        className="text-[10px] text-red-500"
                        onClick={() => setForm((p) => ({
                          ...p,
                          trip_passengers: (p.trip_passengers ?? []).filter((_, i) => i !== idx),
                        }))}
                      >
                        حذف
                      </button>
                      <p className="text-xs font-bold text-gray-700">راكب {idx + 1}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <ModalField label="رقم العميل">
                        <input value={row.customer_id} onChange={(e) => patchPassenger(idx, { customer_id: e.target.value })} className={modalInputClass} disabled={isSubmitting} />
                      </ModalField>
                      <ModalField label="الاسم">
                        <input value={row.full_name} onChange={(e) => patchPassenger(idx, { full_name: e.target.value })} className={modalInputClass} disabled={isSubmitting} />
                      </ModalField>
                      <ModalField label="وقت الانطلاق">
                        <input type="time" value={row.departure_time || ""} onChange={(e) => patchPassenger(idx, { departure_time: e.target.value })} className={modalInputClass} disabled={isSubmitting} />
                      </ModalField>
                      <ModalField label="وقت العودة">
                        <input type="time" value={row.return_time || ""} onChange={(e) => patchPassenger(idx, { return_time: e.target.value })} className={modalInputClass} disabled={isSubmitting} />
                      </ModalField>
                      <div className="sm:col-span-2">
                        <DayPills
                          selectedLabels={row.operation_days}
                          disabled={isSubmitting}
                          onToggle={(dayId) => patchPassenger(idx, { operation_days: toggleDayLabels(row.operation_days, dayId) })}
                        />
                      </div>
                      <ModalField label="انطلاق">
                        <MapPointButton
                          hasCoords={coordsPoint(row.start_lat, row.start_lng)}
                          onClick={() => setMapTarget({ scope: "extra", index: idx, point: "from" })}
                          onCoords={(point) => patchPassenger(idx, { start_lat: point.lat, start_lng: point.lng })}
                        />
                      </ModalField>
                      <ModalField label="وصول">
                        <MapPointButton
                          hasCoords={coordsPoint(row.end_lat, row.end_lng)}
                          onClick={() => setMapTarget({ scope: "extra", index: idx, point: "to" })}
                          onCoords={(point) => patchPassenger(idx, { end_lat: point.lat, end_lng: point.lng })}
                        />
                      </ModalField>
                      <div className="sm:col-span-2">
                        <ModalField label="ملاحظات">
                          <input value={row.notes} onChange={(e) => patchPassenger(idx, { notes: e.target.value })} className={modalInputClass} disabled={isSubmitting} />
                        </ModalField>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {isMulti && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setForm((p) => ({ ...p, trip_stops: [...(p.trip_stops ?? []), { ...EMPTY_STOP }] }))}
                className="text-xs border border-[#c9a84c] text-[#c9a84c] px-3 py-1.5 rounded-lg hover:bg-amber-50"
              >
                إضافة توقف
              </button>
              <h3 className={`${sectionTitle} mb-0`}>توقفات المسار</h3>
            </div>
            {(form.trip_stops ?? []).length === 0 ? (
              <p className="text-xs text-gray-400 text-right">لا توجد توقفات</p>
            ) : (
              <div className="space-y-3">
                {(form.trip_stops ?? []).map((row, idx) => (
                  <div key={idx} className="rounded-xl border border-gray-100 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2 flex justify-between">
                      <button type="button" className="text-[10px] text-red-500" onClick={() => setForm((p) => ({ ...p, trip_stops: (p.trip_stops ?? []).filter((_, i) => i !== idx) }))}>حذف</button>
                      <p className="text-xs font-bold text-gray-700">توقف {idx + 1}</p>
                    </div>
                    <ModalField label="من"><input value={row.from} onChange={(e) => patchStop(idx, { from: e.target.value })} className={modalInputClass} disabled={isSubmitting} /></ModalField>
                    <ModalField label="إلى"><input value={row.to} onChange={(e) => patchStop(idx, { to: e.target.value })} className={modalInputClass} disabled={isSubmitting} /></ModalField>
                    <ModalField label="انطلاق">
                      <MapPointButton hasCoords={coordsPoint(row.start_lat, row.start_lng)} onClick={() => setMapTarget({ scope: "stop", index: idx, point: "from" })} onCoords={(point) => patchStop(idx, { start_lat: point.lat, start_lng: point.lng })} />
                    </ModalField>
                    <ModalField label="وصول">
                      <MapPointButton hasCoords={coordsPoint(row.end_lat, row.end_lng)} onClick={() => setMapTarget({ scope: "stop", index: idx, point: "to" })} onCoords={(point) => patchStop(idx, { end_lat: point.lat, end_lng: point.lng })} />
                    </ModalField>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {isMulti && (
          <div>
            <h3 className={sectionTitle}>استثناءات الجدول</h3>
            <div className="space-y-2 mb-3">
              {(form.trip_exceptions ?? []).map((ex, idx) => (
                <div key={`${ex.exception_date}-${idx}`} className="rounded-xl border border-amber-100 bg-amber-50/60 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <ModalField label="التاريخ">
                    <input type="date" value={ex.exception_date} onChange={(e) => patchException(idx, { exception_date: e.target.value })} className={modalInputClass} disabled={isSubmitting} />
                  </ModalField>
                  <div className="flex items-end justify-between gap-2">
                    <button type="button" className="text-[10px] text-red-500 mb-2" onClick={() => setForm((p) => ({ ...p, trip_exceptions: (p.trip_exceptions ?? []).filter((_, i) => i !== idx) }))}>حذف</button>
                    <div className="flex-1 grid grid-cols-2 gap-2">
                      <input type="time" value={ex.departure_time || ""} onChange={(e) => patchException(idx, { departure_time: e.target.value })} className={modalInputClass} disabled={isSubmitting} />
                      <input type="time" value={ex.return_time || ""} onChange={(e) => patchException(idx, { return_time: e.target.value })} className={modalInputClass} disabled={isSubmitting} />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <input value={ex.notes} onChange={(e) => patchException(idx, { notes: e.target.value })} placeholder="ملاحظات الاستثناء" className={modalInputClass} disabled={isSubmitting} />
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-dashed border-gray-200 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <ModalField label="تاريخ استثناء جديد">
                <input type="date" value={draftException.exception_date} onChange={(e) => setDraftException((p) => ({ ...p, exception_date: e.target.value }))} className={modalInputClass} disabled={isSubmitting} />
              </ModalField>
              <ModalField label="الانطلاق">
                <input type="time" value={draftException.departure_time} onChange={(e) => setDraftException((p) => ({ ...p, departure_time: e.target.value }))} className={modalInputClass} disabled={isSubmitting} />
              </ModalField>
              <ModalField label="العودة">
                <input type="time" value={draftException.return_time} onChange={(e) => setDraftException((p) => ({ ...p, return_time: e.target.value }))} className={modalInputClass} disabled={isSubmitting} />
              </ModalField>
              <ModalField label="ملاحظات">
                <input value={draftException.notes} onChange={(e) => setDraftException((p) => ({ ...p, notes: e.target.value }))} className={modalInputClass} disabled={isSubmitting} />
              </ModalField>
              <div className="sm:col-span-2 flex justify-start">
                <button
                  type="button"
                  disabled={isSubmitting || !draftException.exception_date || !draftException.departure_time}
                  onClick={() => {
                    setForm((p) => ({ ...p, trip_exceptions: [...(p.trip_exceptions ?? []), { ...draftException }] }));
                    setDraftException(EMPTY_EXCEPTION);
                  }}
                  className="text-xs bg-[#c9a84c] text-white px-3 py-1.5 rounded-lg disabled:opacity-50"
                >
                  إضافة استثناء
                </button>
              </div>
            </div>
          </div>
        )}

        <div>
          <ModalField label="ملاحظات الرحلة">
            <textarea
              name="trip_notes"
              rows={2}
              value={form.trip_notes}
              onChange={handleChange}
              className={`${modalInputClass} resize-none`}
              disabled={isSubmitting}
            />
          </ModalField>
        </div>

        <div>
          <h3 className={sectionTitle}>منشئ الرحلة</h3>
          {tripCreators.length === 0 ? (
            <p className="text-xs text-gray-400 text-right">غير محدد</p>
          ) : (
            <div className="space-y-2">
              {tripCreators.map((s) => (
                <div
                  key={s.id || s.name}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[#c9a84c] bg-amber-50 text-right"
                >
                  <div className="w-5 h-5 rounded-full border-2 border-[#c9a84c] bg-[#c9a84c] flex items-center justify-center shrink-0">
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div className="flex-1 px-3 text-right">
                    <p className="text-sm font-medium text-gray-800">{s.name}</p>
                    {s.phone ? (
                      <p className="text-xs text-gray-400" dir="ltr">{s.phone}</p>
                    ) : null}
                    <p className="text-[10px] text-[#9C6402] mt-0.5">مسجّل على الرحلة — لا يمكن تغييره من هنا</p>
                  </div>
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 bg-[#c9a84c] text-white">
                    {String(s.name || "?").charAt(0)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <ModalActions
          primaryLabel="حفظ التعديلات"
          primaryType="submit"
          onSecondary={onClose}
          isSubmitting={isSubmitting}
        />
      </form>
      {mapTarget && (
        <MapPickerModal
          title="تحديد الموقع"
          onClose={() => setMapTarget(null)}
          onConfirm={applyMapPoint}
          initialPoint={mapInitialPoint}
        />
      )}
    </AppModal>
  );
}
