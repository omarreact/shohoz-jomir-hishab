import type { Metadata } from "next";
import { Suspense } from "react";
import ServicePaywallGate from "@/src/components/services/ServicePaywallGate";
import DynamicPageGate from "@/src/shared/components/DynamicPageGate";
import PlotProfileWorkspace from "@/src/features/plot-profile/components/PlotProfileWorkspace";

export const metadata: Metadata = {
  title: "জমির প্রোফাইল — খতিয়ান ও রাজউক ম্যাপ | LandBD",
  description: "মৌজা, জেএল ও দাগ নম্বর দিয়ে ডিএলআরএমএস খতিয়ানের মালিক-হিস্যা এবং রাজউক জিআইএস প্লটের সীমানা এক পাতায় দেখুন।",
};

export default function PlotProfilePage() {
  return (
    <DynamicPageGate pageId="/plot-profile" featureName="জমির প্রোফাইল">
      <ServicePaywallGate serviceId="dlrms-khatian">
        <Suspense fallback={null}>
          <PlotProfileWorkspace />
        </Suspense>
      </ServicePaywallGate>
    </DynamicPageGate>
  );
}
