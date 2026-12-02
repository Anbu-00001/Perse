// Strengths written as an amount in a volume ("40 mg/0.8 mL", "40mg/0.8mL",
// "40 mg per 0.8 mL"). Some labels give different storage days for strengths
// of one product (Hyrimoz: 21 days for 40 mg/0.8 mL, 14 for 40 mg/0.4 mL).
const STRENGTH = /(?<![\d.])(\d+(?:\.\d+)?)\s*mg\s*(?:\/|per|in)\s*(\d*\.?\d+)\s*m[lL](?![A-Za-z])/g;

/** Strengths named in text, written one way: "40 mg/0.8 mL". */
export function findStrengths(text) {
  return [...new Set([...String(text ?? '').matchAll(STRENGTH)].map((m) => `${Number(m[1])} mg/${Number(m[2])} mL`))];
}
