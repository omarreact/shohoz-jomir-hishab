import type { Metadata } from "next";
import ServicePaywallGate from "@/src/components/services/ServicePaywallGate";
import GeospatialMapClient from "@/src/features/geospatial-map/components/GeospatialMapClient";

export const metadata: Metadata = {
  title: "জিআইএস ম্যাপ: রাজউক দাগ ও স্যাটেলাইট | LandBD",
  description: "ঢাকা DAP এলাকার রাজউক RS/MS দাগ, Esri স্যাটেলাইট ও ঐতিহাসিক (Wayback) ছবি এক মানচিত্রে।",
};

/**
 * Primary public GIS map.
 *
 * The route itself stays public so visitors can use the satellite/OSM map and
 * plot identify experience. Authenticated users automatically receive the
 * advanced layer/control experience inside GeospatialMapClient/MapLibreMap.
 */
export default function UrbanPlanningMapPage() {
  return (
    <>
      <h1 className="sr-only">জিআইএস ম্যাপ: রাজউক দাগ ও স্যাটেলাইট</h1>
      <ServicePaywallGate serviceId="geospatial-map"><GeospatialMapClient /></ServicePaywallGate>
    </>
  );
}
