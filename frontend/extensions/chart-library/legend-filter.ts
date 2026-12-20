import * as Plot from '@observablehq/plot';
import { html } from 'htl';
import type { DrawOptions } from './chart-frame';
import './legend-filter.css';

/**
 * A Plot chart whose color legend narrows it to the series the viewer picks, for this chart only: a click on an entry
 * adds its value to the picked ones or takes it away, "Reset" shows all again. `plotOptions` gives the chart's options
 * for `keep`, the rows to show, which the chart passes as its marks' `filter`; `undefined` while all show. Plot infers
 * the scales' domains before that filter (its `filter` option's documentation), so the colors and the entries stay.
 * The picks are the frame's (`options.legendSelection`, see ChartFrame) and outlive a refresh: while the data lacks
 * every one, the chart shows all and the legend names them, with Reset; they narrow it again once their values return.
 * `field` is the column on the color scale (a fill, a stroke). An ordinal color scale gets this legend, any
 * other Plot's own, and only when `color.legend` asks for one. Every Plot chart with a color field draws through it.
 */
export function drawPlotWithLegend(
  field: string | undefined,
  { legendSelection, onLegendSelect }: Pick<DrawOptions, 'legendSelection' | 'onLegendSelect'>,
  plotOptions: (keep: LegendKeep | undefined) => Plot.PlotOptions,
): Element {
  const keep: LegendKeep | undefined = field && legendSelection.size > 0 ? (row) => legendSelection.has(row[field]) : undefined;
  let chartOptions = plotOptions(keep);
  // drawn without Plot's legend, which this one replaces; Plot's for a scale other than ordinal, see below
  const plotted = () => Plot.plot({ ...chartOptions, color: { ...chartOptions.color, legend: false } });
  let plotElement = plotted();
  if (!chartOptions.color?.legend) return plotElement;
  const scale = plotElement.scale('color');
  if (!scale) return plotElement;
  if (scale.type !== 'ordinal' || !field) return html`<div class="d-legend-filter">${plotElement.legend('color')}${plotElement}</div>`;

  const domain = scale.domain as readonly unknown[];
  const picked = new Set(domain.filter((value) => legendSelection.has(value)));
  const absent = picked.size === 0 ? [...legendSelection] : [];
  if (absent.length > 0) {
    chartOptions = plotOptions(undefined);
    plotElement = plotted();
  }
  const toggled = (value: unknown) => {
    const selection = new Set(picked);
    if (!selection.delete(value)) selection.add(value);
    return selection;
  };
  return html`<div class="d-legend-filter">
    <div class="d-legend-filter__legend">
      ${domain.map(
        (value) => html`<button type="button" class="d-legend-filter__entry" aria-pressed=${String(picked.has(value))} onclick=${() => onLegendSelect(toggled(value))}>
          <span class="d-legend-filter__swatch" style=${{ background: String(scale.apply(value)) }}></span>${String(value)}
        </button>`,
      )}
      ${absent.length > 0 ? html`<span class="d-legend-filter__absent">Picked: ${absent.map(String).join(', ')} (no data)</span>` : null}
      ${legendSelection.size > 0 ? html`<button type="button" class="d-button d-button--ghost d-legend-filter__reset" onclick=${() => onLegendSelect(new Set())}>Reset</button>` : null}
    </div>
    ${plotElement}
  </div>`;
}

/** Whether the chart shows `row`, one of the rows of its data: whether the row's value of the legend's field is picked. */
export type LegendKeep = (row: Record<string, unknown>) => boolean;
