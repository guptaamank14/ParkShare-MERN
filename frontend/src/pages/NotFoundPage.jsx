import { Link } from "react-router-dom";
export default function NotFoundPage() {
  return <section className="page-shell grid min-h-[55vh] content-center justify-items-center text-center"><p className="font-semibold text-emerald-700">404</p><h1 className="mt-2 text-3xl font-bold">We couldn't find that page</h1><p className="muted mt-2">The link may be incorrect or the page may have moved.</p><Link className="button-primary mt-6" to="/">Back to home</Link></section>;
}
