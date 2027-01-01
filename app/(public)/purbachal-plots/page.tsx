import type { Metadata } from "next";
import { Suspense } from "react";
import DynamicPageGate from "@/src/shared/components/DynamicPageGate";
import PurbachalPlotWorkspace from "@/src/features/purbachal-plots/components/PurbachalPlotWorkspace";

export const metadata: Metadata = {
  title: "পূর্বাচল প্লট খুঁজুন — রাজউক প্লট তালিকা | LandBD",
  description: "রাজউকের পূর্বাচল নতুন শহরের যেকোনো প্লট খুঁজুন। সেক্টর, রোড ও প্লট নম্বর, নাম, আর এস দাগ বা দলিল নম্বর দিয়ে।",
};

export default function PurbachalPlotsPage() {
  return (
    <DynamicPageGate pageId="/purbachal-plots" featureName="পূর্বাচল প্লট">
      <Suspense fallback={null}>
        <PurbachalPlotWorkspace />
      </Suspense>
    </DynamicPageGate>
  );
}
