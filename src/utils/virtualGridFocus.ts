/**
 * Pure Data-Driven Roving Focus math for virtualized multi-column grids (Wave 41).
 * Implements XAG 112: strict NO wrap-around at all 4 grid boundaries.
 */

export type GridNavDirection = 'up' | 'down' | 'left' | 'right' | 'home' | 'end';

export interface ComputeNextGridIndexInput {
  currentIndex: number;
  totalItems: number;
  columns: number;
  direction: GridNavDirection;
}

/**
 * Returns the 0-based virtualized row index containing `itemIndex`.
 */
export function getRowIndexForItem(itemIndex: number, columns: number): number {
  const safeCols = Math.max(1, Math.floor(Number.isFinite(columns) ? columns : 1));
  const safeIdx = Math.max(0, Math.floor(Number.isFinite(itemIndex) ? itemIndex : 0));
  return Math.floor(safeIdx / safeCols);
}

/**
 * Resolves responsive column count for the 300-item Gacha grid.
 * Mobile (375px) => 2 columns; Desktop (1280px) => 4–5 columns.
 */
export function resolveGridColumnsForWidth(width: number): number {
  if (!Number.isFinite(width) || width < 540) return 2;
  if (width < 780) return 3;
  if (width < 1020) return 4;
  return 5;
}

/**
 * Computes the next focused grid item index with strict XAG 112 no-wrap boundaries:
 * - At left edge (`col === 0`), `'left'` stays at `currentIndex`.
 * - At right edge (`col === cols - 1` or last item), `'right'` stays at `currentIndex`.
 * - At top row (`row === 0`), `'up'` stays at `currentIndex`.
 * - At bottom row (`row >= totalRows - 1`), `'down'` stays at `currentIndex`.
 * - Moving `'down'` into a partial final row clamps cleanly to `totalItems - 1`.
 */
export function computeNextGridIndex({
  currentIndex,
  totalItems,
  columns,
  direction,
}: ComputeNextGridIndexInput): number {
  const safeTotal = Math.max(0, Math.floor(Number.isFinite(totalItems) ? totalItems : 0));
  if (safeTotal === 0) return 0;

  const safeCols = Math.max(1, Math.floor(Number.isFinite(columns) ? columns : 1));
  const maxIndex = safeTotal - 1;
  const clampedCurrent = Math.max(
    0,
    Math.min(maxIndex, Math.floor(Number.isFinite(currentIndex) ? currentIndex : 0))
  );

  const row = Math.floor(clampedCurrent / safeCols);
  const col = clampedCurrent % safeCols;
  const totalRows = Math.ceil(safeTotal / safeCols);

  switch (direction) {
    case 'home':
      return 0;
    case 'end':
      return maxIndex;
    case 'left':
      if (col === 0) return clampedCurrent;
      return clampedCurrent - 1;
    case 'right':
      if (col >= safeCols - 1 || clampedCurrent >= maxIndex) return clampedCurrent;
      return clampedCurrent + 1;
    case 'up':
      if (row === 0) return clampedCurrent;
      return clampedCurrent - safeCols;
    case 'down':
      if (row >= totalRows - 1) return clampedCurrent;
      return Math.min(maxIndex, clampedCurrent + safeCols);
    default:
      return clampedCurrent;
  }
}
