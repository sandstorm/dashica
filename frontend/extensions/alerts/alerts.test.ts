// @vitest-environment jsdom
// Tests for alerts.ts: an alert group’s statuses and one alert’s history drawn from the widget’s data.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { settle, widgetTestbed } from '../../hosts/widgets/widgets-testing';
import { alerts, thresholdsOf } from './alerts';

let testbed: ReturnType<typeof widgetTestbed>;

beforeEach(() => {
  testbed = widgetTestbed();
  testbed.activate(alerts);
});

afterEach(() => testbed.dispose());

const T0 = Date.UTC(2026, 9, 29, 10);
const QUARTER = 15 * 60 * 1000;
const inView = async () => {
  testbed.resize(640);
  testbed.scrollIntoView();
  await settle();
};
const error = (widgetContainer: HTMLElement) => widgetContainer.querySelector('.d-widget-error')?.textContent;

describe('alerts', () => {
  it('draws the statuses of the group’s alerts once it is in view', async () => {
    testbed.serve('/p/shop/api/1/query', { alert_id_key: ['login_events'], start: [T0], end: [T0 + QUARTER], status: ['error'] });
    const { widgetContainer } = testbed.render({ type: 'alertOverview', props: { alertGroupPattern: 'shop%' }, dataUrl: '/p/shop/api/1' });
    await inView();
    expect(error(widgetContainer)).toBeUndefined();
    expect(widgetContainer.querySelector('.d-chart-frame__body svg')).not.toBeNull();
  });

  it('draws an alert’s history with its threshold', async () => {
    testbed.serve('/p/shop/api/2/query', { time: [T0, T0 + QUARTER], value: [3, 0] }, { 'X-Dashica-Alert-If': '{"value_lt":1}' });
    const { widgetContainer } = testbed.render({ type: 'alertDetail', props: { alertGroup: 'shop', alertKey: 'login_events', title: 'shop#login_events' }, dataUrl: '/p/shop/api/2' });
    await inView();
    expect(error(widgetContainer)).toBeUndefined();
    expect(widgetContainer.querySelectorAll('.d-chart-frame__body svg rect').length).toBeGreaterThan(0);
    expect(widgetContainer.querySelectorAll('.d-chart-frame__body svg g[stroke="red"] line')).toHaveLength(1);
  });

  it('scales an alert’s history to the bars in the time range: its query answers older ones too', async () => {
    const DAY = 96 * QUARTER;
    // an old spike, a bucket the range starts in, one inside
    testbed.serve(
      '/p/shop/api/2/query',
      { time: [T0 - 30 * DAY, T0 - QUARTER / 3, T0 + QUARTER], value: [30000, 200, 300] },
      { 'X-Dashica-Resolved-Time-Range': JSON.stringify({ from: T0, to: T0 + DAY }) },
    );
    const { widgetContainer } = testbed.render({ type: 'alertDetail', props: { alertGroup: 'shop', alertKey: 'login_events', title: 'shop#login_events' }, dataUrl: '/p/shop/api/2' });
    await inView();
    expect(error(widgetContainer)).toBeUndefined();
    const ticks = [...widgetContainer.querySelectorAll('svg g[aria-label="y-axis tick label"] text')].map((tick) => tick.textContent);
    expect(ticks.at(-1)).toBe('300');
    expect(widgetContainer.querySelectorAll('svg g[aria-label="rect"] rect')).toHaveLength(2);
  });

  it('shortens the large numbers of an alert’s y axis', async () => {
    testbed.serve('/p/shop/api/2/query', { time: [T0], value: [30000] });
    const { widgetContainer } = testbed.render({ type: 'alertDetail', props: { alertGroup: 'shop', alertKey: 'login_events', title: 'shop#login_events' }, dataUrl: '/p/shop/api/2' });
    await inView();
    expect([...widgetContainer.querySelectorAll('svg g[aria-label="y-axis tick label"] text')].map((tick) => tick.textContent).at(-1)).toBe('30k');
  });

  it('reads an alert’s thresholds from its answer, those set and not 0, none without the header', () => {
    expect(thresholdsOf({ headers: new Headers({ 'X-Dashica-Alert-If': '{"value_gt":10,"value_lt":1}' }) })).toEqual([10, 1]);
    expect(thresholdsOf({ headers: new Headers({ 'X-Dashica-Alert-If': '{"value_gt":null,"value_lt":0}' }) })).toEqual([]);
    expect(thresholdsOf({ headers: new Headers() })).toEqual([]);
  });
});
