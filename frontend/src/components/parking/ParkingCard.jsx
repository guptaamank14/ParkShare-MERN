import { ArrowUpRight, MapPin, ParkingCircle } from "lucide-react";
import { Link } from "react-router-dom";
import parkingIllustration from "../../assets/parking-illustration.svg";
import { rupees } from "../../utils/booking.js";

export default function ParkingCard({ lot, search = "" }) {
  const params = new URLSearchParams(search);
  const query = params.toString();
  return (
    <article className="surface group flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-lg">
      <div className="relative flex h-32 items-center justify-between overflow-hidden border-b border-slate-100 bg-[#edf5f2] px-5 py-4">
        <img src={parkingIllustration} alt="" aria-hidden="true" className="absolute -right-2 -bottom-12 w-48 opacity-90 transition duration-300 group-hover:scale-105" />
        <span className="relative grid size-10 place-items-center rounded-xl bg-white text-emerald-800 shadow-sm"><ParkingCircle size={21} /></span>
        {Number.isInteger(lot.activeSlotCount) && (
          <span className="relative rounded-full border border-white/80 bg-white/95 px-3 py-1.5 text-xs font-bold text-emerald-900 shadow-sm">{lot.activeSlotCount} active {lot.activeSlotCount === 1 ? "slot" : "slots"}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-bold">{lot.name}</h3>
        <p className="muted mt-2 flex items-start gap-2 text-sm"><MapPin size={16} className="mt-0.5 shrink-0 text-emerald-700" />{lot.address}, {lot.city}</p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-6">
          <p><span className="text-xl font-bold text-secondary">{rupees(lot.pricePerHour)}</span><span className="muted text-sm"> / hour</span></p>
          <Link className="button-primary" to={`/parking/${lot._id}${query ? `?${query}` : ""}`} aria-label={`View slots at ${lot.name}`}>
            View slots <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
