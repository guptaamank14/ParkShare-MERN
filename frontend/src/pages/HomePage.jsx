import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Clock3, MapPin, ParkingCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import illustration from "../assets/parking-illustration.svg";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import ParkingCard from "../components/parking/ParkingCard.jsx";
import ParkingSearchForm from "../components/parking/ParkingSearchForm.jsx";
import { parkingLotService } from "../services/parkingLotService.js";

const steps = [
  { icon: MapPin, title: "Find a location", text: "Search the area and choose the parking lot that works for your journey." },
  { icon: ParkingCircle, title: "Select your slot", text: "Check live slot availability for your vehicle and arrival time." },
  { icon: CheckCircle2, title: "Confirm your reservation", text: "Reserve your space and keep the booking details close at hand." },
];

export default function HomePage() {
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const loadLots = () => {
    setLoading(true);
    setError(null);
    parkingLotService.list({ page: 1, limit: 3, sort: "price", order: "asc" })
      .then((result) => setLots(result.parkingLots ?? []))
      .catch(setError)
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    let active = true;
    parkingLotService.list({ page: 1, limit: 3, sort: "price", order: "asc" })
      .then((result) => { if (active) setLots(result.parkingLots ?? []); })
      .catch((reason) => { if (active) setError(reason); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <>
      <section className="overflow-hidden bg-white">
        <div className="page-shell grid items-center gap-5 py-9 md:grid-cols-[1.05fr_.95fr] md:gap-8 md:py-12">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45, ease: "easeOut" }}>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800"><Clock3 size={15} /> Arrive with a plan</p>
            <h1 className="max-w-2xl text-4xl leading-tight font-bold tracking-tight text-secondary sm:text-5xl">Less searching.<br /><span className="text-emerald-700">More parking.</span></h1>
            <p className="muted mt-5 max-w-xl text-lg">Find and reserve your parking space before you arrive.</p>
            <div className="mt-7 flex flex-wrap gap-3"><a className="button-primary" href="#find-parking">Find a space <ArrowRight size={17} /></a><Link className="button-secondary" to="/parking">Explore locations</Link></div>
          </motion.div>
          <motion.img initial={{ opacity: 0, scale: .97, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: .55, delay: .08, ease: "easeOut" }} className="mx-auto w-full max-w-[560px]" src={illustration} alt="Isometric view of a parking area with marked bays, parked cars, and location markers" />
        </div>
      </section>
      <section id="find-parking" className="page-shell relative z-10 -mt-1"><ParkingSearchForm /></section>
      <section className="page-shell section-space">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-sm font-bold tracking-wide text-emerald-700 uppercase">Park nearby</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">Featured parking locations</h2></div>
          <Link className="font-semibold text-emerald-800 hover:text-emerald-900" to="/parking">Browse all locations <ArrowRight size={16} className="ml-1 inline" /></Link>
        </div>
        {loading ? <LoadingState rows={2} label="Loading featured parking locations" /> : error ? <ErrorState error={error} onRetry={loadLots} /> : lots.length ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{lots.map((lot) => <ParkingCard key={lot._id} lot={lot} />)}</div>
        ) : <EmptyState title="No parking locations yet">Active parking locations will appear here when available.</EmptyState>}
      </section>
      <section className="bg-white">
        <div className="page-shell section-space">
          <div className="mx-auto mb-9 max-w-2xl text-center"><p className="text-sm font-bold tracking-wide text-emerald-700 uppercase">A simpler arrival</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">How ParkShare works</h2><p className="muted mt-3">Plan your parking in a few clear steps.</p></div>
          <div className="grid gap-5 md:grid-cols-3">{steps.map(({ icon: Icon, title, text }, index) => <motion.article key={title} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .25 }} transition={{ duration: .35, delay: index * .07 }} className="surface p-6"><span className="grid size-11 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Icon size={21} /></span><p className="mt-5 text-xs font-bold tracking-wider text-slate-400 uppercase">Step 0{index + 1}</p><h3 className="mt-1 text-lg font-bold">{title}</h3><p className="muted mt-2 text-sm leading-6">{text}</p></motion.article>)}</div>
        </div>
      </section>
      <section className="page-shell py-12"><div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-secondary px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10"><div><h2 className="text-2xl font-bold">Make your next arrival easier.</h2><p className="mt-2 text-slate-300">Explore real parking options for your trip.</p></div><Link className="button-primary shrink-0" to="/parking">Explore parking <ArrowRight size={17} /></Link></div></section>
    </>
  );
}
