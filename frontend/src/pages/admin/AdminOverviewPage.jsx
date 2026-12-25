import { ArrowRight, Building2, ClipboardList, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ErrorState from "../../components/common/ErrorState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import AdminShell from "../../components/layout/AdminShell.jsx";
import { bookingService } from "../../services/bookingService.js";
import { parkingLotService } from "../../services/parkingLotService.js";

export default function AdminOverviewPage() {
  const [metrics, setMetrics] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const loadMetrics = useCallback(() => Promise.all([
      parkingLotService.list({ page: 1, limit: 1 }),
      bookingService.list({ page: 1, limit: 1 }),
    ]).then(([lots, bookings]) => setMetrics({
      locations: lots.pagination?.total ?? 0,
      bookings: bookings.pagination?.total ?? 0,
    })).catch(setError).finally(() => setLoading(false)), []);
  useEffect(() => { loadMetrics(); }, [loadMetrics]);
  const refresh = () => {
    setLoading(true);
    setError(null);
    loadMetrics();
  };

  return (
    <AdminShell title="Admin overview">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-semibold text-slate-600">Live operational totals</p><p className="muted mt-1 text-xs">Counts are provided by the API pagination totals.</p></div><button className="button-secondary" type="button" onClick={refresh} disabled={loading}><RotateCcw size={15} className={loading ? "animate-spin" : ""} /> Refresh</button></div>
      {loading ? <LoadingState label="Loading admin totals" rows={2} /> : error ? <ErrorState error={error} onRetry={loadMetrics} /> : <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <MetricCard icon={Building2} label="Active parking locations" value={metrics.locations} detail="Locations listed by the parking API" />
        <MetricCard icon={ClipboardList} label="Bookings on record" value={metrics.bookings} detail="All booking records returned by the admin API" />
      </div>}
      <div className="grid gap-4 md:grid-cols-2">
        <AdminLink to="/admin/lots" icon={Building2} title="Manage parking locations" detail="Create, update and deactivate locations, then manage their active slots." />
        <AdminLink to="/admin/bookings" icon={ClipboardList} title="Review reservations" detail="Browse booking records, filter by status and cancel eligible future reservations." />
      </div>
    </AdminShell>
  );
}

function MetricCard({ icon: Icon, label, value, detail }) {
  return <article className="surface flex items-start gap-4 p-5"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Icon size={20} /></span><div className="min-w-0"><p className="muted text-sm font-medium">{label}</p><p className="mt-1 text-3xl font-bold tracking-tight text-secondary">{value}</p><p className="muted mt-1 text-xs">{detail}</p></div></article>;
}

function AdminLink({ to, icon: Icon, title, detail }) {
  return <Link className="surface group p-5 transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg" to={to}><span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Icon size={20} /></span><h2 className="mt-4 font-bold">{title}<ArrowRight size={16} className="ml-1 inline transition group-hover:translate-x-1" /></h2><p className="muted mt-2 text-sm leading-6">{detail}</p></Link>;
}
