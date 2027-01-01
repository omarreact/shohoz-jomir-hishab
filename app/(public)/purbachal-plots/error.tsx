"use client";

import DomainErrorFallback from "@/src/shared/components/DomainErrorFallback";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <DomainErrorFallback
      domain="PurbachalPlots"
      domainBn="পূর্বাচল প্লট"
      error={error}
      reset={reset}
    />
  );
}
