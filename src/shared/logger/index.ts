import pino from "pino";
import { env } from "@/src/shared/config/env";
import { v4 as uuidv4 } from "uuid";
import { AsyncLocalStorage } from "async_hooks";

export const asyncLocalStorage = new AsyncLocalStorage<Map<string, string>>();

type LogFn = (objOrMsg: unknown, msg?: string) => void;
export type LandBDLogger = { debug: LogFn; info: LogFn; warn: LogFn; error: LogFn };

/**
 * Cloudflare Workers (vinext/OpenNext) cannot start pino transports (worker
 * threads), and NODE_ENV is not "production" there unless explicitly set, so the
 * old `pino-pretty` branch threw "unable to determine transport target" on every
 * request that touched the logger (e.g. all /api/rajuk/query actions → 1101).
 */
export function isWorkersRuntime(): boolean {
  if (process.env.LANDBD_PLATFORM === "cloudflare-workers") return true;
  return typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
}

const LEVEL_ORDER = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60, silent: Infinity } as const;

function traceId(): string {
  return asyncLocalStorage.getStore()?.get("traceId") || "no-trace";
}

function createConsoleLogger(level: keyof typeof LEVEL_ORDER): LandBDLogger {
  const threshold = LEVEL_ORDER[level] ?? LEVEL_ORDER.info;
  const make = (name: "debug" | "info" | "warn" | "error"): LogFn => (objOrMsg, msg) => {
    if (LEVEL_ORDER[name] < threshold) return;
    const record = typeof objOrMsg === "string"
      ? { level: name, msg: objOrMsg, traceId: traceId() }
      : { level: name, msg, traceId: traceId(), ...(objOrMsg instanceof Error ? { err: objOrMsg.message } : (objOrMsg as object)) };
    const line = JSON.stringify(record);
    if (name === "error") console.error(line);
    else if (name === "warn") console.warn(line);
    else console.log(line);
  };
  return { debug: make("debug"), info: make("info"), warn: make("warn"), error: make("error") };
}

function createPinoLogger(): LandBDLogger {
  const prettyInDevelopment = env.NODE_ENV === "development" && process.env.LANDBD_LOG_PRETTY !== "0";
  return pino({
    level: env.LOG_LEVEL,
    mixin() {
      return { traceId: traceId() };
    },
    ...(prettyInDevelopment && {
      transport: { target: "pino-pretty", options: { colorize: true } },
    }),
  }) as unknown as LandBDLogger;
}

function createLogger(): LandBDLogger {
  if (isWorkersRuntime()) return createConsoleLogger(env.LOG_LEVEL);
  try {
    return createPinoLogger();
  } catch {
    return createConsoleLogger(env.LOG_LEVEL);
  }
}

export const logger: LandBDLogger = createLogger();

/**
 * Middleware utility for wrapping functions with a trace context.
 */
export const withTrace = <T>(
  traceId: string | null | undefined,
  fn: () => T
): T => {
  const store = new Map<string, string>();
  store.set("traceId", traceId || uuidv4());
  return asyncLocalStorage.run(store, fn);
};
