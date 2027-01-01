/**
 * Mauzas named in the schedule, in the order its data files index them, with
 * the DLRMS codes needed to open the same RS dag in /plot-profile.
 * Codes were read from LandBD's own /api/land-records/mouzas on 2027-01-02.
 */
export type PurbachalMouza = {
  en: string;
  bn: string;
  /** DLRMS location: division / district / upazila circle / RS mauza id. */
  dlrms: { division: string; district: string; upazila: string; mouza: string };
};

const RS_SURVEY = "2";
const purbachal = (mouza: string) => ({ division: "30", district: "67", upazila: "69", mouza });
const kaliganj = (mouza: string) => ({ division: "30", district: "33", upazila: "34", mouza });

export const PURBACHAL_MOUZAS: readonly PurbachalMouza[] = [
  { en: "Bholanathpur", bn: "ভোলানাথপুর", dlrms: purbachal("91350") },
  { en: "Yousufgonj", bn: "ইউসুফগঞ্জ", dlrms: purbachal("91356") },
  { en: "Poshi", bn: "পশি", dlrms: purbachal("113605") },
  { en: "Maijhgaon", bn: "মাইঝগাঁও", dlrms: purbachal("91382") },
  { en: "Patira", bn: "পাতিরা", dlrms: { division: "30", district: "26", upazila: "26", mouza: "237085" } },
  { en: "Baghber", bn: "বাঘবেড়", dlrms: purbachal("234976") },
  { en: "Gutiaba", bn: "গুতিয়াব", dlrms: purbachal("91260") },
  { en: "Pitalganj", bn: "পিতলগঞ্জ", dlrms: purbachal("91275") },
  { en: "Solpina", bn: "সুলপিনা", dlrms: purbachal("91288") },
  { en: "Brahmankhali", bn: "ব্রাহ্মণখালী", dlrms: purbachal("408990") },
  { en: "Raghurampur", bn: "রঘুরামপুর", dlrms: purbachal("386921") },
  { en: "Kamta", bn: "কামতা", dlrms: purbachal("386829") },
  { en: "Hararbari", bn: "হারারবাড়ী", dlrms: purbachal("91365") },
  { en: "Barakaw", bn: "বড়কাউ", dlrms: kaliganj("402502") },
  { en: "Hirnal", bn: "হিরনাল", dlrms: purbachal("91374") },
  { en: "Parabartha", bn: "পাড়াবর্ত্তা", dlrms: kaliganj("273647") },
];

export function mouzaName(index: number): string {
  return PURBACHAL_MOUZAS[index]?.bn ?? "মৌজা উল্লেখ নেই";
}

/** Query for plotProfilePath(); null when the schedule gives no usable mauza or dag. */
export function dagProfileQuery(mouza: number, dag: string) {
  const entry = PURBACHAL_MOUZAS[mouza];
  if (!entry || !/^\d+$/.test(dag)) return null;
  return { ...entry.dlrms, survey: RS_SURVEY, dag };
}
