// @vitest-environment jsdom
// Tests for legend-filter.ts: an entry per value of an ordinal color scale in Plot's colors; a click adding a value to
// the picked ones or taking it away, Reset (shown only while some are picked) emptying them; the chart showing only
// the picked values' rows, in the colors and with the entries it has unfiltered; while the data lacks every pick, all
// rows, the picks named and Reset, narrowed again once they return; Plot's own legend for any other scale, none unless
// the chart's color asks for one.
import * as Plot from '@observablehq/plot';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawPlotWithLegend, type LegendKeep } from './legend-filter';

const rows = [
  { region: 'eu', level: 'info', cnt: 3 },
  { region: 'eu', level: 'error', cnt: 1 },
  { region: 'us', level: 'warn', cnt: 5 },
];

/** A bar chart of `rows` by region, filled by level, drawn with `selection` picked; `selected` what its clicks pick. */
function draw(selection: ReadonlySet<unknown>, color: Plot.ScaleOptions = { legend: true }, data: readonly object[] = rows, fill = 'level') {
  const selected: ReadonlySet<unknown>[] = [];
  const chartElement = drawPlotWithLegend(fill, { legendSelection: selection, onLegendSelect: (next) => selected.push(next) }, (keep: LegendKeep | undefined) => ({
    color,
    marks: [Plot.barY(data, { x: 'region', y: 'cnt', fill, filter: keep })],
  }));
  return { chartElement, selected };
}

const entries = (chartElement: Element) => [...chartElement.querySelectorAll<HTMLButtonElement>('.d-legend-filter__entry')];
const entry = (chartElement: Element, label: string) => entries(chartElement).find((entryElement) => entryElement.textContent?.trim() === label)!;
const pressed = (chartElement: Element) => entries(chartElement).filter((entryElement) => entryElement.getAttribute('aria-pressed') === 'true').map((entryElement) => entryElement.textContent?.trim());
const absent = (chartElement: Element) => chartElement.querySelector('.d-legend-filter__absent')?.textContent?.trim();
const reset = (chartElement: Element) => chartElement.querySelector<HTMLButtonElement>('.d-legend-filter__reset');
const bars = (chartElement: Element) => [...chartElement.querySelectorAll('g[aria-label="bar"] rect')].map((barElement) => barElement.getAttribute('fill'));
const swatches = (chartElement: Element) => Object.fromEntries(entries(chartElement).map((entryElement) => [entryElement.textContent?.trim(), entryElement.querySelector<HTMLElement>('.d-legend-filter__swatch')!.style.background]));

afterEach(() => vi.restoreAllMocks());

describe('drawPlotWithLegend', () => {
  it('shows an entry per value in its color, none picked, all rows and no Reset', () => {
    const { chartElement } = draw(new Set());
    expect(entries(chartElement).map((entryElement) => entryElement.textContent?.trim())).toEqual(['error', 'info', 'warn']);
    expect(pressed(chartElement)).toEqual([]);
    expect(bars(chartElement)).toHaveLength(3);
    expect(reset(chartElement)).toBeNull();
    // Plot's own legend is left out
    expect(chartElement.querySelector('[class*="-swatches"]')).toBeNull();
  });

  it('adds a clicked value to the picked ones, and takes a picked one away', () => {
    const none = draw(new Set());
    entry(none.chartElement, 'info').click();
    expect(none.selected).toEqual([new Set(['info'])]);
    const one = draw(new Set(['info']));
    entry(one.chartElement, 'warn').click();
    expect(one.selected).toEqual([new Set(['info', 'warn'])]);
    const two = draw(new Set(['info', 'warn']));
    entry(two.chartElement, 'info').click();
    expect(two.selected).toEqual([new Set(['warn'])]);
  });

  it('shows only the picked values’ rows, in the colors and with the entries it has unfiltered', () => {
    const all = draw(new Set()).chartElement;
    const { chartElement } = draw(new Set(['info', 'warn']));
    expect(pressed(chartElement)).toEqual(['info', 'warn']);
    expect(entries(chartElement)).toHaveLength(3);
    expect(swatches(chartElement)).toEqual(swatches(all));
    expect(bars(chartElement)).toEqual([swatches(all).info, swatches(all).warn].map((background) => rgbToHex(background)));
  });

  it('empties the picked ones with Reset, shown while some are', () => {
    const { chartElement, selected } = draw(new Set(['error']));
    reset(chartElement)!.click();
    expect(selected).toEqual([new Set()]);
  });

  it('shows all while the data lacks every pick, naming the picks, with Reset', () => {
    const { chartElement, selected } = draw(new Set(['debug']));
    expect(bars(chartElement)).toHaveLength(3);
    expect(pressed(chartElement)).toEqual([]);
    expect(absent(chartElement)).toBe('Picked: debug (no data)');
    reset(chartElement)!.click();
    expect(selected).toEqual([new Set()]);
  });

  it('narrows the chart again once a pick’s values return', () => {
    const without = draw(new Set(['error']), { legend: true }, rows.filter((row) => row.level !== 'error')).chartElement;
    expect(bars(without)).toHaveLength(2);
    expect(absent(without)).toBe('Picked: error (no data)');
    const { chartElement } = draw(new Set(['error']));
    expect(bars(chartElement)).toHaveLength(1);
    expect(pressed(chartElement)).toEqual(['error']);
    expect(absent(chartElement)).toBeUndefined();
  });

  it('draws no legend when the chart’s color asks for none', () => {
    const { chartElement } = draw(new Set(), { legend: false });
    expect(chartElement.tagName).toBe('svg');
    expect(entries(chartElement)).toEqual([]);
  });

  it('draws Plot’s own legend for a color scale other than ordinal', () => {
    // Plot paints a color legend's ramp on a canvas, which jsdom cannot draw on
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect() {} } as unknown as CanvasRenderingContext2D);
    const { chartElement } = draw(new Set(), { legend: true }, rows, 'cnt');
    expect(entries(chartElement)).toEqual([]);
    // the ramp above the chart
    expect([...chartElement.children].map((childElement) => childElement.tagName)).toEqual(['svg', 'svg']);
    expect(chartElement.firstElementChild!.textContent).toContain('cnt');
  });
});

/** jsdom reads `style.background` back as `rgb(…)`, Plot's fills are `#…`. */
function rgbToHex(color: string): string {
  const [r, g, b] = color.match(/\d+/g)!.map(Number);
  return `#${[r, g, b].map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}
