import { h, type FunctionalComponent } from 'vue'

const P: Record<string, string> = {
  orbit: "<circle cx=\"12\" cy=\"12\" r=\"3\"/><ellipse cx=\"12\" cy=\"12\" rx=\"10\" ry=\"4.5\" transform=\"rotate(-20 12 12)\"/><circle cx=\"20\" cy=\"6\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>",
  layers: "<path d=\"M12 3 3 8l9 5 9-5-9-5Z\"/><path d=\"m3 12 9 5 9-5\"/><path d=\"m3 16 9 5 9-5\"/>",
  cpu: "<rect x=\"6\" y=\"6\" width=\"12\" height=\"12\" rx=\"2\"/><rect x=\"9.5\" y=\"9.5\" width=\"5\" height=\"5\" rx=\"1\"/><path d=\"M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3\"/>",
  cube: "<path d=\"m12 2 9 5v10l-9 5-9-5V7l9-5Z\"/><path d=\"M3 7l9 5 9-5M12 12v10\"/>",
  radar: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/><path d=\"M12 12 19 5\"/><circle cx=\"12\" cy=\"12\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>",
  waves: "<path d=\"M2 12h3M19 12h3\"/><path d=\"M6 8a6 6 0 0 0 0 8M9.5 5a10 10 0 0 0 0 14M18 8a6 6 0 0 1 0 8M14.5 5a10 10 0 0 1 0 14\"/>",
  chip: "<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"3\"/><path d=\"M8 8h8v8H8z\"/><path d=\"M9 1.5v2.5M15 1.5v2.5M9 20v2.5M15 20v2.5M1.5 9H4M1.5 15H4M20 9h2.5M20 15h2.5\"/>",
  arcade: "<rect x=\"2\" y=\"7\" width=\"20\" height=\"11\" rx=\"4\"/><path d=\"M7 11v3M5.5 12.5h3\"/><circle cx=\"16\" cy=\"12\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"18.6\" cy=\"14\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>",
  id: "<rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"3\"/><circle cx=\"9\" cy=\"11\" r=\"2.2\"/><path d=\"M5.5 17c.6-1.7 2-2.5 3.5-2.5s2.9.8 3.5 2.5M14.5 9.5H18M14.5 13H18\"/>",
  search: "<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.5-3.5\"/>",
  bolt: "<path d=\"M13 2 4 14h6l-1 8 9-12h-6l1-8Z\"/>",
  pulse: "<path d=\"M2 12h4l2.5-7 4 14L15 9l2 3h5\"/>",
  globe: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18\"/>",
  link: "<path d=\"M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1\"/><path d=\"M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1\"/>",
  check: "<path d=\"m4 12 5 5L20 6\"/>",
  x: "<path d=\"M6 6l12 12M18 6 6 18\"/>",
  play: "<path d=\"M7 4v16l13-8-13-8Z\"/>",
  target: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"1.4\" fill=\"currentColor\" stroke=\"none\"/>",
  grid: "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1.5\"/>",
  star: "<path d=\"m12 2 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2Z\"/>",
  arrow: "<path d=\"M5 12h14M13 6l6 6-6 6\"/>",
  reset: "<path d=\"M3 12a9 9 0 1 0 3-6.7\"/><path d=\"M3 4v5h5\"/>",
  book: "<path d=\"M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z\"/><path d=\"M4 19a2 2 0 0 0 2 2h13v-2\"/>",
}

export const Icon: FunctionalComponent<{ name: string; size?: number }> = (props) => {
  const d = P[props.name] ?? P.star
  return h('svg', {
    viewBox: '0 0 24 24', width: props.size ?? 18, height: props.size ?? 18, fill: 'none',
    stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    'aria-hidden': 'true', innerHTML: d
  })
}

export const ICON_NAMES = Object.keys(P)
