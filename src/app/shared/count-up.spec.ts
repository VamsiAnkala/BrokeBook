import { describe, expect, it } from 'vitest';
import { odometerCells } from './count-up';

describe('odometerCells', () => {
  it('turns digits into drums and leaves symbols fixed', () => {
    const cells = odometerCells('₹1,27,768');
    expect(cells.map((c) => c.digit)).toEqual([null, 1, null, 2, 7, null, 7, 6, 8]);
    expect(cells[0].char).toBe('₹');
  });

  it('keys columns from the right so a digit keeps its column when the number grows', () => {
    const small = odometerCells('₹768');
    const big = odometerCells('₹1,27,768');
    const keys = (cells: ReturnType<typeof odometerCells>) => cells.filter((c) => c.digit !== null).map((c) => c.key);
    expect(keys(big).slice(-3)).toEqual(keys(small));
  });

  it('settles the rightmost digit first', () => {
    const cells = odometerCells('₹99');
    expect(cells[2].delay).toBeLessThan(cells[1].delay);
  });
});
