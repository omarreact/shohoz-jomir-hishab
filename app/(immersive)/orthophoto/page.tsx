import type { Metadata } from "next";
import OrthophotoWorkspace from "@/src/features/orthophoto/components/OrthophotoWorkspace";

export const metadata: Metadata = {
  title: "অর্থোফটো ও জরিপ চিত্র | LandBD",
  description: "ভূমি রেকর্ড ও জরিপ অধিদপ্তরের প্রকাশিত অর্থোফটো স্যাটেলাইট ম্যাপের ওপর দেখুন ও স্থানাঙ্কসহ PNG নামান।",
  robots: { index: false, follow: false },
};

export default function OrthophotoPage() {
  return <OrthophotoWorkspace />;
}
