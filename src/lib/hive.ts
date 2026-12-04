/** New Relic-style hive layout: nodes packed as interlocking hexagon rows.
 *
 * Even rows start at column 0, odd rows are indented two cells, so the
 * hexagons "nest" like New Relic's cluster node maps:
 *   ⬢ ⬢ ⬢ ⬢ ⬢
 *     ⬢ ⬢ ⬢ ⬢
 *   ⬢ ⬢ ⬢ ⬢ ⬢
 */

export interface HiveRow<T> {
  nodes: T[];
  /** leading spaces — odd rows are indented to interlock */
  indent: number;
}

/** Cells per node: the hexagon plus a gap. */
export const HIVE_PITCH = 2;
const ODD_INDENT = 1;

/** How many hexagons fit on a row of the given parity inside `width` cells. */
export function hiveRowCapacity(width: number, row: number): number {
  const indent = row % 2 === 1 ? ODD_INDENT : 0;
  return Math.max(0, Math.floor((width - indent + 1) / HIVE_PITCH));
}

/** Pack `count` nodes into interlocking rows that fit `width` cells. */
export function packHive<T>(items: T[], width: number, maxRows = Infinity): HiveRow<T>[] {
  const rows: HiveRow<T>[] = [];
  let i = 0;
  while (i < items.length && rows.length < maxRows) {
    const r = rows.length;
    const cap = hiveRowCapacity(width, r);
    if (cap <= 0) break;
    rows.push({ nodes: items.slice(i, i + cap), indent: r % 2 === 1 ? ODD_INDENT : 0 });
    i += cap;
  }
  return rows;
}

/** How many rows `count` nodes need at `width` cells. */
export function hiveRowCount(count: number, width: number): number {
  let left = count;
  let r = 0;
  while (left > 0) {
    const cap = hiveRowCapacity(width, r);
    if (cap <= 0) return r;
    left -= cap;
    r++;
  }
  return r;
}

/** A hexagon-shaped hive of `rows` rows (1, 2, …, rows, …, 2, 1 nodes),
 *  centred inside `width` cells — the "whole thing as one hive" shape. */
export function hexHiveRows<T>(items: T[], width: number, rows: number): HiveRow<T>[] {
  const sizes: number[] = [];
  for (let r = 0; r < rows; r++) sizes.push(r + 1);
  for (let r = rows - 2; r >= 0; r--) sizes.push(r + 1);
  const out: HiveRow<T>[] = [];
  let i = 0;
  for (const size of sizes) {
    const nodes = items.slice(i, i + size);
    i += size;
    if (nodes.length === 0) break;
    const rowWidth = nodes.length * HIVE_PITCH - 1;
    const indent = Math.max(0, Math.floor((width - rowWidth) / 2));
    out.push({ nodes, indent });
  }
  return out;
}
