import { ArrowRight, Building2, ClipboardList } from "lucide-react";
import { Link } from "react-router-dom";
import AdminShell from "../../components/layout/AdminShell.jsx";

export default function AdminOverviewPage() {
  return (
    <AdminShell title="Admin overview">
      <div className="mb-5 rounded-2xl border border-emerald-100 bg-emerald-50 p-5 text-sm leading-6 text-emerald-950">
        Manage the locations and reservations in ParkShare. The current API does not expose global dashboard metrics, so this view links directly to the live management data without presenting partial totals as platform-wide statistics.
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <AdminLink to="/admin/lots" icon={Building2} title="Manage parking locations" detail="Create, update and deactivate locations, then manage their active slots." />
        <AdminLink to="/admin/bookings" icon={ClipboardList} title="Review reservations" detail="Browse booking records, filter by status and cancel eligible future reservations." />
      </div>
    </AdminShell>
  );
}

function AdminLink({ to, icon: Icon, title, detail }) {
  return <Link className="surface group p-5 transition hover:-translate-y-0.5 hover:shadow-lg" to={to}><span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Icon size={20} /></span><h2 className="mt-4 font-bold">{title}<ArrowRight size={16} className="ml-1 inline transition group-hover:translate-x-1" /></h2><p className="muted mt-2 text-sm leading-6">{detail}</p></Link>;
}
