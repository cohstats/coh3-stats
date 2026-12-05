import { act, renderHook, waitFor } from "@testing-library/react";
import { usePlayerTabData } from "../../../src/players/use-player-tab-data";

/** A promise resolved from the test */
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("usePlayerTabData", () => {
  beforeAll(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  it("loads the data for the key", async () => {
    const fetcher = jest.fn().mockResolvedValue("a");

    const { result } = renderHook(() => usePlayerTabData("key-1", fetcher));

    expect(result.current).toEqual({ data: null, isLoading: true, error: null });
    await waitFor(() => expect(result.current.data).toBe("a"));
    expect(result.current.isLoading).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("uses the server rendered data without a request", () => {
    const fetcher = jest.fn();

    const { result } = renderHook(() =>
      usePlayerTabData("key-1", fetcher, { key: "key-1", data: "ssr" }),
    );

    expect(result.current).toEqual({ data: "ssr", isLoading: false, error: null });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("loads again when the key changes and ignores the older response", async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const fetcher = jest
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const { result, rerender } = renderHook(({ key }) => usePlayerTabData(key, fetcher), {
      initialProps: { key: "1v1" },
    });
    rerender({ key: "2v2" });

    await act(async () => {
      second.resolve("2v2 data");
      first.resolve("1v1 data");
    });

    expect(result.current.data).toBe("2v2 data");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("does not use server data that belongs to another key", async () => {
    const fetcher = jest.fn().mockResolvedValue("fetched");

    const { result } = renderHook(() =>
      usePlayerTabData("key-2", fetcher, { key: "key-1", data: "ssr" }),
    );

    await waitFor(() => expect(result.current.data).toBe("fetched"));
  });

  it("reports errors", async () => {
    const fetcher = jest.fn().mockRejectedValue(new Error("boom"));

    const { result } = renderHook(() => usePlayerTabData("key-1", fetcher));

    await waitFor(() => expect(result.current.error).toBe("boom"));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBeNull();
  });

  it("loads again when returning to a key that failed", async () => {
    const pending = deferred<string>();
    const fetcher = jest
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce("retried");

    // Every value the hook returned, including renders before the effects ran
    const returned: { key: string; isLoading: boolean; error: string | null }[] = [];
    const { result, rerender } = renderHook(
      ({ key }) => {
        const value = usePlayerTabData(key, fetcher);
        returned.push({ key, isLoading: value.isLoading, error: value.error });
        return value;
      },
      { initialProps: { key: "1v1" } },
    );
    await waitFor(() => expect(result.current.error).toBe("boom"));
    const failedAt = returned.length;

    // Leave before the other key loads, the failed key is still the one in the state
    rerender({ key: "2v2" });
    rerender({ key: "1v1" });
    expect(result.current).toEqual({ data: null, isLoading: true, error: null });
    // Not even the first render after coming back shows the old error
    expect(returned.slice(failedAt).filter((value) => value.error !== null)).toEqual([]);

    await waitFor(() => expect(result.current.data).toBe("retried"));
    expect(result.current.error).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});
