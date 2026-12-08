import "server-only";

/**
 * Paid services can only be sold while an online payment gateway is live.
 * While no gateway is accepting payments, paid services are served free
 * instead of showing a paywall nobody can get past.
 *
 * Reversible by design, nothing is written anywhere:
 * - `LANDBD_PAYMENTS_MODE=enforce` always enforces the configured prices.
 * - `LANDBD_PAYMENTS_MODE=free` always serves paid services free.
 * - unset / `auto` (default): enforce prices only while PinPay is enabled in
 *   admin with at least one approved method. Turning PinPay on restores the
 *   paywall automatically, with the prices already stored in admin › services.
 */
export type PaymentsMode = "auto" | "enforce" | "free";

export function paymentsModeFromEnv(value = process.env.LANDBD_PAYMENTS_MODE): PaymentsMode {
  const v = value?.trim().toLowerCase();
  return v === "enforce" || v === "free" ? v : "auto";
}

const CACHE_MS = 60_000;
let cached: { at: number; live: boolean } | null = null;

export function resetPaymentsCache() {
  cached = null;
}

async function readGatewayLive(): Promise<boolean> {
  try {
    const { getPinPaySettings, availablePinPayMethods } = await import(
      "@/src/features/pinpay/server/settings"
    );
    const settings = await getPinPaySettings();
    return availablePinPayMethods(settings).length > 0;
  } catch {
    // Settings unreadable means no payment can be taken either.
    return false;
  }
}

/** True when paid services must charge (gateway live or forced). */
export async function paymentsEnforced(
  now = Date.now(),
  readLive: () => Promise<boolean> = readGatewayLive,
): Promise<boolean> {
  const mode = paymentsModeFromEnv();
  if (mode === "enforce") return true;
  if (mode === "free") return false;
  if (cached && now - cached.at < CACHE_MS) return cached.live;
  const live = await readLive();
  cached = { at: now, live };
  return live;
}
