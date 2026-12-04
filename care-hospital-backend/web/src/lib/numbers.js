const LOCALES = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };
const NUMBERING_SYSTEMS = { en: "latn", hi: "deva", mr: "deva" };
const getLocale = lang => LOCALES[lang] || LOCALES.en;
const getNumberingSystem = lang => NUMBERING_SYSTEMS[lang] || NUMBERING_SYSTEMS.en;

const DIGITS = Object.fromEntries(Object.entries(LOCALES).map(([lang, locale]) => {
  const formatter = new Intl.NumberFormat(locale, { useGrouping: false, numberingSystem: getNumberingSystem(lang) });
  return [lang, Array.from({ length: 10 }, (_, digit) => formatter.format(digit))];
}));

export function formatNumber(value, lang = "en", options = {}) {
  return new Intl.NumberFormat(getLocale(lang), {
    ...options,
    numberingSystem: getNumberingSystem(lang),
  }).format(value);
}

export function formatDate(value, lang = "en", options = {}) {
  return new Intl.DateTimeFormat(getLocale(lang), {
    ...options,
    numberingSystem: getNumberingSystem(lang),
  }).format(value);
}

export function localizeDigits(value, lang = "en") {
  if (typeof value !== "string" || lang === "en") return value;

  const protectedValues = [];
  const protect = candidate => {
    if (protectedValues.length >= 0x1900) return candidate;
    const marker = String.fromCharCode(0xe000 + protectedValues.length);
    protectedValues.push(candidate);
    return marker;
  };
  const protectedText = value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, protect)
    .replace(/\+?\d[\d\s().-]*\d/g, candidate => (candidate.match(/\d/g) || []).length >= 10 ? protect(candidate) : candidate);
  const digits = DIGITS[lang] || DIGITS.en;

  return protectedText
    .replace(/\d/g, digit => digits[Number(digit)])
    .replace(/[\uE000-\uF8FF]/g, marker => protectedValues[marker.charCodeAt(0) - 0xe000]);
}
