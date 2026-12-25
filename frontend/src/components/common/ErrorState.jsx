import { AlertCircle, RefreshCw } from "lucide-react";
import { getApiMessage } from "../../services/api.js";

export default function ErrorState({ error, onRetry }) {
  return (
    <div className="surface flex flex-col items-center gap-3 px-6 py-10 text-center" role="alert">
      <AlertCircle className="text-rose-600" aria-hidden="true" />
      <p className="font-semibold">{typeof error === "string" ? error : getApiMessage(error)}</p>
      {onRetry && <button className="button-secondary" onClick={onRetry}><RefreshCw size={16} /> Try again</button>}
    </div>
  );
}
