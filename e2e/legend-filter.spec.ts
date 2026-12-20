// Tests for a chart's legend: a click on an entry shows only that value's bars, a second entry adds its own, Reset
// shows all again; the other charts on the page stay as they are, and no filter chip appears.
//
// The page defaults to the Sandstorm instance's "/templates/oekokiste-caddy-ingress" over the last 7 days, its time bar
// chart "HTTP non-2xx status by type" (a fill per status type, at least two in that week). Others:
// DASHICA_E2E_LEGEND_PAGE, DASHICA_E2E_LEGEND_CHART.
import {expect, test} from '@playwright/test';

const PAGE = process.env.DASHICA_E2E_LEGEND_PAGE || '/templates/oekokiste-caddy-ingress';
const CHART = process.env.DASHICA_E2E_LEGEND_CHART || 'HTTP non-2xx status by type';

test('a click on a legend entry narrows that chart to the picked values; Reset shows all again', async ({page}) => {
    await page.goto(`${PAGE}?time=168h`);
    const frame = page.locator('.d-chart-frame', {has: page.getByText(CHART, {exact: true})}).first();
    await frame.scrollIntoViewIfNeeded();
    const entries = frame.locator('.d-legend-filter__entry');
    await expect(entries.nth(1)).toBeVisible();
    const bars = frame.locator('g[aria-label="rect"] rect');
    const all = await bars.count();
    const elsewhere = await page.locator('.d-chart-frame svg').count();

    await entries.nth(0).click();
    await expect(entries.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(entries.nth(1)).toHaveAttribute('aria-pressed', 'false');
    const one = await bars.count();
    expect(one).toBeLessThan(all);

    await entries.nth(1).click();
    await expect(entries.nth(1)).toHaveAttribute('aria-pressed', 'true');
    expect(await bars.count()).toBeGreaterThan(one);
    // this chart only: no filter chip, the other charts still drawn
    await expect(page.locator('.d-filter-chip')).toHaveCount(0);
    await expect(page.locator('.d-chart-frame svg')).toHaveCount(elsewhere);

    await frame.getByRole('button', {name: 'Reset'}).click();
    await expect(frame.getByRole('button', {name: 'Reset'})).toHaveCount(0);
    await expect(bars).toHaveCount(all);
});
