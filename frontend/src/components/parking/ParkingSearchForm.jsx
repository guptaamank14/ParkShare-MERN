import { Search } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DEFAULT_END_INPUT, DEFAULT_START_INPUT, toLocalInputValue } from "../../utils/booking.js";

export default function ParkingSearchForm({ initial = {}, compact = false }) {
  const navigate = useNavigate();
  const [values, setValues] = useState({
    city: initial.city ?? "",
    startTime: initial.startTime ? toLocalInputValue(new Date(initial.startTime)) : DEFAULT_START_INPUT,
    endTime: initial.endTime ? toLocalInputValue(new Date(initial.endTime)) : DEFAULT_END_INPUT,
    vehicleType: initial.vehicleType ?? "",
  });
  const update = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (values.city.trim()) params.set("city", values.city.trim());
    if (values.startTime) params.set("startTime", new Date(values.startTime).toISOString());
    if (values.endTime) params.set("endTime", new Date(values.endTime).toISOString());
    if (values.vehicleType) params.set("vehicleType", values.vehicleType);
    navigate(`/parking?${params.toString()}`);
  };

  return (
    <form className={`surface grid gap-3 p-4 sm:p-5 ${compact ? "sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto]" : "sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto]"}`} onSubmit={submit}>
      <label className="field-label min-w-0">City<input className="field min-w-0" name="city" value={values.city} onChange={update} placeholder="City for parking" autoComplete="address-level2" /></label>
      <label className="field-label">Start time<input className="field" type="datetime-local" name="startTime" value={values.startTime} onChange={update} required /></label>
      <label className="field-label">End time<input className="field" type="datetime-local" name="endTime" value={values.endTime} onChange={update} required /></label>
      <label className="field-label">Vehicle type<select className="field" name="vehicleType" value={values.vehicleType} onChange={update}><option value="">Any vehicle</option><option value="car">Car</option><option value="bike">Bike</option><option value="suv">SUV</option></select></label>
      <button className="button-primary self-end" type="submit"><Search size={17} /> Find parking</button>
    </form>
  );
}
