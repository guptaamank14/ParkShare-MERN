import { useCallback, useState } from "react";

export default function useAsync() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(async (task) => {
    setLoading(true);
    setError("");
    try {
      return await task();
    } catch (requestError) {
      setError(requestError);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, []);

  return { loading, error, run, clearError: () => setError("") };
}
