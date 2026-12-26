import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CarFront,
  CircleDashed,
  Clock3,
  MapPin,
  RotateCcw,
  Ticket,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import useAuth from "../hooks/useAuth.js";
import { bookingService } from "../services/bookingService.js";
import { durationLabel, formatDateTime, rupees } from "../utils/booking.js";

const pageLimit = 50;

const bookingPlace = (booking) => {
  const slot = booking.slotId && typeof booking.slotId === "object" ? booking.slotId : null;
  const lot = slot?.parkingLotId && typeof slot.parkingLotId === "object" ? slot.parkingLotId : null;
  return { slot, lot };
};

export default function UserDashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const fetchDashboard = async () => {
      try {
        const [allResult, completedResult, cancelledResult, confirmedFirstPage] = await Promise.all([
          bookingService.mine({ page: 1, limit: 5, status: "all" }),
          bookingService.mine({ page: 1, limit: 1, status: "completed" }),
          bookingService.mine({ page: 1, limit: 1, status: "cancelled" }),
          bookingService.mine({ page: 1, limit: pageLimit, status: "confirmed" }),
        ]);

        const now = Date.now();
        let upcomingCount = 0;
        let nextBooking = null;
        const inspectConfirmed = (bookings) => {
          for (const booking of bookings) {
            const startTime = new Date(booking.startTime).getTime();
            if (startTime > now) {
              upcomingCount += 1;
              if (!nextBooking || startTime < new Date(nextBooking.startTime).getTime()) {
                nextBooking = booking;
              }
            }
          }
        };

        inspectConfirmed(confirmedFirstPage.bookings ?? []);
        const totalPages = confirmedFirstPage.pagination?.pages ?? 1;
        for (let page = 2; page <= totalPages; page += 1) {
          const pageResult = await bookingService.mine({ page, limit: pageLimit, status: "confirmed" });
          inspectConfirmed(pageResult.bookings ?? []);
        }

        if (active) {
          setDashboard({
            total: allResult.pagination.total,
            completed: completedResult.pagination.total,
            cancelled: cancelledResult.pagination.total,
            upcoming: upcomingCount,
            nextBooking,
            recent: allResult.bookings ?? [],
          });
          setError(null);
        }
      } catch (reason) {
        if (active) setError(reason);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchDashboard();
    return () => { active = false; };
  }, [reloadKey]);

  const retry = () => {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  };
  const hasBookings = dashboard?.total > 0;

  return (
    <section className="page-shell section-space">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold tracking-wide text-emerald-700 uppercase">Your ParkShare</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Welcome, {user?.name?.split(" ")[0] ?? "back"}</h1>
          <p className="muted mt-2">Your parking plans and reservation history, all in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="button-primary" to="/parking">Find parking <ArrowRight size={16} /></Link>
          <Link className="button-secondary" to="/bookings/me">My bookings</Link>
        </div>
      </header>

      {loading ? <LoadingState label="Loading your dashboard" rows={4} /> : error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : !hasBookings ? (
        <EmptyState title="Your dashboard is ready for your first booking">
          <span className="block">When you reserve a space, your upcoming plans and booking history will appear here.</span>
          <Link className="button-primary mt-5" to="/parking">Find parking <ArrowRight size={16} /></Link>
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Ticket} label="Total bookings" value={dashboard.total} tone="navy" />
            <StatCard icon={Clock3} label="Upcoming bookings" value={dashboard.upcoming} tone="blue" />
            <StatCard icon={CircleDashed} label="Completed bookings" value={dashboard.completed} tone="green" />
            <StatCard icon={XCircle} label="Cancelled bookings" value={dashboard.cancelled} tone="rose" />
          </div>

          {dashboard.nextBooking && <section className="mt-7">
            <div className="mb-3 flex items-center gap-2"><CalendarClock size={18} className="text-emerald-700" /><h2 className="text-xl font-bold">Your next reservation</h2></div>
            <NextBooking booking={dashboard.nextBooking} />
          </section>}

          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-sm font-bold tracking-wide text-emerald-700 uppercase">Recent activity</p><h2 className="mt-1 text-xl font-bold">Booking history</h2></div>
              <div className="flex gap-2">
                <button className="button-secondary" type="button" onClick={retry} disabled={loading}><RotateCcw size={15} /> Refresh</button>
                <Link className="button-secondary" to="/bookings/me">View all <ArrowRight size={15} /></Link>
              </div>
            </div>
            {dashboard.recent.length ? <div className="space-y-3">{dashboard.recent.map((booking, index) => <RecentBooking key={booking._id} booking={booking} index={index} />)}</div> : <EmptyState title="No recent reservations">Find parking to plan your next trip.</EmptyState>}
          </section>
        </>
      )}
    </section>
  );
}

function StatCard({ icon: Icon, label, value, tone }) {
  const tones = {
    navy: "bg-slate-100 text-secondary",
    blue: "bg-blue-50 text-blue-800",
    green: "bg-emerald-50 text-emerald-800",
    rose: "bg-rose-50 text-rose-800",
  };
  return (
    <motion.article initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="surface flex items-center gap-4 p-4 sm:p-5">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`}><Icon size={20} /></span>
      <div><p className="muted text-sm font-medium">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div>
    </motion.article>
  );
}

function NextBooking({ booking }) {
  const { slot, lot } = bookingPlace(booking);
  return (
    <article className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 px-5 py-3">
        <p className="inline-flex items-center gap-2 text-sm font-bold text-emerald-900"><BadgeCheck size={17} /> Confirmed reservation</p>
        <p className="text-sm font-bold text-secondary">{rupees(booking.totalAmount)}</p>
      </div>
      <div className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Detail icon={MapPin} label="Parking location" value={lot?.name ?? "Location details unavailable"} />
        <Detail icon={CalendarClock} label="Arrival" value={formatDateTime(booking.startTime)} />
        <Detail icon={CarFront} label="Slot and vehicle" value={slot ? `${slot.slotNumber} · ${slot.vehicleType}` : booking.vehicleNumber} />
        <Detail icon={Clock3} label="Duration" value={durationLabel(booking.startTime, booking.endTime)} />
      </div>
      {lot && <p className="muted border-t border-slate-100 px-5 py-3 text-sm">{lot.address}, {lot.city}</p>}
    </article>
  );
}

function RecentBooking({ booking, index }) {
  const { slot, lot } = bookingPlace(booking);
  const effectiveStatus = booking.status;
  const statusStyles = {
    confirmed: "bg-blue-50 text-blue-800",
    completed: "bg-slate-100 text-slate-700",
    cancelled: "bg-rose-50 text-rose-800",
  };
  return (
    <motion.article initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .04 }} className="surface flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-emerald-800"><Ticket size={18} /></span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{lot?.name ?? "Parking reservation"}</p>
          <p className="muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"><span>{formatDateTime(booking.startTime)}</span><span>·</span><span>{slot?.slotNumber ?? booking.vehicleNumber}</span></p>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-3">
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusStyles[effectiveStatus] ?? "bg-slate-100 text-slate-700"}`}>{effectiveStatus}</span>
        <span className="text-sm font-bold">{rupees(booking.totalAmount)}</span>
      </div>
    </motion.article>
  );
}

function Detail({ icon: Icon, label, value }) {
  return <div className="min-w-0"><p className="muted flex items-center gap-1.5 text-xs"><Icon size={14} className="text-emerald-700" />{label}</p><p className="mt-1.5 break-words text-sm font-semibold">{value}</p></div>;
}
