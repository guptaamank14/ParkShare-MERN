import { CalendarClock, ChevronLeft, ChevronRight, Eye, MapPin, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import ConfirmDialog from "../components/common/ConfirmDialog.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import { bookingService } from "../services/bookingService.js";
import { getApiMessage } from "../services/api.js";
import { formatDateTime, rupees } from "../utils/booking.js";

const pageSize = 10;
const pageLoadedAt = Date.now();

const bookingGroup = (booking) => {
  const now = pageLoadedAt;
  if (booking.status === "cancelled") return "cancelled";
  if (booking.status === "completed" || new Date(booking.endTime).getTime() <= now) return "completed";
  if (new Date(booking.startTime).getTime() <= now) return "ongoing";
  return "upcoming";
};

const statusClass = {
  upcoming: "bg-blue-50 text-blue-800",
  ongoing: "bg-emerald-50 text-emerald-800",
  completed: "bg-slate-100 text-slate-700",
  cancelled: "bg-rose-50 text-rose-800",
};

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pendingCancel, setPendingCancel] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [details, setDetails] = useState(null);

  const loadBookings = useCallback(() => {
    setLoading(true);
    setError(null);
    bookingService.mine({ page, limit: pageSize, status })
      .then((result) => {
        setBookings(result.bookings ?? []);
        setPagination(result.pagination ?? { page, pages: 0, total: 0 });
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [page, status]);
  useEffect(() => {
    let active = true;
    bookingService.mine({ page, limit: pageSize, status })
      .then((result) => {
        if (!active) return;
        setBookings(result.bookings ?? []);
        setPagination(result.pagination ?? { page, pages: 0, total: 0 });
      })
      .catch((reason) => { if (active) setError(reason); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, status]);

  const setFilter = (value) => {
    setStatus(value);
    setPage(1);
    setLoading(true);
    setError(null);
  };
  const cancel = async () => {
    if (!pendingCancel) return;
    setCancelLoading(true);
    try {
      await bookingService.cancel(pendingCancel._id);
      toast.success("Reservation cancelled.");
      setPendingCancel(null);
      setLoading(true);
      loadBookings();
    } catch (reason) {
      toast.error(getApiMessage(reason, "Unable to cancel this reservation."));
    } finally {
      setCancelLoading(false);
    }
  };
  const showDetails = async (booking) => {
    try {
      setDetails(await bookingService.get(booking._id));
    } catch (reason) {
      toast.error(getApiMessage(reason, "Unable to load reservation details."));
    }
  };

  return (
    <section className="page-shell section-space">
      <div className="mb-7"><p className="text-sm font-bold tracking-wide text-emerald-700 uppercase">Your reservations</p><h1 className="mt-2 text-3xl font-bold">My bookings</h1><p className="muted mt-2">Review upcoming trips and manage eligible reservations.</p></div>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter bookings">
        {[["all", "All"], ["confirmed", "Upcoming & ongoing"], ["completed", "Completed"], ["cancelled", "Cancelled"]].map(([value, label]) => <button key={value} className={status === value ? "button-primary" : "button-secondary"} onClick={() => setFilter(value)}>{label}</button>)}
      </div>
      {loading ? <LoadingState label="Loading your reservations" rows={3} /> : error ? <ErrorState error={error} onRetry={loadBookings} /> : bookings.length ? (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const group = bookingGroup(booking);
            const slot = booking.slotId && typeof booking.slotId === "object" ? booking.slotId : null;
            const lot = slot?.parkingLotId && typeof slot.parkingLotId === "object" ? slot.parkingLotId : null;
            const canCancel = booking.status === "confirmed" && new Date(booking.startTime).getTime() > pageLoadedAt;
            return (
              <article key={booking._id} className="surface grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">{lot?.name ?? "Parking reservation"}</h2><span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusClass[group]}`}>{group}</span></div>
                  {lot && <p className="muted mt-2 flex items-center gap-1.5 text-sm"><MapPin size={15} />{lot.address}, {lot.city}</p>}
                  <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <BookingItem icon={CalendarClock} label="Start" value={formatDateTime(booking.startTime)} />
                    <BookingItem icon={CalendarClock} label="End" value={formatDateTime(booking.endTime)} />
                    <BookingItem label="Slot" value={slot ? `${slot.slotNumber} · ${slot.vehicleType}` : "Historical slot"} />
                    <BookingItem label="Vehicle · Amount" value={`${booking.vehicleNumber} · ${rupees(booking.totalAmount)}`} />
                  </div>
                </div>
                <div className="flex gap-2 sm:flex-col">
                  <button className="button-secondary flex-1" onClick={() => showDetails(booking)}><Eye size={16} /> Details</button>
                  {canCancel && <button className="button-danger flex-1" onClick={() => setPendingCancel(booking)}><XCircle size={16} /> Cancel</button>}
                </div>
              </article>
            );
          })}
          {pagination.pages > 1 && <div className="flex items-center justify-center gap-4 pt-3"><button className="button-secondary" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => value - 1); }}><ChevronLeft size={16} />Previous</button><span className="text-sm">Page {page} of {pagination.pages}</span><button className="button-secondary" disabled={page >= pagination.pages} onClick={() => { setLoading(true); setPage((value) => value + 1); }}>Next<ChevronRight size={16} /></button></div>}
        </div>
      ) : <EmptyState title="No bookings found">Reservations you make will appear here.</EmptyState>}
      {pendingCancel && <ConfirmDialog title="Cancel this reservation?" danger confirmLabel={cancelLoading ? "Cancelling…" : "Cancel reservation"} onClose={() => !cancelLoading && setPendingCancel(null)} onConfirm={cancel}><p>This action will release the slot for the selected time. Your booking history will remain available.</p></ConfirmDialog>}
      {details && <ConfirmDialog title="Reservation details" confirmLabel="Done" onClose={() => setDetails(null)} onConfirm={() => setDetails(null)}><div className="space-y-3"><p><strong>Reference:</strong> {details._id}</p><p><strong>Location:</strong> {details.slotId?.parkingLotId?.name ?? "Historical location"}</p><p><strong>Slot:</strong> {details.slotId?.slotNumber ?? "Historical slot"}</p><p><strong>Vehicle:</strong> {details.vehicleNumber}</p><p><strong>Start:</strong> {formatDateTime(details.startTime)}</p><p><strong>End:</strong> {formatDateTime(details.endTime)}</p><p><strong>Amount:</strong> {rupees(details.totalAmount)}</p><p><strong>Status:</strong> {bookingGroup(details)}</p></div></ConfirmDialog>}
    </section>
  );
}

function BookingItem({ icon: Icon, label, value }) {
  return <div><p className="muted text-xs">{label}</p><p className="mt-1 flex items-center gap-1.5 font-semibold">{Icon && <Icon size={14} className="text-emerald-700" />}{value}</p></div>;
}
