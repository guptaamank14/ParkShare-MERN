import { BadgeCheck, Ban, CalendarClock, CarFront, ChevronLeft, ChevronRight, CircleDashed, Clock3, Eye, MapPin, Ticket, XCircle } from "lucide-react";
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
const statusIcon = { upcoming: Clock3, ongoing: BadgeCheck, completed: CircleDashed, cancelled: Ban };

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
            const StatusIcon = statusIcon[group];
            const canCancel = booking.status === "confirmed" && new Date(booking.startTime).getTime() > pageLoadedAt;
            return (
              <article key={booking._id} className="surface relative overflow-hidden border-l-4 border-l-emerald-500">
                <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-stretch">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0"><p className="muted flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase"><Ticket size={14} /> Reservation ticket</p><h2 className="mt-1 truncate text-lg font-bold">{lot?.name ?? "Parking reservation"}</h2></div>
                      <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold capitalize ${statusClass[group]}`}><StatusIcon size={14} />{group}</span>
                    </div>
                    {lot && <p className="muted mt-2 flex items-center gap-1.5 text-sm"><MapPin size={15} className="shrink-0 text-emerald-700" />{lot.address}, {lot.city}</p>}
                    <div className="mt-4 grid gap-4 border-t border-dashed border-slate-200 pt-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
                      <BookingItem icon={CalendarClock} label="Arrival" value={formatDateTime(booking.startTime)} />
                      <BookingItem icon={CalendarClock} label="Departure" value={formatDateTime(booking.endTime)} />
                      <BookingItem icon={CarFront} label="Slot · Vehicle" value={slot ? `${slot.slotNumber} · ${slot.vehicleType}` : "Historical slot"} />
                      <BookingItem icon={CarFront} label="Registration" value={booking.vehicleNumber} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 lg:min-w-40 lg:flex-col lg:items-stretch lg:justify-center lg:border-t-0 lg:border-l lg:border-dashed lg:pl-5 lg:pt-0">
                    <div><p className="muted text-xs">Total amount</p><p className="mt-1 text-xl font-bold text-secondary">{rupees(booking.totalAmount)}</p></div>
                    <div className="flex gap-2 lg:flex-col"><button className="button-secondary flex-1" onClick={() => showDetails(booking)}><Eye size={16} /> Details</button>{canCancel && <button className="button-danger flex-1" onClick={() => setPendingCancel(booking)}><XCircle size={16} /> Cancel</button>}</div>
                  </div>
                </div>
              </article>
            );
          })}
          {pagination.pages > 1 && <div className="flex items-center justify-center gap-4 pt-3"><button className="button-secondary" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => value - 1); }}><ChevronLeft size={16} />Previous</button><span className="text-sm">Page {page} of {pagination.pages}</span><button className="button-secondary" disabled={page >= pagination.pages} onClick={() => { setLoading(true); setPage((value) => value + 1); }}>Next<ChevronRight size={16} /></button></div>}
        </div>
      ) : <EmptyState title="No bookings found">Reservations you make will appear here.</EmptyState>}
      {pendingCancel && <ConfirmDialog title="Cancel this reservation?" danger cancelLabel="Keep reservation" confirmLabel={cancelLoading ? "Cancelling…" : "Cancel reservation"} onClose={() => !cancelLoading && setPendingCancel(null)} onConfirm={cancel}><div className="space-y-3"><p>Review the reservation before cancelling. The slot will be released for this time, while the ticket remains in your history.</p><div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="font-semibold">{pendingCancel.slotId?.parkingLotId?.name ?? "Parking reservation"} · {pendingCancel.slotId?.slotNumber ?? "Slot"}</p><p className="muted mt-1">{formatDateTime(pendingCancel.startTime)} – {formatDateTime(pendingCancel.endTime)}</p></div></div></ConfirmDialog>}
      {details && <ConfirmDialog title="Reservation details" confirmLabel="Done" onClose={() => setDetails(null)} onConfirm={() => setDetails(null)}><div className="space-y-3"><p><strong>Reference:</strong> {details._id}</p><p><strong>Location:</strong> {details.slotId?.parkingLotId?.name ?? "Historical location"}</p><p><strong>Slot:</strong> {details.slotId?.slotNumber ?? "Historical slot"}</p><p><strong>Vehicle:</strong> {details.vehicleNumber}</p><p><strong>Start:</strong> {formatDateTime(details.startTime)}</p><p><strong>End:</strong> {formatDateTime(details.endTime)}</p><p><strong>Amount:</strong> {rupees(details.totalAmount)}</p><p><strong>Status:</strong> {bookingGroup(details)}</p></div></ConfirmDialog>}
    </section>
  );
}

function BookingItem({ icon: Icon, label, value }) {
  return <div><p className="muted text-xs">{label}</p><p className="mt-1 flex items-center gap-1.5 font-semibold">{Icon && <Icon size={14} className="text-emerald-700" />}{value}</p></div>;
}
