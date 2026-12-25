import { Building2, ClipboardList, LayoutDashboard, ParkingSquare, ShieldCheck } from "lucide-react";
import { NavLink } from "react-router-dom";

const links = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/lots", label: "Parking lots", icon: Building2 },
  { to: "/admin/bookings", label: "Bookings", icon: ClipboardList },
];

export default function AdminShell({ title, children }) {
  return (
    <section className="page-shell section-space">
      <header className="mb-6">
        <p className="text-sm font-bold tracking-wide text-emerald-700 uppercase">ParkShare administration</p>
        <h1 className="mt-2 text-3xl font-bold">{title}</h1>
      </header>
      <div className="grid gap-5 lg:grid-cols-[236px_1fr] lg:gap-7">
        <nav className="surface h-fit overflow-hidden p-2" aria-label="Admin navigation">
          <div className="hidden items-center gap-2 border-b border-slate-100 px-3 py-3 text-xs font-bold tracking-wider text-slate-400 uppercase lg:flex"><ShieldCheck size={15} className="text-emerald-700" /> Workspace</div>
          <div className="flex gap-1 overflow-x-auto lg:flex-col lg:pt-2">
            {links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-semibold transition ${isActive ? "bg-emerald-50 text-emerald-900 shadow-sm" : "text-slate-600 hover:bg-slate-50 hover:text-secondary"}`}><Icon size={17} className="shrink-0" />{label}</NavLink>)}
          </div>
          <span className="mt-2 hidden items-center gap-2 border-t border-slate-100 px-3 pt-3 text-xs leading-5 text-slate-400 lg:flex"><ParkingSquare size={15} className="shrink-0" /> Slot tools are inside each lot</span>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}
