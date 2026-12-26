import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ChevronDown, Menu, ParkingCircle, UserRound, X } from "lucide-react";
import useAuth from "../../hooks/useAuth.js";

const navClass = ({ isActive }) =>
  `relative rounded-lg px-3 py-2 text-sm font-semibold transition after:absolute after:right-3 after:bottom-1 after:left-3 after:h-0.5 after:rounded-full after:transition-transform ${isActive ? "text-emerald-800 after:scale-x-100 after:bg-emerald-600" : "text-slate-600 after:scale-x-0 after:bg-emerald-600 hover:bg-slate-50 hover:text-secondary hover:after:scale-x-100"}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  const signOut = () => {
    logout();
    setOpen(false);
    setProfileOpen(false);
    navigate("/", { replace: true });
  };
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="page-shell relative flex min-h-[72px] items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 font-bold tracking-tight text-secondary" onClick={close}>
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-700 text-white shadow-sm"><ParkingCircle size={21} /></span>
          <span className="text-lg">Park<span className="text-emerald-700">Share</span></span>
        </Link>
        <div className="md:hidden">
          <button className="grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-secondary shadow-sm transition hover:bg-slate-50" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="primary-navigation" onClick={() => setOpen(!open)}>
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
        <nav id="primary-navigation" className={`${open ? "absolute inset-x-0 top-full flex flex-col border-b border-slate-200 bg-white p-4 shadow-lg" : "hidden"} z-10 gap-1 rounded-b-2xl md:static md:flex md:flex-row md:items-center md:gap-2 md:border-0 md:bg-transparent md:p-0 md:shadow-none`}>
          <NavLink className={navClass} to="/" end onClick={close}>Home</NavLink>
          <NavLink className={navClass} to="/parking" onClick={close}>Explore Parking</NavLink>
          {user && <NavLink className={navClass} to="/dashboard" onClick={close}>Dashboard</NavLink>}
          {user && <NavLink className={navClass} to="/bookings/me" onClick={close}>My Bookings</NavLink>}
          {user?.role === "admin" && <NavLink className={navClass} to="/admin" onClick={close}>Admin Dashboard</NavLink>}
          {!user ? (
            <div className="flex flex-col gap-2 border-t pt-3 md:ml-2 md:flex-row md:border-0 md:pt-0">
              <Link className="button-secondary" to="/login" onClick={close}>Log in</Link>
              <Link className="button-primary" to="/register" onClick={close}>Create account</Link>
            </div>
          ) : (
            <div className="relative border-t pt-3 md:ml-2 md:border-0 md:pt-0">
              <button className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-secondary shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50 md:w-auto" aria-expanded={profileOpen} aria-haspopup="menu" onClick={() => setProfileOpen(!profileOpen)}><span className="grid size-7 place-items-center rounded-full bg-emerald-100 text-emerald-800"><UserRound size={15} /></span><span className="max-w-32 truncate">{user.name}</span><ChevronDown size={15} className={`transition-transform ${profileOpen ? "rotate-180" : ""}`} /></button>
              {profileOpen && <div role="menu" className="mt-2 min-w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl md:absolute md:top-full md:right-0">
                <div className="mb-1 border-b border-slate-100 px-3 py-3"><p className="truncate text-sm font-semibold">{user.name}</p><p className="muted mt-0.5 truncate text-xs">{user.email}</p><p className="mt-2 inline-flex rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold tracking-wide text-emerald-800 uppercase">{user.role}</p></div>
                <Link role="menuitem" className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-emerald-800" to="/bookings/me" onClick={() => { close(); setProfileOpen(false); }}>My bookings</Link>
                <button role="menuitem" className="w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-rose-700 transition hover:bg-rose-50" onClick={signOut}>Log out</button>
              </div>}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
