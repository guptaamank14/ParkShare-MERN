import { Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import useAuth from "../hooks/useAuth.js";
import { getApiMessage } from "../services/api.js";

export default function RegisterPage() {
  const { register, login } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (values.password.length < 8) return setError("Password must be at least 8 characters.");
    if (values.password !== values.confirmPassword) return setError("Passwords do not match.");
    setLoading(true);
    try {
      await register({ name: values.name.trim(), email: values.email.trim(), password: values.password });
      try {
        await login({ email: values.email.trim(), password: values.password });
        toast.success("Account created. Welcome to ParkShare.");
        navigate("/dashboard", { replace: true });
      } catch {
        toast.success("Account created. Please sign in to continue.");
        navigate("/login?next=%2Fdashboard", { replace: true });
      }
    } catch (reason) {
      const message = getApiMessage(reason, "Unable to create your account.");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="page-shell grid min-h-[72vh] items-center py-10 lg:grid-cols-2 lg:gap-16">
      <div className="hidden max-w-lg lg:block"><p className="text-sm font-bold tracking-wide text-emerald-700 uppercase">ParkShare account</p><h1 className="mt-3 text-4xl leading-tight font-bold">Spend less time looking for a space.</h1><p className="muted mt-4 text-lg leading-8">Create an account to reserve parking and keep your trip details together.</p></div>
      <div className="surface mx-auto w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-bold">Create your account</h1><p className="muted mt-2 text-sm">A few details and you’re ready to plan ahead.</p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="field-label">Full name<span className="relative"><UserRound className="absolute top-3 left-3 text-slate-400" size={17} /><input className="field pl-10" autoComplete="name" minLength={2} maxLength={60} required value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} /></span></label>
          <label className="field-label">Email address<span className="relative"><Mail className="absolute top-3 left-3 text-slate-400" size={17} /><input className="field pl-10" type="email" autoComplete="email" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} /></span></label>
          <label className="field-label">Password<span className="relative"><LockKeyhole className="absolute top-3 left-3 text-slate-400" size={17} /><input className="field pr-11 pl-10" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} /><button className="absolute top-2.5 right-3 text-slate-500" type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
          <label className="field-label">Confirm password<input className="field" type="password" autoComplete="new-password" required value={values.confirmPassword} onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })} /></label>
          {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
          <button className="button-primary w-full" type="submit" disabled={loading}>{loading ? "Creating account…" : "Create account"}</button>
        </form>
        <p className="muted mt-6 text-center text-sm">Already registered? <Link className="font-semibold text-emerald-800 hover:underline" to="/login">Sign in</Link></p>
      </div>
    </section>
  );
}
