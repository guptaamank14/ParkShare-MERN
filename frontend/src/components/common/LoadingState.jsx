export default function LoadingState({ label = "Loading", rows = 3 }) {
  return (
    <div className="page-shell py-12" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="animate-pulse space-y-4">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="h-20 rounded-2xl bg-slate-200" />
        ))}
      </div>
    </div>
  );
}
