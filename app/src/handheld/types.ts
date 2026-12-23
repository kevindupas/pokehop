/** Colour of each type, in the order of the engine: Normal, Fighting, Flying… Fairy. */
const COLORS = [
  '#a5a68c',
  '#c8473c',
  '#9a8be8',
  '#a653a8',
  '#d9b65c',
  '#b3a045',
  '#a3b526',
  '#7560a3',
  '#a9abc6',
  '#ee7d33',
  '#5b8df0',
  '#6cbf4b',
  '#f0c62e',
  '#ee5b86',
  '#7fcfce',
  '#6d45ee',
  '#77604f',
  '#e88fb4',
]
export const typeColor = (id: number) => COLORS[id] ?? COLORS[0]
