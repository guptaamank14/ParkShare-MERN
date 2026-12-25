import { ArrowLeft, CheckCircle2, Printer } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { bookingService } from "../services/bookingService.js";
import { getApiMessage } from "../services/api.js";
import { durationLabel, formatDateTime, rupees } from "../utils/booking.js";

export default function BookingConfirmationPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(null);

  if (!state?.lot || !state?.slot || !state?.startTime || !state?.endTime) {
    return <section className="page-shell section-space"><h1 className="text-2xl font-bold">Reservation details are missing</h1><p className="muted mt-2">Choose a parking location and slot to continue.</p><Link className="button-primary mt-5" to="/parking">Explore parking</Link></section>;
  }

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const created = await bookingService.create({
        slotId: state.slot.id,
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        startTime: state.startTime,
        endTime: state.endTime,
      });
      setBooking(created);
      toast.success("Your parking reservation is confirmed.");
    } catch (reason) {
      const message = getApiMessage(reason, "Unable to confirm this reservation.");
      setError(message);
      if (reason.response?.status === 409) {
        toast.error("That slot was just reserved. Please choose another available slot.");
        const params = new URLSearchParams({
          startTime: state.startTime,
          endTime: state.endTime,
          vehicleType: state.slot.vehicleType,
        });
        navigate(`/parking/${state.lot._id}?${params.toString()}`, { replace: true });
      } else {
        toast.error(message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (booking) {
    return (
      <section className="page-shell section-space">
        <div className="mx-auto max-w-2xl">
          <div className="mb-6 text-center"><CheckCircle2 className="mx-auto text-emerald-700" size={42} /><h1 className="mt-3 text-3xl font-bold">Reservation confirmed</h1><p className="muted mt-2">Keep this ticket handy for your arrival.</p></div>
          <article className="surface overflow-hidden">
            <header className="flex items-center justify-between bg-secondary px-6 py-5 text-white"><div><p className="text-xs tracking-widest text-emerald-300 uppercase">Digital parking ticket</p><h2 className="mt-1 text-xl font-bold">{state.lot.name}</h2></div><span className="rounded-full bg-emerald-700 px-3 py-1 text-xs font-semibold">Confirmed</span></header>
            <div className="grid gap-5 p-6 sm:grid-cols-2">
              <TicketField label="Booking reference" value={booking._id} />
              <TicketField label="Parking slot" value={`${state.slot.slotNumber} · ${state.slot.vehicleType}`} />
              <TicketField label="Vehicle registration" value={booking.vehicleNumber} />
              <TicketField label="Location" value={`${state.lot.address}, ${state.lot.city}`} />
              <TicketField label="Arrival" value={formatDateTime(booking.startTime)} />
              <TicketField label="Departure" value={formatDateTime(booking.endTime)} />
              <TicketField label="Duration" value={durationLabel(booking.startTime, booking.endTime)} />
              <TicketField label="Amount" value={rupees(booking.totalAmount)} emphasis />
            </div>
          </article>
          <div className="mt-5 flex flex-wrap justify-center gap-3 print:hidden"><button className="button-secondary" onClick={() => window.print()}><Printer size={16} /> Print ticket</button><Link className="button-primary" to="/bookings/me">View my bookings</Link></div>
        </div>
      </section>
    );
  }

  return (
    <section className="page-shell section-space">
      <Link to={`/parking/${state.lot._id}`} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowLeft size={16} /> Back to slot selection</Link>
      <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1fr_330px]">
        <form className="surface p-6 sm:p-8" onSubmit={submit}>
          <p className="text-sm font-bold text-emerald-700">Final step</p><h1 className="mt-2 text-2xl font-bold">Confirm your reservation</h1><p className="muted mt-2 text-sm">Your amount is calculated by ParkShare when the booking is saved.</p>
          <label className="field-label mt-7">Vehicle registration number<input className="field uppercase" value={vehicleNumber} onChange={(event) => setVehicleNumber(event.target.value.toUpperCase())} placeholder="PB08AB1234" autoComplete="off" pattern="[A-Za-z]{2}[0-9]{2}[A-Za-z]{1,2}[0-9]{4}" required /></label>
          {error && <p className="mt-3 text-sm text-rose-700" role="alert">{error}</p>}
          <button className="button-primary mt-6 w-full" disabled={loading}>{loading ? "Confirming…" : "Confirm reservation"}</button>
        </form>
        <aside className="surface h-fit p-6"><h2 className="text-lg font-bold">Reservation summary</h2><dl className="mt-5 space-y-4 text-sm"><TicketField label="Parking location" value={state.lot.name} /><TicketField label="Address" value={`${state.lot.address}, ${state.lot.city}`} /><TicketField label="Slot" value={`${state.slot.slotNumber} · ${state.slot.vehicleType}`} /><TicketField label="Start" value={formatDateTime(state.startTime)} /><TicketField label="End" value={formatDateTime(state.endTime)} /><TicketField label="Duration" value={durationLabel(state.startTime, state.endTime)} /><TicketField label="Estimated total" value={rupees(state.estimatedTotalAmount)} emphasis /></dl></aside>
      </div>
    </section>
  );
}

function TicketField({ label, value, emphasis = false }) {
  return <div><dt className="muted text-xs">{label}</dt><dd className={`mt-1 break-words ${emphasis ? "text-lg font-bold" : "font-semibold"}`}>{value}</dd></div>;
}
