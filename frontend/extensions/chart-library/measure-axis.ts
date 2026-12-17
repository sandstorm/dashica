/**
 * A tick of a time chart's y axis (`tickFormat`), shortened so that it fits the left margin: `10k`, `2.5M`; below
 * 1,000 as it is, a ratio too (`0.004`). The tooltips keep the exact number.
 */
export function formatMeasureTick(value: number): string {
  return compact.format(value).replace('K', 'k');
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 4 });
