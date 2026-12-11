// Prices shown on the site. Placeholders until billing is finalised; change them here only.
// Copy for plans lives in the i18n dictionaries (pricing.*).
export const PRICES = {
  monthly: 12, // USD per month, billed monthly
  yearly: 96, // USD per year, billed yearly
} as const;

export const YEARLY_PER_MONTH = PRICES.yearly / 12;
export const YEARLY_SAVING_PCT = Math.round((1 - PRICES.yearly / (PRICES.monthly * 12)) * 100);
