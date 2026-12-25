import { MapPinOff } from "lucide-react";

export default function EmptyState({ title = "Nothing here yet", children }) {
  return (
    <div className="surface grid justify-items-center gap-3 px-6 py-12 text-center">
      <MapPinOff className="text-emerald-700" aria-hidden="true" />
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <p className="muted max-w-md text-sm">{children}</p>}
    </div>
  );
}
