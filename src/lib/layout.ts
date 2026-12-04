/** Movable-tile layout: seven fixed slots, tiles can be swapped between them.
 *
 * Slot geometry (matches Dashboard):
 *   0: top-left (large)      1: top-right upper
 *   2: top-right lower       3: mid-left
 *   4: mid-right             5: bottom-left (Processes)
 *   6: bottom-right (Network)
 */

export type TileId = 'cpu' | 'gpu' | 'mem' | 'net' | 'disk' | 'proc' | 'agents';
export type Dir = 'up' | 'down' | 'left' | 'right';

// Agents is tile #1: sessions get the large top-left slot by default
export const DEFAULT_LAYOUT: TileId[] = ['agents', 'gpu', 'mem', 'cpu', 'disk', 'proc', 'net'];
export const SLOT_COUNT = DEFAULT_LAYOUT.length;

export interface TileState {
  /** slot index -> tile occupying it */
  layout: TileId[];
  /** currently selected slot */
  sel: number;
  /** tiles turned off (Ctrl+1..7); they keep their slot in the layout, but
   *  are not drawn — neighbouring tiles take over their space */
  hidden?: TileId[];
}

/** Human-readable tile names, for placeholders and hints. */
export const TILE_NAMES: Record<TileId, string> = {
  cpu: 'CPU', gpu: 'GPU', mem: 'Memory', net: 'Network', disk: 'Disk', proc: 'Processes',
  agents: 'Agents',
};

/** Spatial neighbours of each slot; null = no slot in that direction. */
const NEIGHBORS: Record<Dir, (number | null)[]> = {
  up:    [null, null, 1,    0,    2,    3],
  down:  [3,    2,    4,    5,    5,    null],
  left:  [null, 0,    0,    null, 3,    null],
  right: [1,    null, null, 4,    null, null],
};

/** Spatial neighbours for all seven slots. Slots 0–4 keep the original
 *  geometry; the bottom row is split: 5 (Processes) ↔ 6 (Agents), each
 *  hanging under its side of the mid row. */
const NEIGHBORS7: Record<Dir, (number | null)[]> = {
  up: [...NEIGHBORS.up.slice(0, 5), 3, 4],
  down: [NEIGHBORS.down[0], NEIGHBORS.down[1], NEIGHBORS.down[2], 5, 6, null, null],
  left: [...NEIGHBORS.left.slice(0, 5), null, 5],
  right: [...NEIGHBORS.right.slice(0, 5), 6, null],
};

/** Swap the selected tile with its neighbour in `dir`; selection follows it.
 *  Returns the same state when there is no neighbour (edge of the grid). */
export function moveTile(state: TileState, dir: Dir): TileState {
  const target = NEIGHBORS7[dir][state.sel];
  if (target == null) return state;
  const layout = state.layout.slice();
  [layout[state.sel], layout[target]] = [layout[target], layout[state.sel]];
  return { ...state, layout, sel: target };
}

/** Toggle the tile occupying `slot` on/off (Ctrl+1..7, slot is 0-based).
 *  The tile keeps its slot either way; hidden tiles vanish and their
 *  neighbours grow into the freed space until it is toggled back on. */
export function toggleTile(state: TileState, slot: number): TileState {
  const id = state.layout[slot];
  if (!id) return state;
  const hidden = state.hidden ?? [];
  return {
    ...state,
    hidden: hidden.includes(id) ? hidden.filter((t) => t !== id) : [...hidden, id],
  };
}

/** Cycle the selection through the slots (Tab / Shift+Tab). */
export function cycleSelection(state: TileState, backwards = false): TileState {
  const step = backwards ? SLOT_COUNT - 1 : 1;
  return { ...state, sel: (state.sel + step) % SLOT_COUNT };
}
