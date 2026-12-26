import { Eye, EyeOff, LockKeyhole, Mail, ParkingCircle } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import useAuth from "../hooks/useAuth.js";
import { getApiMessage } from "../services/api.js";
import { getSafeInternalPath } from "../utils/redirect.js";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [values, setValues] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const user = await login(values);
      toast.success("Welcome back.");
      const intendedPath = getSafeInternalPath(params.get("next") ?? location.state?.from);
      navigate(user.role === "admin" ? "/admin" : intendedPath ?? "/dashboard", { replace: true });
    } catch (reason) {
      const message = getApiMessage(reason, "Unable to sign in.");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="page-shell grid min-h-[72vh] items-center py-10 lg:grid-cols-2 lg:gap-16">
      <div className="hidden max-w-lg lg:block"><span className="grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-800"><ParkingCircle size={25} /></span><h1 className="mt-6 text-4xl leading-tight font-bold">Your next arrival starts here.</h1><p className="muted mt-4 text-lg leading-8">Sign in to manage your reservations and keep your parking plans in one place.</p></div>
      <div className="surface mx-auto w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-bold">Welcome back</h1><p className="muted mt-2 text-sm">Enter your account details to continue.</p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="field-label">Email address<span className="relative"><Mail className="absolute top-3 left-3 text-slate-400" size={17} /><input className="field pl-10" type="email" autoComplete="email" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} /></span></label>
          <label className="field-label">Password<span className="relative"><LockKeyhole className="absolute top-3 left-3 text-slate-400" size={17} /><input className="field pr-11 pl-10" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} /><button className="absolute top-2.5 right-3 text-slate-500" type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
          {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
          <button className="button-primary w-full" type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</button>
        </form>
        <p className="muted mt-6 text-center text-sm">New to ParkShare? <Link className="font-semibold text-emerald-800 hover:underline" to="/register">Create an account</Link></p>
      </div>
    </section>
  );
}
