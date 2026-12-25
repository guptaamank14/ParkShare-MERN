import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarClock, Filter, RotateCcw, Search } from "lucide-react";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import ParkingCard from "../components/parking/ParkingCard.jsx";
import { parkingLotService } from "../services/parkingLotService.js";
import { formatDateTime, toLocalInputValue } from "../utils/booking.js";

const PAGE_SIZE = 10;
const dateFieldValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : toLocalInputValue(date);
};

export default function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState({
    search: searchParams.get("search") ?? "",
    city: searchParams.get("city") ?? "",
    minPrice: searchParams.get("minPrice") ?? "",
    maxPrice: searchParams.get("maxPrice") ?? "",
    sort: searchParams.get("sort") ?? "price",
    order: searchParams.get("order") ?? "asc",
    vehicleType: searchParams.get("vehicleType") ?? "",
    startTime: dateFieldValue(searchParams.get("startTime")),
    endTime: dateFieldValue(searchParams.get("endTime")),
  });
  const [result, setResult] = useState({ parkingLots: [], pagination: { page: 1, pages: 0, total: 0 } });
  const page = Number(searchParams.get("page") ?? 1);
  const query = useMemo(() => {
    const values = {
      page, limit: PAGE_SIZE,
      search: searchParams.get("search") || undefined,
      city: searchParams.get("city") || undefined,
      minPrice: searchParams.get("minPrice") || undefined,
      maxPrice: searchParams.get("maxPrice") || undefined,
      sort: searchParams.get("sort") || undefined,
      order: searchParams.get("order") || undefined,
    };
    return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
  }, [page, searchParams]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    parkingLotService.list(query).then(setResult).catch(setError).finally(() => setLoading(false));
  };
  useEffect(() => {
    let active = true;
    parkingLotService.list(query)
      .then((value) => { if (active) setResult(value); })
      .catch((reason) => { if (active) setError(reason); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query]);

  const change = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = (event) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (!value) continue;
      params.set(key, key === "startTime" || key === "endTime" ? new Date(value).toISOString() : value);
    }
    params.set("page", "1");
    setSearchParams(params);
  };
  const clear = () => {
    setLoading(true);
    setError(null);
    setFilters({ search: "", city: "", minPrice: "", maxPrice: "", sort: "price", order: "asc", vehicleType: "", startTime: "", endTime: "" });
    setSearchParams({});
  };
  const goToPage = (nextPage) => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams(searchParams);
    params.set("page", String(nextPage));
    setSearchParams(params);
  };

  return (
    <section className="page-shell section-space">
      <div className="mb-8"><p className="text-sm font-bold tracking-wide text-emerald-700 uppercase">Explore</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Find parking that fits your trip</h1><p className="muted mt-2">Search active locations and compare hourly prices.</p></div>
      <form className="surface mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={submit}>
        <label className="field-label lg:col-span-2">Parking location<input className="field" name="search" value={filters.search} onChange={change} placeholder="Search by lot name" /></label>
        <label className="field-label">City<input className="field" name="city" value={filters.city} onChange={change} placeholder="Filter by city" /></label>
        <label className="field-label">Vehicle type<select className="field" name="vehicleType" value={filters.vehicleType} onChange={change}><option value="">Any vehicle</option><option value="car">Car</option><option value="bike">Bike</option><option value="suv">SUV</option></select></label>
        <label className="field-label">Minimum price<input className="field" type="number" min="0" name="minPrice" value={filters.minPrice} onChange={change} placeholder="₹ min / hour" /></label>
        <label className="field-label">Maximum price<input className="field" type="number" min="0" name="maxPrice" value={filters.maxPrice} onChange={change} placeholder="₹ max / hour" /></label>
        <label className="field-label">Sort price<select className="field" name="order" value={filters.order} onChange={change}><option value="asc">Lowest first</option><option value="desc">Highest first</option></select></label>
        <label className="field-label">Start time<input className="field" type="datetime-local" name="startTime" value={filters.startTime} onChange={change} /></label>
        <label className="field-label">End time<input className="field" type="datetime-local" name="endTime" value={filters.endTime} onChange={change} /></label>
        <div className="flex items-end gap-2"><button className="button-primary flex-1" type="submit"><Search size={16} /> Apply filters</button><button className="button-secondary" type="button" aria-label="Clear filters" title="Clear filters" onClick={clear}><RotateCcw size={17} /></button></div>
      </form>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <p className="muted text-sm"><Filter size={15} className="mr-1 inline" />{result.pagination.total} {result.pagination.total === 1 ? "location" : "locations"}</p>
        {searchParams.get("startTime") && searchParams.get("endTime") && <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900"><CalendarClock size={14} />{formatDateTime(searchParams.get("startTime"))} – {formatDateTime(searchParams.get("endTime"))}</p>}
      </div>
      {loading ? <LoadingState label="Loading parking locations" rows={4} /> : error ? <ErrorState error={error} onRetry={() => { setLoading(true); setError(null); load(); }} /> : result.parkingLots.length ? (
        <>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{result.parkingLots.map((lot) => <ParkingCard key={lot._id} lot={lot} search={searchParams.toString()} />)}</div>
          {result.pagination.pages > 1 && <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Parking pages"><button className="button-secondary" disabled={page <= 1} onClick={() => goToPage(page - 1)}>Previous</button><span className="text-sm">Page {page} of {result.pagination.pages}</span><button className="button-secondary" disabled={page >= result.pagination.pages} onClick={() => goToPage(page + 1)}>Next</button></nav>}
        </>
      ) : <EmptyState title="No matching parking locations">Try broadening your search or clearing the filters.</EmptyState>}
    </section>
  );
}
