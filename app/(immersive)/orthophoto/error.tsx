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
      domain="Orthophoto"
      domainBn="অর্থোফটো"
      error={error}
      reset={reset}
    />
  );
}
