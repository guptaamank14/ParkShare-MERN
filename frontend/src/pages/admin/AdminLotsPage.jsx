import { Edit3, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import AdminShell from "../../components/layout/AdminShell.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import LoadingState from "../../components/common/LoadingState.jsx";
import { getApiMessage } from "../../services/api.js";
import { parkingLotService } from "../../services/parkingLotService.js";

const blank = { name: "", address: "", city: "", pricePerHour: "", description: "" };

export default function AdminLotsPage() {
  const [lots, setLots] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [deactivating, setDeactivating] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    parkingLotService.list({ page: 1, limit: 50 })
      .then((result) => setLots(result.parkingLots ?? []))
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    let active = true;
    parkingLotService.list({ page: 1, limit: 50 })
      .then((result) => { if (active) setLots(result.parkingLots ?? []); })
      .catch((reason) => { if (active) setError(reason); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const edit = (lot) => {
    setEditing(lot);
    setForm({ name: lot.name, address: lot.address, city: lot.city, pricePerHour: String(lot.pricePerHour), description: lot.description ?? "" });
  };
  const reset = () => { setEditing(null); setForm(blank); };
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, pricePerHour: Number(form.pricePerHour) };
      if (editing) await parkingLotService.update(editing._id, payload);
      else await parkingLotService.create(payload);
      toast.success(editing ? "Parking location updated." : "Parking location created.");
      reset();
      load();
    } catch (reason) {
      toast.error(getApiMessage(reason, "Unable to save this parking location."));
    } finally { setSaving(false); }
  };
  const deactivate = async () => {
    if (!deactivating) return;
    try {
      await parkingLotService.deactivate(deactivating._id);
      toast.success("Parking location deactivated.");
      setDeactivating(null);
      load();
    } catch (reason) {
      toast.error(getApiMessage(reason, "Unable to deactivate this location."));
    }
  };
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  return (
    <AdminShell title="Manage parking lots">
      <form className="surface mb-6 p-5" onSubmit={submit}>
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-bold">{editing ? <Edit3 size={18} /> : <Plus size={19} />}{editing ? "Edit location" : "Add a location"}</h2>{editing && <button className="button-secondary" type="button" onClick={reset}>Cancel edit</button>}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><input className="field" name="name" minLength="2" required value={form.name} onChange={change} /></Field>
          <Field label="City"><input className="field" name="city" required value={form.city} onChange={change} /></Field>
          <Field label="Address"><input className="field" name="address" required value={form.address} onChange={change} /></Field>
          <Field label="Hourly price (₹)"><input className="field" name="pricePerHour" type="number" min="0" step="0.01" required value={form.pricePerHour} onChange={change} /></Field>
          <Field label="Description"><input className="field" name="description" value={form.description} onChange={change} /></Field>
        </div>
        <button className="button-primary mt-4" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create location"}</button>
      </form>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Active locations</h2><button className="button-secondary" aria-label="Refresh locations" onClick={load}><RotateCcw size={16} /> Refresh</button></div>
      {loading ? <LoadingState rows={3} label="Loading locations" /> : error ? <ErrorState error={error} onRetry={load} /> : lots.length ? (
        <div className="space-y-3">{lots.map((lot) => <article key={lot._id} className="surface flex flex-col justify-between gap-4 p-4 transition hover:border-emerald-200 sm:flex-row sm:items-center sm:p-5"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{lot.name}</h3><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">{lot.activeSlotCount ?? 0} active {(lot.activeSlotCount ?? 0) === 1 ? "slot" : "slots"}</span></div><p className="muted mt-1.5 text-sm">{lot.address}, {lot.city}</p><p className="mt-2 text-sm font-bold text-secondary">₹{lot.pricePerHour}<span className="muted font-normal"> / hour</span></p></div><div className="flex flex-wrap gap-2"><Link className="button-secondary" to={`/admin/lots/${lot._id}/slots`}>Manage slots</Link><button className="button-secondary" onClick={() => edit(lot)}><Edit3 size={15} /> Edit</button><button className="button-danger" onClick={() => setDeactivating(lot)}>Deactivate</button></div></article>)}</div>
      ) : <EmptyState title="No active locations">Create a parking location to start managing spaces.</EmptyState>}
      {deactivating && <ConfirmDialog title="Deactivate this parking location?" danger confirmLabel="Deactivate location" onClose={() => setDeactivating(null)} onConfirm={deactivate}>The API will refuse if current or future confirmed bookings exist. Historical booking data is preserved.</ConfirmDialog>}
    </AdminShell>
  );
}

function Field({ label, children }) { return <label className="field-label">{label}{children}</label>; }
