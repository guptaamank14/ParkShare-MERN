import { ArrowLeft, Edit3, ParkingSquare, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link, useParams } from "react-router-dom";
import AdminShell from "../../components/layout/AdminShell.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import { getApiMessage } from "../../services/api.js";
import { parkingLotService } from "../../services/parkingLotService.js";
import { parkingSlotService } from "../../services/parkingSlotService.js";

const blank = { slotNumber: "", vehicleType: "car" };

export default function AdminSlotsPage() {
  const { id } = useParams();
  const [lot, setLot] = useState(null);
  const [slots, setSlots] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [deactivating, setDeactivating] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [location, activeSlots] = await Promise.all([
        parkingLotService.get(id),
        parkingLotService.slots(id),
      ]);
      setLot(location);
      setSlots(activeSlots ?? []);
    } catch (reason) { setError(reason); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => {
    let active = true;
    Promise.all([parkingLotService.get(id), parkingLotService.slots(id)])
      .then(([location, activeSlots]) => { if (active) { setLot(location); setSlots(activeSlots ?? []); } })
      .catch((reason) => { if (active) setError(reason); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  const reset = () => { setForm(blank); setEditing(null); };
  const edit = (slot) => { setEditing(slot); setForm({ slotNumber: slot.slotNumber, vehicleType: slot.vehicleType }); };
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) await parkingSlotService.update(editing._id, form);
      else await parkingSlotService.create(id, form);
      toast.success(editing ? "Parking slot updated." : "Parking slot added.");
      reset();
      load();
    } catch (reason) { toast.error(getApiMessage(reason, "Unable to save this slot.")); }
    finally { setSaving(false); }
  };
  const deactivate = async () => {
    if (!deactivating) return;
    try {
      await parkingSlotService.deactivate(deactivating._id);
      toast.success("Parking slot deactivated.");
      setDeactivating(null);
      load();
    } catch (reason) { toast.error(getApiMessage(reason, "Unable to deactivate this slot.")); }
  };

  return (
    <AdminShell title="Manage parking slots">
      <Link to="/admin/lots" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowLeft size={16} /> Parking lots</Link>
      {loading ? <LoadingState label="Loading parking slots" rows={3} /> : error ? <ErrorState error={error} onRetry={load} /> : <>
        <div className="surface mb-5 p-5"><p className="text-sm font-semibold text-emerald-700">Location</p><h2 className="mt-1 text-xl font-bold">{lot?.name}</h2><p className="muted mt-1 text-sm">{lot?.address}, {lot?.city}</p></div>
        <form className="surface mb-6 p-5" onSubmit={submit}>
          <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold">{editing ? <Edit3 size={17} /> : <Plus size={18} />}{editing ? "Edit slot" : "Add a slot"}</h2>{editing && <button type="button" className="button-secondary" onClick={reset}>Cancel</button>}</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field-label">Slot number<input className="field uppercase" required value={form.slotNumber} name="slotNumber" onChange={change} /></label>
            <label className="field-label">Vehicle type<select className="field" value={form.vehicleType} name="vehicleType" onChange={change}><option value="car">Car</option><option value="bike">Bike</option><option value="suv">SUV</option></select></label>
          </div>
          <button className="button-primary mt-4" disabled={saving}>{saving ? "Saving…" : editing ? "Save slot" : "Add slot"}</button>
        </form>
        <h2 className="mb-3 text-lg font-bold">Active slots</h2>
        {slots.length ? <div className="grid gap-3 sm:grid-cols-2">{slots.map((slot) => <article key={slot._id} className="surface flex items-center justify-between gap-3 p-4 transition hover:border-emerald-200"><div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><ParkingSquare size={19} /></span><div><h3 className="font-bold">{slot.slotNumber}</h3><p className="muted text-sm capitalize">{slot.vehicleType} parking</p></div></div><div className="flex gap-2"><button className="button-secondary px-3" aria-label={`Edit ${slot.slotNumber}`} onClick={() => edit(slot)}><Edit3 size={16} /></button><button className="button-danger px-3" onClick={() => setDeactivating(slot)}>Deactivate</button></div></article>)}</div> : <EmptyState title="No active slots">Add a slot for this location to make it reservable.</EmptyState>}
      </>}
      {deactivating && <ConfirmDialog title={`Deactivate slot ${deactivating.slotNumber}?`} danger confirmLabel="Deactivate slot" onClose={() => setDeactivating(null)} onConfirm={deactivate}>The API will block deactivation when current or future confirmed bookings exist.</ConfirmDialog>}
    </AdminShell>
  );
}
