type IdleWindow = {
  document: { readyState: string };
  addEventListener: (type: "load", listener: () => void, options?: { once?: boolean }) => void;
  removeEventListener: (type: "load", listener: () => void) => void;
  setTimeout: (handler: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
  requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

/**
 * Run `callback` once the document has fully loaded and the main thread is idle.
 *
 * Next.js streams the page and hydrates Suspense boundaries (e.g. under
 * app/loading.tsx) in later passes than the root layout. Anything that edits the
 * DOM from a root-layout effect must wait until those passes are done, or React
 * reports hydration mismatch #418 and re-renders the whole boundary.
 */
export function runAfterHydration(win: IdleWindow, callback: () => void, idleTimeoutMs = 1500): () => void {
  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;

  const scheduleIdle = () => {
    if (cancelled) return;
    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(() => { if (!cancelled) callback(); }, { timeout: idleTimeoutMs });
    } else {
      timerId = win.setTimeout(() => { if (!cancelled) callback(); }, 200);
    }
  };

  const onLoad = () => scheduleIdle();
  if (win.document.readyState === "complete") scheduleIdle();
  else win.addEventListener("load", onLoad, { once: true });

  return () => {
    cancelled = true;
    win.removeEventListener("load", onLoad);
    if (idleId !== null) win.cancelIdleCallback?.(idleId);
    if (timerId !== null) win.clearTimeout(timerId);
  };
}
