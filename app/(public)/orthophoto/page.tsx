import type { Metadata } from "next";
import OrthophotoExport from "@/src/features/orthophoto/components/OrthophotoExport";
export const metadata: Metadata = { title:"অর্থোফটো PNG এক্সপোর্ট | LandBD", robots:{index:false,follow:false} };
export default function OrthophotoPage() { return <OrthophotoExport />; }
