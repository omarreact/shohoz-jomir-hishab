/**
 * Browsers report geolocation failures in English ("User denied Geolocation").
 * Map pages are Bangla-first, so translate the standard error codes.
 */
export function geolocationErrorMessage(error: { code?: number } | null | undefined): string {
  switch (error?.code) {
    case 1:
      return "অবস্থান জানার অনুমতি দেওয়া হয়নি। ব্রাউজারের সেটিংসে এই সাইটের জন্য লোকেশন চালু করুন।";
    case 2:
      return "এই মুহূর্তে আপনার অবস্থান পাওয়া যাচ্ছে না। জিপিএস বা নেটওয়ার্ক চালু আছে কি না দেখুন।";
    case 3:
      return "অবস্থান খুঁজতে বেশি সময় লাগছে। খোলা জায়গায় গিয়ে আবার চেষ্টা করুন।";
    default:
      return "অবস্থান নির্ণয় করা যায়নি।";
  }
}

export const GEOLOCATION_UNSUPPORTED_MESSAGE = "এই ব্রাউজারে লোকেশন সুবিধা নেই।";
