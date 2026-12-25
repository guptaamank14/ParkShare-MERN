import { motion } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, CarFront, Check, Clock3, MapPin } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import useAuth from "../hooks/useAuth.js";
import { parkingLotService } from "../services/parkingLotService.js";
import { DEFAULT_END_INPUT, DEFAULT_START_INPUT, durationLabel, formatDateTime, rupees, toLocalInputValue, validateBookingRange } from "../utils/booking.js";

export default function LotDetailsPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [lot, setLot] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [vehicleType, setVehicleType] = useState(searchParams.get("vehicleType") ?? "");
  const [startTime, setStartTime] = useState(searchParams.get("startTime") ? toLocalInputValue(new Date(searchParams.get("startTime"))) : DEFAULT_START_INPUT);
  const [endTime, setEndTime] = useState(searchParams.get("endTime") ? toLocalInputValue(new Date(searchParams.get("endTime"))) : DEFAULT_END_INPUT);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const rangeError = validateBookingRange(startTime, endTime);

  useEffect(() => {
    let active = true;
    parkingLotService.get(id).then((value) => { if (active) setLot(value); })
      .catch((reason) => { if (active) setError(reason); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!lot || rangeError) return undefined;
    let active = true;
    const params = { startTime: new Date(startTime).toISOString(), endTime: new Date(endTime).toISOString() };
    if (vehicleType) params.vehicleType = vehicleType;
    parkingLotService.availability(id, params)
      .then((value) => { if (active) setAvailability(value); })
      .catch((reason) => { if (active) { setAvailability(null); setError(reason); } })
      .finally(() => { if (active) setAvailabilityLoading(false); });
    return () => { active = false; };
  }, [id, lot, rangeError, startTime, endTime, vehicleType, refreshKey]);

  const changeParameter = (setter) => (event) => {
    setter(event.target.value);
    setSelectedSlot(null);
    setAvailability(null);
    setAvailabilityLoading(true);
    setError(null);
  };

  const selected = useMemo(() => availability?.parkingSlots?.find((slot) => slot.id === selectedSlot), [availability, selectedSlot]);
  const goToBooking = () => {
    if (!selected) return;
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    navigate("/booking/confirm", { state: { lot, slot: selected, startTime: new Date(startTime).toISOString(), endTime: new Date(endTime).toISOString(), estimatedTotalAmount: availability.estimatedTotalAmount } });
  };

  if (loading) return <LoadingState label="Loading parking location" rows={3} />;
  if (error && !lot) return <section className="page-shell section-space"><ErrorState error={error} onRetry={() => window.location.reload()} /></section>;
  if (!lot) return null;

  return (
    <section className="page-shell section-space">
      <Link to={`/parking${location.search}`} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-emerald-800"><ArrowLeft size={16} /> Back to parking</Link>
      <div className="surface overflow-hidden">
        <div className="bg-secondary px-6 py-8 text-white sm:px-9"><p className="text-sm font-semibold text-emerald-300">Parking location</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">{lot.name}</h1><p className="mt-3 flex items-center gap-2 text-slate-300"><MapPin size={17} />{lot.address}, {lot.city}</p>{lot.description && <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-200">{lot.description}</p>}<p className="mt-5 text-xl font-bold">{rupees(lot.pricePerHour)} <span className="text-sm font-normal text-slate-300">per hour</span></p></div>
        <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1fr_300px]">
          <div>
            <h2 className="text-xl font-bold">Choose your arrival time</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className="field-label">Vehicle type<select className="field" value={vehicleType} onChange={changeParameter(setVehicleType)}><option value="">All vehicle types</option><option value="car">Car</option><option value="bike">Bike</option><option value="suv">SUV</option></select></label>
              <label className="field-label">Start<input className="field" type="datetime-local" value={startTime} onChange={changeParameter(setStartTime)} /></label>
              <label className="field-label">End<input className="field" type="datetime-local" value={endTime} onChange={changeParameter(setEndTime)} /></label>
            </div>
            {rangeError && <p className="mt-3 text-sm text-rose-700" role="alert">{rangeError}</p>}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Select a parking slot</h2>{availability && <span className="muted text-sm">{availability.availableSlotCount} of {availability.totalMatchingSlots} available</span>}</div>
            <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600" aria-label="Parking slot legend"><span className="flex items-center gap-2"><i className="size-3 rounded-sm bg-emerald-500" />Available</span><span className="flex items-center gap-2"><i className="size-3 rounded-sm bg-slate-300" />Booked</span><span className="flex items-center gap-2"><i className="size-3 rounded-sm bg-blue-600" />Selected</span></div>
            <div className="mt-4 rounded-2xl border border-slate-200 bg-[#f7f9fb] p-3 sm:p-5">
              <div className="mb-3 flex items-center justify-between rounded-xl border border-emerald-100 bg-white px-3 py-2 text-xs font-bold tracking-wide text-emerald-800 uppercase"><span className="inline-flex items-center gap-1.5"><ArrowDown size={15} /> Entry</span><span className="text-[10px] font-semibold tracking-normal text-slate-500 normal-case">Parking layout</span><span className="inline-flex items-center gap-1.5">Exit <ArrowRight size={15} /></span></div>
              <div className="mb-3 flex items-center justify-center gap-3 rounded-lg bg-secondary px-3 py-2.5 text-xs font-semibold tracking-wider text-white uppercase"><span className="h-px flex-1 border-t border-dashed border-slate-400" /><span className="inline-flex items-center gap-2"><CarFront size={16} className="text-emerald-300" /> Driving lane</span><span className="h-px flex-1 border-t border-dashed border-slate-400" /></div>
              {availabilityLoading && !rangeError ? <div className="py-8"><LoadingState label="Checking slot availability" rows={2} /></div> : availability?.parkingSlots?.length && !rangeError ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{availability.parkingSlots.map((slot) => {
                const isSelected = selectedSlot === slot.id;
                return <motion.button key={slot.id} whileTap={slot.isAvailable ? { scale: .97 } : undefined} type="button" disabled={!slot.isAvailable} onClick={() => setSelectedSlot(isSelected ? null : slot.id)} aria-pressed={isSelected} aria-label={`${slot.slotNumber}, ${slot.vehicleType}, ${slot.isAvailable ? "available" : "booked"}`} className={`relative flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border-2 text-sm font-bold transition focus-visible:outline-offset-2 ${isSelected ? "border-blue-700 bg-blue-600 text-white shadow-md shadow-blue-900/15" : slot.isAvailable ? "border-emerald-200 bg-white text-emerald-900 hover:border-emerald-500 hover:bg-emerald-50" : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"}`}><CarFront size={21} /><span>{slot.slotNumber}</span><span className="text-[11px] font-medium capitalize">{slot.vehicleType} · {isSelected ? "Selected" : slot.isAvailable ? "Available" : "Booked"}</span></motion.button>;
              })}</div> : <p className="muted py-8 text-center text-sm">{rangeError ? "Set a valid time range to check availability." : "No active slots match this vehicle type and time."}</p>}
            </div>
            <button type="button" className="button-secondary mt-4" onClick={() => { setAvailabilityLoading(true); setAvailability(null); setRefreshKey((key) => key + 1); }} disabled={availabilityLoading || Boolean(rangeError)}><Clock3 size={16} /> Refresh availability</button>
          </div>
          <aside className="surface h-fit p-5 lg:sticky lg:top-24">
            <h2 className="text-lg font-bold">Reservation estimate</h2>
            <div className="mt-5 space-y-4 text-sm"><div><p className="muted">Selected slot</p><p className="mt-1 font-semibold">{selected ? `${selected.slotNumber} · ${selected.vehicleType}` : "Choose an available slot"}</p></div><div><p className="muted">Duration</p><p className="mt-1 font-semibold">{rangeError ? "—" : durationLabel(startTime, endTime)}</p></div><div><p className="muted">Arrival</p><p className="mt-1 font-semibold">{rangeError ? "—" : formatDateTime(new Date(startTime))}</p></div><div className="border-t border-slate-200 pt-4"><p className="muted">Estimated total</p><p className="mt-1 text-2xl font-bold">{availability ? rupees(availability.estimatedTotalAmount) : "—"}</p></div></div>
            <button className="button-primary mt-5 w-full" type="button" disabled={!selected || Boolean(rangeError)} onClick={goToBooking}><Check size={17} /> Continue to booking</button><p className="muted mt-3 text-xs leading-5">Your final charge is calculated by the server from the parking location’s hourly price.</p>
          </aside>
        </div>
      </div>
      {error && lot && <div className="mt-5"><ErrorState error={error} onRetry={() => { setError(null); setAvailabilityLoading(true); setRefreshKey((key) => key + 1); }} /></div>}
    </section>
  );
}
