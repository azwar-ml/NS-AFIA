import type { ReactNode } from 'react';
import type { ResearchCategorySlug } from '@/lib/research/types';
import './research-index.css';

/**
 * A cover drawn in code. No cover images were supplied, so each article gets a calm pattern:
 * the category chooses the pattern and a hash of the title varies it.
 * It is decoration only: no text, no data, hidden from screen readers.
 */

const WIDTH = 320;
const HEIGHT = 180;

/** FNV-1a. The same title always gives the same number, on the server and in the browser. */
function hashText(text: string) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Mulberry32: a small repeatable random number source. */
function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

type Random = () => number;
const between = (random: Random, low: number, high: number) => low + random() * (high - low);
const whole = (random: Random, low: number, high: number) => Math.floor(between(random, low, high + 1));
/** One decimal place keeps the markup short and identical on server and client. */
const round = (value: number) => Math.round(value * 10) / 10;

/** Macro & Policy: rings around one centre, like a cycle or a target. */
function rings(random: Random) {
  const centreX = round(between(random, 96, 224));
  const centreY = round(between(random, 62, 118));
  const step = round(between(random, 19, 25));
  const marked = whole(random, 2, 4);
  const angle = between(random, 0, Math.PI * 2);
  const markedRadius = step * marked;
  return <>
    {Array.from({ length: 9 }, (_, index) => {
      const ring = index + 1;
      return <circle key={ring} cx={centreX} cy={centreY} r={round(step * ring)} fill="none" stroke="currentColor"
        strokeWidth={ring === marked ? 1.75 : 1} opacity={ring === marked ? 0.9 : round(Math.max(0.1, 0.42 - ring * 0.035))}/>;
    })}
    <circle cx={centreX} cy={centreY} r="3" fill="currentColor" opacity="0.55"/>
    <circle cx={round(centreX + Math.cos(angle) * markedRadius)} cy={round(centreY + Math.sin(angle) * markedRadius)} r="5" fill="currentColor"/>
  </>;
}

/** Market Structure: a ruled grid with a few cells filled in. */
function grid(random: Random) {
  const cell = 36;
  const offsetX = whole(random, -30, -6);
  const offsetY = whole(random, -30, -6);
  const columns = Math.ceil((WIDTH - offsetX) / cell);
  const rows = Math.ceil((HEIGHT - offsetY) / cell);
  const taken = new Set<string>();
  const cells: ReactNode[] = [];
  const count = whole(random, 5, 7);
  while (cells.length < count) {
    const column = whole(random, 1, columns - 2);
    const row = whole(random, 1, rows - 2);
    const key = `${column}-${row}`;
    if (taken.has(key)) continue;
    taken.add(key);
    cells.push(<rect key={key} x={offsetX + column * cell} y={offsetY + row * cell} width={cell} height={cell} fill="currentColor" opacity={cells.length === 0 ? 0.85 : round(between(random, 0.1, 0.3))}/>);
  }
  return <>
    {cells}
    <g stroke="currentColor" strokeWidth="1" opacity="0.28">
      {Array.from({ length: columns + 1 }, (_, index) => <line key={'x' + index} x1={offsetX + index * cell} y1="0" x2={offsetX + index * cell} y2={HEIGHT}/>)}
      {Array.from({ length: rows + 1 }, (_, index) => <line key={'y' + index} x1="0" y1={offsetY + index * cell} x2={WIDTH} y2={offsetY + index * cell}/>)}
    </g>
  </>;
}

/** Sector Deep Dives: a row of columns of different heights. A shape, not a chart of anything. */
function bars(random: Random) {
  const count = 11;
  const width = 16;
  const gap = (WIDTH - 48 - count * width) / (count - 1);
  const marked = whole(random, 2, count - 3);
  let height = between(random, 40, 90);
  return <>
    {Array.from({ length: count }, (_, index) => {
      height = Math.min(128, Math.max(22, height + between(random, -34, 34)));
      return <rect key={index} x={round(24 + index * (width + gap))} y={round(152 - height)} width={width} height={round(height)} rx="2"
        fill="currentColor" opacity={index === marked ? 0.9 : round(between(random, 0.16, 0.34))}/>;
    })}
    <line x1="24" y1="152.5" x2={WIDTH - 24} y2="152.5" stroke="currentColor" strokeWidth="1" opacity="0.45"/>
  </>;
}

