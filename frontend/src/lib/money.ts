/** What a call to OpenRouter cost, in US dollars: small sums keep their digits ($0.0012), larger ones two ($1.25). */
export function usd(value: number, language: string): string {
  const digits = value === 0 ? 2 : value < 0.01 ? 4 : value < 1 ? 3 : 2
  return new Intl.NumberFormat(language, { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
}
