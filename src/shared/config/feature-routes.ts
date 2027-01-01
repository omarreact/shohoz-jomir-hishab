/**
 * Canonical product routes used by navigation, command search and CTAs.
 *
 * Product domains:
 * - records → khatiyan / DLRMS
 * - calculations → measurement / faraez
 * - maps → full-screen GIS / mouza export / staff QA
 * - documents → porcha / khatian book
 * - guides → blog / FAQ / contact / policy
 */
export const FEATURE_ROUTES = {
  home: "/",
  records: "/khatiyan",
  dlrmsKhatian: "/dlrms-khatian",
  /** DLRMS khatian × RAJUK plot geometry joined profile. */
  plotProfile: "/plot-profile",
  /** RAJUK Purbachal plot schedule lookup (static snapshot). */
  purbachalPlots: "/purbachal-plots",
  surveyKhatian: "/survey-khatian",
  mouzaKhatianBook: "/mouza-khatian-book",
  mouzaDagBook: "/mouza-dag-report",
  landMeasurement: "/land-measurement",
  inheritance: "/faraez",
  /** Primary interactive RAJUK GIS map */
  landMap: "/geospatial-map",
  mouzaDownload: "/mouza-map",
  orthophoto: "/orthophoto",
  /** Staff QA workspace — visible as requested; route policy still enforces access. */
  mapQa: "/rajuk-test",
  documents: "/porcha",
  blog: "/blog",
  faq: "/faq",
  contact: "/contact",
  allServices: "/all-services",
  privacy: "/privacy",
  terms: "/terms",
  login: "/login",
  admin: "/admin",
} as const;

export type FeatureRouteKey = keyof typeof FEATURE_ROUTES;

export const FEATURE_LABELS: Record<FeatureRouteKey, { en: string; bn: string }> = {
  home: { en: "Home", bn: "হোম" },
  records: { en: "Land records", bn: "খতিয়ান" },
  dlrmsKhatian: { en: "DLRMS khatian", bn: "ডিএলআরএমএস খতিয়ান" },
  plotProfile: { en: "Plot profile", bn: "জমির প্রোফাইল" },
  purbachalPlots: { en: "Purbachal plots", bn: "পূর্বাচল প্লট" },
  surveyKhatian: { en: "Survey khatian", bn: "সার্ভে খতিয়ান" },
  mouzaKhatianBook: { en: "Mouza khatian book", bn: "মৌজা খতিয়ান বই" },
  mouzaDagBook: { en: "Mouza dag book", bn: "মৌজা দাগ বই" },
  landMeasurement: { en: "Land measurement", bn: "জমি পরিমাপ" },
  inheritance: { en: "Inheritance", bn: "ফারায়েজ" },
  landMap: { en: "RAJUK GIS map", bn: "রাজউক ম্যাপ" },
  mouzaDownload: { en: "Download mouza map", bn: "মৌজা ম্যাপ" },
  orthophoto: { en: "Orthophoto PNG export", bn: "অর্থোফটো PNG" },
  mapQa: { en: "Plot area", bn: "প্লট এরিয়া" },
  documents: { en: "Porcha", bn: "পর্চা" },
  blog: { en: "Blog", bn: "ব্লগ" },
  faq: { en: "FAQ", bn: "প্রশ্নোত্তর" },
  contact: { en: "Contact", bn: "যোগাযোগ" },
  allServices: { en: "All services", bn: "সকল সেবা" },
  privacy: { en: "Privacy", bn: "গোপনীয়তা" },
  terms: { en: "Terms", bn: "শর্তাবলি" },
  login: { en: "Login", bn: "লগইন" },
  admin: { en: "Admin", bn: "অ্যাডমিন" },
};

/** Public primary navigation route inventory. Navbar groups these into five product domains. */
export const PRIMARY_NAV_KEYS: FeatureRouteKey[] = [
  "records",
  "dlrmsKhatian",
  "plotProfile",
  "purbachalPlots",
  "surveyKhatian",
  "landMeasurement",
  "inheritance",
  "landMap",
  "mouzaDownload",
  "documents",
  "mouzaKhatianBook",
  "mouzaDagBook",
  "blog",
  "faq",
  "contact",
  "terms",
  "privacy",
];

/** Footer quick links (excludes staff-only mapQa). */
export const FOOTER_QUICK_LINKS: FeatureRouteKey[] = [
  "records",
  "dlrmsKhatian",
  "plotProfile",
  "purbachalPlots",
  "surveyKhatian",
  "landMeasurement",
  "inheritance",
  "landMap",
  "mouzaDownload",
  "mouzaKhatianBook",
  "mouzaDagBook",
  "blog",
];

export const FOOTER_LEGAL_LINKS: FeatureRouteKey[] = [
  "privacy",
  "terms",
  "faq",
  "contact",
];

/** Routes safe to list in public sitemap.xml */
/** Sitemap contains only indexable, publicly accessible routes. */
export const PUBLIC_SITEMAP_KEYS: FeatureRouteKey[] = [
  "home",
  "records",
  "dlrmsKhatian",
  "plotProfile",
  "purbachalPlots",
  "mouzaKhatianBook",
  "mouzaDagBook",
  "landMeasurement",
  "inheritance",
  "landMap",
  "mouzaDownload",
  "blog",
  "faq",
  "contact",
  "privacy",
  "terms",
];
