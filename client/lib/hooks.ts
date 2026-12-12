"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "./api";

/**
 * Load data from the API whenever `deps` change. Ignores out-of-order responses, so typing fast
 * in a search box never shows stale results.
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [version, setVersion] = useState(0);
  // Loading = the request for the current deps has not settled yet.
  const requestKey = JSON.stringify([...deps, version]);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    const id = ++latest.current;
    fetcher()
      .then((d) => {
        if (id !== latest.current) return;
        setData(d);
        setError(null);
      })
      .catch((e: unknown) => {
        if (id !== latest.current) return;
        setError(e instanceof ApiError ? e : new ApiError(0, "unknown", String(e)));
      })
      .finally(() => {
        if (id === latest.current) setSettledKey(requestKey);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading: settledKey !== requestKey, reload };
}

export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/** Wrap a form submission: tracks submitting state, general error and per-field errors. */
export function useSubmit<A extends unknown[]>(fn: (...args: A) => Promise<unknown>) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const submit = useCallback(
    async (...args: A) => {
      setSubmitting(true);
      setError(null);
      setFieldErrors({});
      try {
        await fn(...args);
        return true;
      } catch (e) {
        if (e instanceof ApiError) {
          setError(e.message);
          setFieldErrors(e.fieldErrors);
        } else {
          setError(String(e));
        }
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [fn],
  );

  const reset = useCallback(() => {
    setError(null);
    setFieldErrors({});
  }, []);

  return { submit, submitting, error, fieldErrors, setFieldErrors, reset };
}
