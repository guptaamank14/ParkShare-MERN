import { CalendarClock, ChevronLeft, ChevronRight, MapPin, RotateCcw, UserRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import AdminShell from "../../components/layout/AdminShell.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import { bookingService } from "../../services/bookingService.js";
import { getApiMessage } from "../../services/api.js";
import { formatDateTime, rupees } from "../../utils/booking.js";

const pageSize = 20;
const pageLoadedAt = Date.now();

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pendingCancel, setPendingCancel] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    bookingService.list({ page, limit: pageSize, status })
      .then((result) => {
        setBookings(result.bookings ?? []);
        setPagination(result.pagination ?? { page, pages: 0, total: 0 });
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [page, status]);
  useEffect(() => {
    let active = true;
    bookingService.list({ page, limit: pageSize, status })
      .then((result) => {
        if (!active) return;
        setBookings(result.bookings ?? []);
        setPagination(result.pagination ?? { page, pages: 0, total: 0 });
      })
      .catch((reason) => { if (active) setError(reason); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, status]);

  const filter = (value) => {
    setStatus(value);
    setPage(1);
    setLoading(true);
    setError(null);
  };
  const cancel = async () => {
    if (!pendingCancel) return;
    try {
      await bookingService.cancel(pendingCancel._id);
      toast.success("Reservation cancelled.");
      setPendingCancel(null);
      load();
    } catch (reason) { toast.error(getApiMessage(reason, "Unable to cancel reservation.")); }
  };

  return (
    <AdminShell title="Manage bookings">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <label className="field-label">Filter by status<select className="field min-w-52" value={status} onChange={(event) => filter(event.target.value)}><option value="all">All bookings</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
        <button className="button-secondary" onClick={load}><RotateCcw size={16} /> Refresh</button>
      </div>
      {loading ? <LoadingState label="Loading bookings" rows={4} /> : error ? <ErrorState error={error} onRetry={load} /> : bookings.length ? <>
        <div className="mb-3 text-sm text-slate-500">{pagination.total} bookings in this filtered result</div>
        <div className="space-y-3">{bookings.map((booking) => {
          const user = booking.userId && typeof booking.userId === "object" ? booking.userId : null;
          const slot = booking.slotId && typeof booking.slotId === "object" ? booking.slotId : null;
          const lot = slot?.parkingLotId && typeof slot.parkingLotId === "object" ? slot.parkingLotId : null;
          const completedByTime = booking.status === "confirmed" && new Date(booking.endTime).getTime() <= pageLoadedAt;
          const effectiveStatus = completedByTime ? "completed" : booking.status;
          const canCancel = booking.status === "confirmed" && new Date(booking.startTime).getTime() > pageLoadedAt;
          return <article key={booking._id} className="surface p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-bold">{user?.name ?? "ParkShare customer"}</h2><p className="muted mt-1 flex items-center gap-1.5 text-sm"><UserRound size={14} />{user?.email ?? "User details unavailable"}</p></div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${effectiveStatus === "confirmed" ? "bg-blue-50 text-blue-800" : effectiveStatus === "completed" ? "bg-slate-100 text-slate-700" : "bg-rose-50 text-rose-800"}`}>{effectiveStatus}</span>
            </div>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <BookingInfo icon={MapPin} label="Location" value={lot ? `${lot.name}, ${lot.city}` : "Historical location"} />
              <BookingInfo label="Slot / vehicle" value={slot ? `${slot.slotNumber} · ${slot.vehicleType} · ${booking.vehicleNumber}` : booking.vehicleNumber} />
              <BookingInfo icon={CalendarClock} label="Schedule" value={`${formatDateTime(booking.startTime)} – ${formatDateTime(booking.endTime)}`} />
              <BookingInfo label="Total" value={rupees(booking.totalAmount)} />
            </div>
            {canCancel && <div className="mt-4 text-right"><button className="button-danger" onClick={() => setPendingCancel(booking)}>Cancel booking</button></div>}
          </article>;
        })}</div>
        {pagination.pages > 1 && <div className="flex items-center justify-center gap-4 pt-5"><button className="button-secondary" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => value - 1); }}><ChevronLeft size={16} />Previous</button><span className="text-sm">Page {page} of {pagination.pages}</span><button className="button-secondary" disabled={page >= pagination.pages} onClick={() => { setLoading(true); setPage((value) => value + 1); }}>Next<ChevronRight size={16} /></button></div>}
      </> : <EmptyState title="No bookings in this view">Reservations matching this status will appear here.</EmptyState>}
      {pendingCancel && <ConfirmDialog title="Cancel this booking?" danger cancelLabel="Keep booking" confirmLabel="Cancel booking" onClose={() => setPendingCancel(null)} onConfirm={cancel}><div className="space-y-3"><p>The customer’s reservation will be marked cancelled and the slot will become available for this time interval.</p><div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="font-semibold">{pendingCancel.slotId?.parkingLotId?.name ?? "Parking reservation"}</p><p className="muted mt-1">{formatDateTime(pendingCancel.startTime)} – {formatDateTime(pendingCancel.endTime)}</p></div></div></ConfirmDialog>}
    </AdminShell>
  );
}

function BookingInfo({ icon: Icon, label, value }) {
  return <div><p className="muted text-xs">{label}</p><p className="mt-1 flex items-center gap-1.5 font-semibold">{Icon && <Icon size={14} className="text-emerald-700" />}{value}</p></div>;
}
