/**
 * Phone number utilities using libphonenumber-js (country codes, validation, format).
 */

import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  isValidPhoneNumber,
  type CountryCode,
} from 'libphonenumber-js';

export type PhoneCountryOption = {
  value: string
  label: string
  countryCode: string
  countryName: string
  /** Extra terms for search (aliases, dial code without +, etc.). */
  searchKeywords: string[]
}

/** Common search aliases beyond ISO code and display name. */
const PHONE_COUNTRY_ALIAS_MAP: Record<string, string[]> = {
  SA: ['ksa', 'saudi', 'saudi arabia', 'kingdom'],
  AE: ['uae', 'emirates', 'dubai', 'abu dhabi'],
  US: ['usa', 'america', 'united states of america', 'states'],
  GB: ['uk', 'britain', 'great britain', 'england', 'scotland', 'wales'],
  KR: ['korea', 'south korea', 'republic of korea'],
  KP: ['north korea', 'dprk'],
  CN: ['china', 'prc'],
  TW: ['taiwan'],
  HK: ['hong kong'],
  RU: ['russia'],
  NL: ['holland', 'netherlands', 'dutch'],
  CH: ['switzerland', 'swiss'],
  NZ: ['new zealand', 'kiwi'],
  CZ: ['czech', 'czechia', 'czech republic'],
  TR: ['turkey', 'turkiye'],
  EG: ['egypt'],
  QA: ['qatar'],
  KW: ['kuwait'],
  BH: ['bahrain'],
  OM: ['oman'],
  JO: ['jordan'],
  LB: ['lebanon'],
  IQ: ['iraq'],
  SY: ['syria'],
  YE: ['yemen'],
  PK: ['pakistan'],
  IN: ['india'],
  CA: ['canada'],
  AU: ['australia', 'oz'],
  IE: ['ireland', 'eire'],
  MX: ['mexico'],
  BR: ['brazil', 'brasil'],
  DE: ['germany', 'deutschland'],
  FR: ['france'],
  IT: ['italy', 'italia'],
  ES: ['spain', 'espana'],
  PT: ['portugal'],
  GR: ['greece'],
  IL: ['israel'],
  PS: ['palestine'],
  IR: ['iran'],
  AF: ['afghanistan'],
  MY: ['malaysia'],
  SG: ['singapore'],
  TH: ['thailand'],
  PH: ['philippines'],
  ID: ['indonesia'],
  VN: ['vietnam', 'viet nam'],
  JP: ['japan'],
}

const regionDisplayNames =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames !== "undefined"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null

function getCountryDisplayName(iso: string): string {
  try {
    return regionDisplayNames?.of(iso) ?? iso
  } catch {
    return iso
  }
}

function buildPhoneCountrySearchKeywords(
  countryCode: string,
  dialCode: string,
  countryName: string,
): string[] {
  const digits = dialCode.replace(/\D/g, '')
  const aliases = PHONE_COUNTRY_ALIAS_MAP[countryCode] ?? []
  const nameParts = countryName
    .toLowerCase()
    .split(/[\s,().-]+/)
    .filter((part) => part.length > 1)
  return Array.from(
    new Set([
      countryCode.toLowerCase(),
      dialCode.toLowerCase(),
      digits,
      countryName.toLowerCase(),
      ...nameParts,
      ...aliases.map((alias) => alias.toLowerCase()),
    ]),
  )
}

/** Flattened search string for cmdk CommandItem value. */
export function buildPhoneCountryCommandValue(opt: PhoneCountryOption): string {
  return [opt.value, opt.value.replace('+', ''), opt.countryCode, opt.countryName, ...opt.searchKeywords].join(
    ' ',
  )
}

/** Custom cmdk filter: country name, ISO code, dial code (+966 / 966), and aliases. */
export function phoneCountryCommandFilter(value: string, search: string): number {
  const query = search.trim().toLowerCase().replace(/^\+/, '')
  if (!query) return 1
  const haystack = value.toLowerCase()
  if (haystack.includes(query)) return 1
  if (/^\d+$/.test(query) && haystack.includes(`+${query}`)) return 1
  return 0
}

