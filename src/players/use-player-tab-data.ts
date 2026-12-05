import { useEffect, useState } from "react";

/**
 * Data the server already rendered for a tab (deep link), tagged with the key it belongs to.
 */
export interface InitialTabData<T> {
  key: string;
  data: T | null;
}

interface TabDataState<T> {
  key: string | null;
  data: T | null;
  error: string | null;
}

const emptyState: TabDataState<never> = { key: null, data: null, error: null };

/**
 * Loads the data of one player card tab in the browser.
 *
 * `key` identifies what is being loaded (player + filters); whenever it changes the data is
 * fetched again and results for an older key are thrown away. When the server already rendered
 * data for the same key (`initial`) it is used without a request.
 *
 * `data` is `null` while loading, on error, or when the endpoint returned `null` (unknown player).
 */
export const usePlayerTabData = <T>(
  key: string,
  fetcher: () => Promise<T | null>,
  initial?: InitialTabData<T> | null,
): { data: T | null; isLoading: boolean; error: string | null } => {
  const [state, setState] = useState<TabDataState<T>>(() =>
    initial ? { key: initial.key, data: initial.data, error: null } : emptyState,
  );

  const initialMatches = !!initial && initial.key === key;

  useEffect(() => {
    if (initialMatches) {
      setState({ key, data: initial!.data, error: null });
      return;
    }

    // A result stored for this key (a failed request the Player left before another key
    // loaded) is outdated now, the key is loading again
    setState((current) => (current.key === key ? emptyState : current));

    let cancelled = false;
    fetcher()
      .then((data) => {
        if (!cancelled) setState({ key, data, error: null });
      })
      .catch((error: unknown) => {
        console.error(`Failed to load player tab data for ${key}`, error);
        if (!cancelled) {
          setState({
            key,
            data: null,
            error: error instanceof Error ? error.message : "Failed to load the data",
          });
        }
      });

    return () => {
      cancelled = true;
    };
    // The fetcher is re-created on every render, the key says when it has to run again
  }, [key]);

  if (state.key === key) {
    return { data: state.data, isLoading: false, error: state.error };
  }
  if (initialMatches) {
    return { data: initial!.data, isLoading: false, error: null };
  }
  return { data: null, isLoading: true, error: null };
};
