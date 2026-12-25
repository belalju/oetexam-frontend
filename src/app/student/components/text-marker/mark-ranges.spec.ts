import { addMark, removeMark } from './mark-ranges';

describe('mark ranges', () => {
  it('keeps separate marks in order', () => {
    expect(addMark([{ start: 10, end: 15 }], { start: 0, end: 5 })).toEqual([
      { start: 0, end: 5 },
      { start: 10, end: 15 },
    ]);
  });

  it('merges every mark the new one overlaps or touches', () => {
    const marks = [
      { start: 0, end: 5 },
      { start: 8, end: 12 },
      { start: 20, end: 25 },
    ];
    expect(addMark(marks, { start: 5, end: 9 })).toEqual([
      { start: 0, end: 12 },
      { start: 20, end: 25 },
    ]);
  });

  it('splits a mark when its middle is cleared', () => {
    expect(removeMark([{ start: 0, end: 10 }], { start: 3, end: 6 })).toEqual([
      { start: 0, end: 3 },
      { start: 6, end: 10 },
    ]);
  });

  it('removes a mark that is fully cleared', () => {
    expect(removeMark([{ start: 3, end: 6 }], { start: 0, end: 10 })).toEqual([]);
  });
});
