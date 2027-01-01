/**
 * Name matching across scripts and spellings.
 *
 * The schedule prints most names in English letters with no fixed spelling
 * (KAFIL / KOFIL / KAFUL), while visitors type Bangla. Every word is reduced to
 * a consonant skeleton so কফিল, KAFIL and KOFIL meet at "kfl". Skeleton hits are
 * only "similar" results; a word typed as printed always ranks first.
 */
const BANGLA: Record<string, string> = {
  ক: "k", খ: "k", গ: "g", ঘ: "g", ঙ: "ng", "ং": "ng", চ: "c", ছ: "s", জ: "j", ঝ: "j", য: "j", ঞ: "n",
  ট: "t", ঠ: "t", ত: "t", থ: "t", "ৎ": "t", ড: "d", ঢ: "d", দ: "d", ধ: "d", ন: "n", ণ: "n",
  প: "p", ফ: "f", ব: "b", ভ: "b", ম: "m", র: "r", ল: "l", শ: "s", ষ: "s", স: "s", হ: "h",
};
const BANGLA_VOWEL = /^[অ-ঔ]/;
const NUKTA = "\u09bc";

const HONORIFICS = new Set([
  "md", "mohd", "mohammad", "mohammed", "muhammad", "muhammed", "mohamed", "mohamad", "mohammod",
  "mst", "most", "mosa", "mosammat", "musammat", "mr", "mrs", "late",
  "মো", "মোঃ", "মোহাম্মদ", "মুহাম্মদ", "মোছা", "মোসা", "মোছাঃ", "মোসাঃ", "মোসাম্মৎ", "মৃত",
]);

export function nameWords(value: string): string[] {
  return value
    .normalize("NFC")
    .toLowerCase()
    // KAFILUDDIN and "KAFIL UDDIN" are the same name written two ways.
    .replace(/([a-z]{3,})(ud+[ie]n)\b/g, "$1 $2")
    .replace(/([\u0985-\u09b9][\u0981-\u09cc]+)[উু]দ্দ[িী]ন/g, "$1 উদ্দিন")
    .split(/[^a-z\u0980-\u09ff]+/)
    .filter(Boolean);
}

/** English letters that stand for the same Bangla sound are folded together. */
function latinSounds(word: string): string {
  return word
    .replace(/ph/g, "f").replace(/c(?!h)(?=[eiy])/g, "s").replace(/c(?!h)/g, "k").replace(/ch+/g, "c")
    .replace(/sh/g, "s").replace(/q/g, "k").replace(/x/g, "ks").replace(/v/g, "b").replace(/z/g, "j")
    .replace(/([bdgkjrt])h/g, "$1");
}

export function skeleton(word: string): string {
  const w = word.normalize("NFC");
  let out = "";
  if (/[\u0980-\u09ff]/.test(w)) {
    // ড় / ঢ় are r-sounds, য় is a glide; NFC keeps them as base letter + nukta.
    const plain = w
      .replace(new RegExp(`[ডঢ]${NUKTA}|[\u09dc\u09dd]`, "g"), "র")
      .replace(new RegExp(`য${NUKTA}|\u09df|্য`, "g"), "");
    if (BANGLA_VOWEL.test(plain)) out = "a";
    for (const ch of plain) out += BANGLA[ch] ?? "";
  } else {
    const plain = latinSounds(w);
    if (/^[aeiou]/.test(plain)) out = "a";
    out += plain.replace(/[^a-z]|[aeiouwy]/g, "");
  }
  return out.replace(/(.)\1+/g, "$1");
}

const VOWELS: Record<string, string> = {
  অ: "a", আ: "a", ই: "i", ঈ: "i", উ: "u", ঊ: "u", এ: "e", ঐ: "oi", ও: "o", ঔ: "ou",
  "\u09be": "a", "\u09bf": "i", "\u09c0": "i", "\u09c1": "u", "\u09c2": "u", "\u09c7": "e", "\u09c8": "oi", "\u09cb": "o", "\u09cc": "ou",
};
const HASANTA = "\u09cd";

/** Rough Latin spelling with vowels, used only to rank words whose skeletons already agree. */
export function romanize(word: string): string {
  const w = word.normalize("NFC");
  let out = "";
  if (/[\u0980-\u09ff]/.test(w)) {
    const plain = w
      .replace(new RegExp(`[ডঢ]${NUKTA}|[\u09dc\u09dd]`, "g"), "র")
      .replace(new RegExp(`য${NUKTA}|\u09df`, "g"), "y").replace(/্য/g, "");
    for (let i = 0; i < plain.length; i += 1) {
      const ch = plain[i];
      if (BANGLA[ch]) {
        const next = plain[i + 1];
        // Consonants carry an unwritten "a" unless a vowel sign, conjunct or the word end follows.
        out += BANGLA[ch] + (next && BANGLA[next] && ch !== "ং" ? "a" : "");
      } else if (ch === "y") out += "y";
      else if (ch !== HASANTA) out += VOWELS[ch] ?? "";
    }
  } else {
    out = latinSounds(w).replace(/[^a-z]/g, "");
  }
  return out.replace(/(.)\1+/g, "$1");
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length] / Math.max(a.length, b.length, 1);
}

export type NameQuery = { word: string; key: string; roman: string }[];

/** Honorifics carry no information (half the list is "MD."), so they are ignored. */
export function parseNameQuery(value: string): NameQuery {
  const words = nameWords(value).filter((w) => !HONORIFICS.has(w));
  if (words.join("").length < 2) return [];
  return words.map((word) => ({ word, key: skeleton(word), roman: romanize(word) }));
}

export type IndexedName = { words: string[]; keys: string[] };

export function indexName(name: string): IndexedName {
  const words = nameWords(name);
  return { words, keys: words.map(skeleton) };
}

/** Same skeleton but further apart than this is a different name (ASIA is not আয়েশা). */
const MAX_DISTANCE = 0.45;
/** Above this a hit is shown as a similar spelling. */
export const SIMILAR_DISTANCE = 0.15;

/** 0 = every word found as typed, larger = less alike, null = no match. */
export function nameDistance(name: IndexedName, query: NameQuery): number | null {
  if (!query.length) return null;
  let worst = 0;
  for (const { word, key, roman } of query) {
    if (name.words.some((w) => w.startsWith(word))) continue;
    if (key.length < 2) return null;
    let best = Infinity;
    name.keys.forEach((k, i) => { if (k === key) best = Math.min(best, distance(roman, romanize(name.words[i]))); });
    if (best > MAX_DISTANCE) return null;
    worst = Math.max(worst, best);
  }
  return worst;
}
