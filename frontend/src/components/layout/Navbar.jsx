import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ChevronDown, Menu, ParkingCircle, UserRound, X } from "lucide-react";
import useAuth from "../../hooks/useAuth.js";

const navClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? "bg-emerald-50 text-emerald-800" : "text-slate-600 hover:bg-slate-100 hover:text-secondary"}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  const signOut = () => {
    logout();
    setOpen(false);
    setProfileOpen(false);
    navigate("/");
  };
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="page-shell flex min-h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 font-bold tracking-tight text-secondary" onClick={close}>
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-700 text-white"><ParkingCircle size={21} /></span>
          <span className="text-lg">Park<span className="text-emerald-700">Share</span></span>
        </Link>
        <button className="button-secondary px-3 md:hidden" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={19} /> : <Menu size={19} />}
        </button>
        <nav className={`${open ? "absolute inset-x-0 top-full flex flex-col border-b bg-white p-4 shadow-lg" : "hidden"} gap-1 md:static md:flex md:flex-row md:items-center md:border-0 md:bg-transparent md:p-0 md:shadow-none`}>
          <NavLink className={navClass} to="/parking" onClick={close}>Explore Parking</NavLink>
          {user && <NavLink className={navClass} to="/bookings/me" onClick={close}>My Bookings</NavLink>}
          {user?.role === "admin" && <NavLink className={navClass} to="/admin" onClick={close}>Admin Dashboard</NavLink>}
          {!user ? (
            <div className="flex flex-col gap-2 border-t pt-3 md:ml-2 md:flex-row md:border-0 md:pt-0">
              <Link className="button-secondary" to="/login" onClick={close}>Log in</Link>
              <Link className="button-primary" to="/register" onClick={close}>Create account</Link>
            </div>
          ) : (
            <div className="relative border-t pt-3 md:ml-2 md:border-0 md:pt-0">
              <button className="button-secondary w-full md:w-auto" aria-expanded={profileOpen} aria-haspopup="menu" onClick={() => setProfileOpen(!profileOpen)}><UserRound size={16} />{user.name}<ChevronDown size={15} /></button>
              {profileOpen && <div role="menu" className="mt-2 min-w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg md:absolute md:top-full md:right-0">
                <div className="border-b border-slate-100 px-3 py-2"><p className="truncate text-sm font-semibold">{user.name}</p><p className="muted truncate text-xs">{user.email}</p><p className="mt-1 text-[11px] font-semibold tracking-wide text-emerald-800 uppercase">{user.role}</p></div>
                <Link role="menuitem" className="block rounded-lg px-3 py-2 text-sm hover:bg-slate-50" to="/bookings/me" onClick={() => { close(); setProfileOpen(false); }}>My bookings</Link>
                <button role="menuitem" className="w-full rounded-lg px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50" onClick={signOut}>Log out</button>
              </div>}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