/** Institutional Flows: smooth lines moving the same way, one of them marked. */
function lines(random: Random) {
  const count = 7;
  const marked = whole(random, 2, 4);
  const lift = between(random, 14, 30) * (random() < 0.5 ? -1 : 1);
  const bend = round(between(random, 70, 130));
  return <>
    {Array.from({ length: count }, (_, index) => {
      const y = 28 + index * 21;
      const sway = lift * (1 - index * 0.07);
      const path = `M-10 ${round(y + sway)} C ${bend} ${round(y + sway)}, ${round(WIDTH - bend)} ${round(y - sway)}, ${WIDTH + 10} ${round(y - sway)}`;
      return <path key={index} d={path} fill="none" stroke="currentColor" strokeLinecap="round"
        strokeWidth={index === marked ? 2.25 : 1} opacity={index === marked ? 0.9 : round(0.2 + ((index * 7) % 4) * 0.06)}/>;
    })}
  </>;
}

/** Company Analysis: steps climbing from left to right, with a fainter flight behind. */
function steps(random: Random) {
  const flight = (count: number, startY: number, endY: number) => {
    const tread = (WIDTH + 20) / count;
    const rises = Array.from({ length: count }, () => between(random, 0.5, 1.5));
    const total = rises.reduce((sum, rise) => sum + rise, 0);
    let y = startY;
    let path = `M-10 ${round(y)}`;
    rises.forEach((rise, index) => {
      path += ` H${round(-10 + tread * (index + 1))}`;
      if (index < count - 1) {
        y -= ((startY - endY) * rise) / total;
        path += ` V${round(y)}`;
      }
    });
    return path;
  };
  const back = flight(whole(random, 4, 5), between(random, 118, 132), between(random, 22, 34));
  const front = flight(whole(random, 5, 7), between(random, 150, 162), between(random, 56, 70));
  return <>
    <path d={`${back} V${HEIGHT + 10} H-10 Z`} fill="currentColor" opacity="0.1"/>
    <path d={back} fill="none" stroke="currentColor" strokeWidth="1" opacity="0.35"/>
    <path d={`${front} V${HEIGHT + 10} H-10 Z`} fill="currentColor" opacity="0.16"/>
    <path d={front} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" opacity="0.9"/>
  </>;
}

/** Educational: a field of dots that grow towards one point, with a smaller echo elsewhere. */
function dots(random: Random) {
  const gap = 20;
  const focusX = between(random, 60, 260);
  const focusY = between(random, 40, 140);
  const reach = between(random, 62, 96);
  // The echo sits on the other side of the cover from the main point.
  const echoX = focusX < WIDTH / 2 ? between(random, 200, 290) : between(random, 30, 120);
  const echoY = between(random, 30, 150);
  const echoReach = between(random, 34, 52);
  const points: ReactNode[] = [];
  for (let y = 10; y < HEIGHT; y += gap) {
    for (let x = 10; x < WIDTH; x += gap) {
      const near = Math.max(
        0,
        1 - Math.hypot(x - focusX, y - focusY) / reach,
        0.55 * (1 - Math.hypot(x - echoX, y - echoY) / echoReach),
      );
      points.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={round(1.4 + near * 5)} fill="currentColor" opacity={round(0.24 + near * 0.66)}/>);
    }
  }
  return <>{points}</>;
}

const patterns: Record<ResearchCategorySlug, (random: Random) => ReactNode> = {
  'macro-policy': rings,
  'market-structure': grid,
  'sector-deep-dives': bars,
  'institutional-flows': lines,
  'company-analysis': steps,
  educational: dots,
};

export function ArticleCover({ category, title, className }: { category: ResearchCategorySlug; title: string; className?: string }) {
  const draw = patterns[category] ?? dots;
  return (
    <svg className={className ? `research-cover ${className}` : 'research-cover'} data-pattern={category}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {draw(randomFrom(hashText(`${category}:${title}`)))}
    </svg>
  );
}
