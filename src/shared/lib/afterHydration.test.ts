import { runAfterHydration } from "./afterHydration";

function fakeWindow(readyState: string, withIdle = true) {
  const listeners: Array<() => void> = [];
  const idle: Array<() => void> = [];
  const timers: Array<() => void> = [];
  const win = {
    document: { readyState },
    addEventListener: jest.fn((_type: "load", fn: () => void) => { listeners.push(fn); }),
    removeEventListener: jest.fn(),
    setTimeout: jest.fn((fn: () => void) => { timers.push(fn); return timers.length; }),
    clearTimeout: jest.fn(),
    requestIdleCallback: withIdle ? jest.fn((fn: () => void) => { idle.push(fn); return idle.length; }) : undefined,
    cancelIdleCallback: jest.fn(),
  };
  return { win, fireLoad: () => listeners.forEach((fn) => fn()), runIdle: () => idle.forEach((fn) => fn()), runTimers: () => timers.forEach((fn) => fn()) };
}

describe("runAfterHydration", () => {
  it("waits for the load event and then an idle period", () => {
    const { win, fireLoad, runIdle } = fakeWindow("interactive");
    const cb = jest.fn();
    runAfterHydration(win, cb);
    runIdle();
    expect(cb).not.toHaveBeenCalled();
    fireLoad();
    expect(cb).not.toHaveBeenCalled();
    runIdle();
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("schedules immediately on an already-loaded page, with a timer fallback", () => {
    const { win, runTimers } = fakeWindow("complete", false);
    const cb = jest.fn();
    runAfterHydration(win, cb);
    runTimers();
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("never runs after cancel", () => {
    const { win, runIdle } = fakeWindow("complete");
    const cb = jest.fn();
    const cancel = runAfterHydration(win, cb);
    cancel();
    runIdle();
    expect(cb).not.toHaveBeenCalled();
  });
});
