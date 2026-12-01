import { useCallback, useEffect, useRef, useState } from "react";

export default function useFetch(fetcher, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);
  const quiet = useRef(false);

  useEffect(() => {
    let cancelled = false;
    if (!quiet.current) setState({ data: null, loading: true, error: null });
    quiet.current = false;
    fetcher()
      .then((data) => !cancelled && setState({ data, loading: false, error: null }))
      .catch((error) => !cancelled && setState({ data: null, loading: false, error }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => {
    quiet.current = true;
    setTick((t) => t + 1);
  }, []);

  return { ...state, reload };
}
