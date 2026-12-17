// Tests for measure-axis.ts: large numbers shortened, small ones and ratios as they are.
import { expect, it } from 'vitest';
import { formatMeasureTick } from './measure-axis';

it('shortens numbers from 1,000 on, and writes smaller ones and ratios out', () => {
  expect([0, 0.004, 0.1, 350, 1000, 1500, 10000, 12500, 350000, 2500000, -20000].map(formatMeasureTick)).toEqual(['0', '0.004', '0.1', '350', '1k', '1.5k', '10k', '12.5k', '350k', '2.5M', '-20k']);
});
