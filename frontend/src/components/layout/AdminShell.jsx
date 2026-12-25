import { Building2, ClipboardList, LayoutDashboard, ParkingSquare } from "lucide-react";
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
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="surface flex gap-2 overflow-x-auto p-2 lg:h-fit lg:flex-col" aria-label="Admin navigation">
          {links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${isActive ? "bg-emerald-50 text-emerald-800" : "text-slate-600 hover:bg-slate-50"}`}><Icon size={17} />{label}</NavLink>)}
          <span className="hidden border-t border-slate-100 pt-2 text-xs text-slate-400 lg:flex lg:items-center lg:gap-2"><ParkingSquare size={15} /> Slot tools are inside each lot</span>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}
