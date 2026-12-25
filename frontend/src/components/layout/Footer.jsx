import { Link } from "react-router-dom";
import { MapPin, ParkingCircle } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="page-shell flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between">
        <Link className="flex items-center gap-2 font-bold text-secondary" to="/"><ParkingCircle size={20} className="text-emerald-700" /> ParkShare</Link>
        <p className="muted text-sm">Find your place before you arrive.</p>
        <nav className="flex flex-wrap gap-4 text-sm text-slate-600" aria-label="Footer">
          <Link className="hover:text-emerald-700" to="/parking"><MapPin size={15} className="mr-1 inline" />Explore parking</Link>
          <Link className="hover:text-emerald-700" to="/bookings/me">My bookings</Link>
        </nav>
      </div>
    </footer>
  );
}