/**
 * List of phone country options — one row per country so shared dial codes (e.g. +1) stay searchable.
 */
export function getPhoneCountryOptions(): PhoneCountryOption[] {
  const countries = getCountries();
  const options: PhoneCountryOption[] = countries.map((countryCode) => {
    const callingCode = getCountryCallingCode(countryCode);
    const value = `+${callingCode}`;
    const countryName = getCountryDisplayName(countryCode)
    return {
      value,
      label: value,
      countryCode,
      countryName,
      searchKeywords: buildPhoneCountrySearchKeywords(countryCode, value, countryName),
    }
  });
  options.sort(
    (a, b) => a.countryName.localeCompare(b.countryName) || a.value.localeCompare(b.value) || a.countryCode.localeCompare(b.countryCode),
  );
  return options;
}

const DEFAULT_DIAL_CODE = "+966"

/** Normalize typed dial code to +digits (empty allowed while editing). */
export function normalizePhoneCountryCode(raw: string, allowEmpty = false): string {
  const trimmed = raw.trim();
  if (!trimmed) return allowEmpty ? "" : DEFAULT_DIAL_CODE;
  const digits = trimmed.replace(/^\+/, "").replace(/\D/g, "");
  if (!digits) return allowEmpty ? "" : DEFAULT_DIAL_CODE;
  return `+${digits}`;
}

/** Resolve display metadata for a dial code (flag, ISO, name). */
export function resolvePhoneCountryOption(
  dialCode: string,
  options?: PhoneCountryOption[],
): PhoneCountryOption | undefined {
  const normalized = normalizePhoneCountryCode(dialCode, true)
  const list = options ?? getPhoneCountryOptions()
  const exact = list.find((opt) => opt.value === normalized)
  if (exact) return exact
  const partial = [...list]
    .filter((opt) => normalized.startsWith(opt.value) || opt.value.startsWith(normalized))
    .sort((a, b) => b.value.length - a.value.length)[0]
  return partial
}

/**
 * Validate a phone number (full international or national with default country).
 */
export function isValidPhone(value: string, defaultCountry?: CountryCode): boolean {
  if (!value || typeof value !== 'string') return false;
  return isValidPhoneNumber(value.trim(), defaultCountry);
}

/**
 * Parse and format to E.164 (e.g. +1234567890). Returns null if invalid.
 */
export function formatPhoneE164(value: string, defaultCountry?: CountryCode): string | null {
  if (!value || typeof value !== 'string') return null;
  const parsed = parsePhoneNumberFromString(value.trim(), defaultCountry);
  return parsed && isValidPhoneNumber(value.trim(), defaultCountry) ? parsed.format('E.164') : null;
}

/**
 * Build and validate a phone from country calling code + national number.
 * Strips non-digits from the national part before validation (matches backend).
 */
export function buildAndValidatePhone(callingCode: string, nationalNumber: string): string | null {
  if (!callingCode?.trim() || !nationalNumber?.trim()) return null;
  const raw = `${callingCode.replace(/\s/g, '')}${nationalNumber.replace(/\D/g, '')}`;
  return formatPhoneE164(raw);
}

export type PhoneFieldParts = {
  phone: string
  phoneCountryCode: string
  phoneNumber: string
};

/**
 * Validate country code + national number and return API-ready phone fields (E.164 + parts).
 */
export function buildPhoneFieldsFromParts(
  callingCode: string,
  nationalNumber: string,
): PhoneFieldParts | null {
  const e164 = buildAndValidatePhone(callingCode, nationalNumber);
  if (!e164) return null;
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) return null;
  return {
    phone: e164,
    phoneCountryCode: `+${parsed.countryCallingCode}`,
    phoneNumber: parsed.nationalNumber,
  };
}
