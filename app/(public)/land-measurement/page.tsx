import type { Metadata } from "next";
import ServicePaywallGate from "@/src/components/services/ServicePaywallGate";
import LandMeasurementCalculator from "@/src/features/land-measurement/components/LandMeasurementCalculator";
import ToolPageHeader, { ToolPageShell } from "@/src/shared/components/page/ToolPageHeader";

export const metadata: Metadata = {
  title: "জমি পরিমাপ ক্যালকুলেটর — শতাংশ, কাঠা, বিঘা, একর | LandBD",
  description: "জমির আকৃতি বেছে বাহুর ফুট-ইঞ্চি দিন; ক্ষেত্রফল শতাংশ, কাঠা, বিঘা, একর ও বর্গফুটে একসাথে দেখুন।",
};

export default function LandMeasurementPage() {
  return (
    <ServicePaywallGate serviceId="land-area">
      <ToolPageShell>
        <ToolPageHeader
          eyebrow="জমির হিসাব"
          title="জমি পরিমাপ"
          description="জমির আকৃতি বেছে বাহুর মাপ দিন — ক্ষেত্রফল শতাংশ, কাঠা, বিঘা, একর ও বর্গফুটে একসাথে দেখুন।"
        />
        <LandMeasurementCalculator />
      </ToolPageShell>
    </ServicePaywallGate>
  );
}
