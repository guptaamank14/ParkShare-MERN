import { ArrowUpRight, MapPin, ParkingCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { rupees } from "../../utils/booking.js";

export default function ParkingCard({ lot, search = "" }) {
  const params = new URLSearchParams(search);
  const query = params.toString();
  return (
    <article className="surface flex h-full flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-lg">
      <div className="flex items-center justify-between bg-slate-50 px-5 py-4">
        <span className="grid size-10 place-items-center rounded-xl bg-emerald-100 text-emerald-800"><ParkingCircle size={21} /></span>
        {Number.isInteger(lot.activeSlotCount) && (
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600">{lot.activeSlotCount} active slots</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-bold">{lot.name}</h3>
        <p className="muted mt-2 flex items-start gap-2 text-sm"><MapPin size={16} className="mt-0.5 shrink-0 text-emerald-700" />{lot.address}, {lot.city}</p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-6">
          <p><span className="text-xl font-bold">{rupees(lot.pricePerHour)}</span><span className="muted text-sm"> / hour</span></p>
          <Link className="button-primary" to={`/parking/${lot._id}${query ? `?${query}` : ""}`} aria-label={`View slots at ${lot.name}`}>
            View slots <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
