/* eslint-disable react-refresh/only-export-components */
/**
 * The illustrations for days without a photo, every
 * motif at four times of day and in four seasons. Which motifs exist, their group and whether they are indoors stands
 * in `catalog.json`; here is only how each one is drawn. A new motif: an entry in the catalog, a drawing here, its name
 * in the languages (`covers.motifs`). The tests find any of the three missing.
 */
import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { MOTIFS, SEASONS, TIMES, type Season, type Time } from './suggest'

type Pal = {
  ground: string
  ground2: string
  tree: string
  tree2: string
  bloom: string
  snow: boolean
  night: boolean
  dusk: boolean
  sun: string
}

const SKY: Record<Time, [string, string]> = {
  morgen: ['#f9d5c0', '#cfe3ee'],
  tag: ['#a7cde6', '#eaf2ef'],
  abend: ['#f2a679', '#7b4f79'],
  nacht: ['#1d2747', '#3b2f55'],
}
const GROUND: Record<Season, Omit<Pal, 'snow' | 'night' | 'dusk' | 'sun'>> = {
  fruehling: { ground: '#a9d08b', ground2: '#8cbc72', tree: '#7fb069', tree2: '#9cc785', bloom: '#f4a7b9' },
  sommer: { ground: '#8fbf5a', ground2: '#e2c25a', tree: '#4f8a3c', tree2: '#6aa04a', bloom: '#f2d16b' },
  herbst: { ground: '#c98a4b', ground2: '#b5693a', tree: '#d9692f', tree2: '#e8a33a', bloom: '#c4512a' },
  winter: { ground: '#eef2f5', ground2: '#d6dde5', tree: '#8d9aa6', tree2: '#b7c2cc', bloom: '#ffffff' },
}

type Drawing = (p: Pal, time: Time) => ReactNode

const Sun = ({ p, x, y, r = 12 }: { p: Pal; x: number; y: number; r?: number }) =>
  p.night ? (
    <>
      <circle cx={x} cy={y} r={r * 0.8} fill="#f4f1e1" />
      <circle cx={x + r * 0.35} cy={y - r * 0.2} r={r * 0.7} fill="#28304f" />
      {[
        [18, 14],
        [44, 26],
        [70, 10],
        [96, 22],
        [140, 16],
        [30, 36],
      ].map(([sx, sy]) => (
        <circle key={`${sx}`} cx={sx} cy={sy} r={0.9} fill="#fff" opacity={0.8} />
      ))}
    </>
  ) : (
    <circle cx={x} cy={y} r={r} fill={p.sun} opacity={0.95} />
  )

const Hills = ({ p, y = 78 }: { p: Pal; y?: number }) => (
  <>
    <path d={`M0 ${y} Q40 ${y - 12} 80 ${y - 4} T160 ${y - 6} V110 H0Z`} fill={p.ground2} />
    <path d={`M0 ${y + 10} Q60 ${y} 160 ${y + 12} V110 H0Z`} fill={p.ground} />
  </>
)

const Pine = ({ x, y, h, c }: { x: number; y: number; h: number; c: string }) => <path d={`M${x} ${y - h} L${x + h * 0.38} ${y} H${x - h * 0.38}Z`} fill={c} />

const RoundTree = ({ p, x, y, s = 1 }: { p: Pal; x: number; y: number; s?: number }) => (
  <g>
    <rect x={x - 2.5 * s} y={y - 18 * s} width={5 * s} height={20 * s} fill="#6b4630" />
    {p.snow ? (
      <>
        <path d={`M${x} ${y - 16 * s} l-9 ${-10 * s} M${x} ${y - 14 * s} l8 ${-12 * s} M${x} ${y - 20 * s} l1 ${-12 * s}`} stroke="#6b4630" strokeWidth={2 * s} strokeLinecap="round" />
        <ellipse cx={x} cy={y - 30 * s} rx={10 * s} ry={3 * s} fill="#fff" opacity={0.8} />
      </>
    ) : (
      <>
        <circle cx={x} cy={y - 28 * s} r={15 * s} fill={p.tree} />
        <circle cx={x - 11 * s} cy={y - 20 * s} r={9 * s} fill={p.tree2} />
        <circle cx={x + 11 * s} cy={y - 21 * s} r={9 * s} fill={p.tree} />
        {[
          [-6, -32],
          [5, -24],
          [9, -35],
          [-12, -22],
        ].map(([dx, dy]) => (
          <circle key={`${dx}${dy}`} cx={x + dx * s} cy={y + dy * s} r={1.8 * s} fill={p.bloom} />
        ))}
      </>
    )}
  </g>
)

const Window = ({ p, x, y, w, h, time }: { p: Pal; x: number; y: number; w: number; h: number; time: Time }) => {
  const id = useId().replace(/:/g, '')
  return (
    <g>
      <defs>
        <linearGradient id={`w${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={SKY[time][0]} />
          <stop offset="1" stopColor={SKY[time][1]} />
        </linearGradient>
        <clipPath id={`c${id}`}>
          <rect x={x} y={y} width={w} height={h} rx={3} />
        </clipPath>
      </defs>
      <rect x={x} y={y} width={w} height={h} rx={3} fill={`url(#w${id})`} />
      <g clipPath={`url(#c${id})`}>
        <path d={`M${x} ${y + h * 0.75} Q${x + w / 2} ${y + h * 0.6} ${x + w} ${y + h * 0.72} V${y + h} H${x}Z`} fill={p.ground} />
        {p.night && <circle cx={x + w * 0.75} cy={y + h * 0.25} r={3} fill="#f4f1e1" />}
        {!p.night && <circle cx={x + w * 0.3} cy={y + h * 0.3} r={4} fill={p.sun} />}
      </g>
      <path d={`M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}`} stroke="#f6efe6" strokeWidth={2} />
      <rect x={x} y={y} width={w} height={h} rx={3} fill="none" stroke="#f6efe6" strokeWidth={3} />
    </g>
  )
}

// --- Lo-fi: cozy, a little dim, lamp light and neon; original scenes in the spirit of lo-fi music art ----------------

/** The wall of a lo-fi room: lilac by day, plum in the evening, deep violet at night. */
const lofiWall = (p: Pal) => (p.night ? '#2c2444' : p.dusk ? '#5a4370' : '#cbb6d8')
/** Lamp light: a soft warm glow, stronger in the dark. */
const Glow = ({ p, x, y, r }: { p: Pal; x: number; y: number; r: number }) => {
  const id = useId().replace(/:/g, '')
  return (
    <>
      <defs>
        <radialGradient id={`g${id}`}>
          <stop offset="0" stopColor="#ffd59a" stopOpacity={p.night ? 0.75 : p.dusk ? 0.55 : 0.3} />
          <stop offset="1" stopColor="#ffd59a" stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r={r} fill={`url(#g${id})`} />
    </>
  )
}
/** Thin streaks of rain over a window or a street; snow flakes in winter. */
const Drizzle = ({ p, x, y, w, h }: { p: Pal; x: number; y: number; w: number; h: number }) => (
  <g opacity={0.55}>
    {Array.from({ length: Math.round(w / 6) }, (_, index) => {
      const sx = x + 3 + index * 6
      const sy = y + ((index * 13) % Math.max(1, h - 8))
      return p.snow ? <circle key={index} cx={sx} cy={sy + 3} r={0.9} fill="#fff" /> : <path key={index} d={`M${sx} ${sy} l-1.5 6`} stroke="#e6f0ff" strokeWidth={0.7} strokeLinecap="round" />
    })}
  </g>
)
const Plant = ({ x, y, s = 1, c = '#5f9a6a' }: { x: number; y: number; s?: number; c?: string }) => (
  <g>
    <path d={`M${x} ${y - 4 * s} q${-9 * s} ${-6 * s} ${-10 * s} ${-16 * s} q${7 * s} ${3 * s} ${10 * s} ${12 * s} q0 ${-12 * s} ${6 * s} ${-18 * s} q${2 * s} ${10 * s} ${-4 * s} ${18 * s} q${8 * s} ${-6 * s} ${12 * s} ${-6 * s} q${-4 * s} ${8 * s} ${-12 * s} ${10 * s}`} fill={c} />
    <path d={`M${x - 6 * s} ${y - 6 * s} h${12 * s} l${-2 * s} ${8 * s} h${-8 * s}Z`} fill="#c7795a" />
  </g>
)
const Lights = ({ x1, x2, y, sag, n }: { x1: number; x2: number; y: number; sag: number; n: number }) => (
  <g>
    <path d={`M${x1} ${y} Q${(x1 + x2) / 2} ${y + sag * 2} ${x2} ${y}`} stroke="#3b3150" strokeWidth={0.6} fill="none" />
    {Array.from({ length: n }, (_, index) => {
      const t = (index + 1) / (n + 1)
      const bx = x1 + (x2 - x1) * t
      const by = y + sag * 2 * 2 * t * (1 - t)
      return <circle key={index} cx={bx} cy={by + 1.5} r={1.4} fill={['#ffd59a', '#ff9fb8', '#9fe0e6'][index % 3]} />
    })}
  </g>
)

/** A lo-fi character sitting, facing right, the hips at (x, y): hoodie, dark hair, headphones if wanted. The arm
 * reaches forward to `reach`, where the hand is (a laptop, a book, the strings of a guitar), from the hips. */
const Sitter = ({ x, y, s = 1, hoodie = '#e88fa8', phones = false, reach = [18, -10] }: { x: number; y: number; s?: number; hoodie?: string; phones?: boolean; reach?: [number, number] }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-2 0 h16 v15" stroke="#3b3150" strokeWidth={5} fill="none" strokeLinejoin="round" />
    <path d="M14 15 h4" stroke="#2f2840" strokeWidth={3} strokeLinecap="round" />
    <path d="M-7 1 q-3 -16 1 -23 q7 -5 13 0 q3 9 1 23Z" fill={hoodie} />
    <path d="M-6 -20 q-1 -6 5 -6 q-3 3 -1 7Z" fill={hoodie} />
    <circle cx={4} cy={-28} r={6} fill="#f1c7a8" />
    <path d="M-2.5 -29 q1 -10 11 -7 q3 2 0 4 q-6 -1 -9 5Z" fill="#2f2840" />
    {phones && (
      <>
        <path d="M-1.5 -30 a6 6 0 0 1 11 -3" stroke="#2f2840" strokeWidth={1.6} fill="none" />
        <rect x={-3.5} y={-30} width={4} height={5} rx={1.5} fill="#2f2840" />
      </>
    )}
    <path d={`M3 -18 Q${reach[0] * 0.45} ${reach[1] + 2} ${reach[0]} ${reach[1]}`} stroke={hoodie} strokeWidth={4} fill="none" strokeLinecap="round" />
    <circle cx={reach[0] + 1.5} cy={reach[1]} r={1.8} fill="#f1c7a8" />
  </g>
)

const LIST: { id: string; draw: Drawing }[] = [
  {
    id: 'berge',
    draw: (p) => (
      <>
        <Sun p={p} x={112} y={30} />
        <path d="M0 64 L40 30 L70 56 L102 22 L160 66 V72 H0Z" fill="#7d93a6" />
        <path d="M94 30 L102 22 L111 31 L105 29 L100 33Z M34 35 L40 30 L46 36 L41 35Z" fill="#fff" opacity={p.snow ? 1 : 0.7} />
        <rect y={70} width={160} height={40} fill={p.snow ? '#9fb6c8' : '#6f9fbf'} />
        <path d="M20 84 h30 M70 94 h40 M112 82 h24" stroke="#d8ecf5" strokeWidth={2} strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'wald',
    draw: (p) => (
      <>
        <Sun p={p} x={128} y={24} r={10} />
        {[14, 40, 66, 92, 118, 144].map((x, i) => (
          <Pine key={x} x={x} y={92} h={48 + (i % 3) * 10} c={p.snow ? (i % 2 ? '#5f7a6a' : '#4c6658') : p.tree === '#d9692f' ? (i % 2 ? '#5a7a46' : '#c4512a') : i % 2 ? '#4f7a4a' : '#3d6340'} />
        ))}
        <rect y={90} width={160} height={20} fill={p.snow ? '#eef2f5' : '#6b5a3a'} />
      </>
    ),
  },
  {
    id: 'baum',
    draw: (p) => (
      <>
        <Sun p={p} x={124} y={28} />
        <Hills p={p} />
        <RoundTree p={p} x={52} y={78} s={1.15} />
      </>
    ),
  },
  {
    id: 'feld',
    draw: (p) => (
      <>
        <Sun p={p} x={36} y={30} />
        <path d="M0 60 Q80 48 160 62 V110 H0Z" fill={p.ground2} />
        <path d="M0 78 Q80 66 160 82 V110 H0Z" fill={p.ground} />
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${-10 + i * 40} 110 Q${30 + i * 30} 86 ${70 + i * 20} 74`} stroke={p.ground2} strokeWidth={1.5} fill="none" opacity={0.7} />
        ))}
        <RoundTree p={p} x={124} y={64} s={0.6} />
      </>
    ),
  },
  {
    id: 'weg',
    draw: (p) => (
      <>
        <Sun p={p} x={80} y={40} />
        <Hills p={p} y={66} />
        <path d="M70 110 C78 92 96 86 84 76 C76 70 82 64 86 62" stroke={p.snow ? '#c9d3dc' : '#e8d3a9'} strokeWidth={10} fill="none" strokeLinecap="round" />
        <RoundTree p={p} x={28} y={84} s={0.7} />
        <RoundTree p={p} x={136} y={80} s={0.55} />
      </>
    ),
  },
  {
    id: 'garten',
    draw: (p) => (
      <>
        <Sun p={p} x={120} y={26} />
        <rect y={78} width={160} height={32} fill={p.ground} />
        <path d="M0 74 h160" stroke="#b08a63" strokeWidth={3} />
        {[10, 30, 50, 70, 90, 110, 130, 150].map((x) => (
          <rect key={x} x={x - 1.5} y={62} width={3} height={16} fill="#b08a63" />
        ))}
        {p.snow ? (
          <g>
            <circle cx={58} cy={92} r={10} fill="#fff" />
            <circle cx={58} cy={76} r={7} fill="#fff" />
            <path d="M58 76 l5 1" stroke="#e8a33a" strokeWidth={2} />
            <circle cx={56} cy={74} r={0.9} fill="#333" />
          </g>
        ) : (
          [16, 34, 52, 70, 88, 106, 124, 142].map((x, i) => (
            <g key={x}>
              <path d={`M${x} 100 V${86 - (i % 3) * 4}`} stroke={p.tree} strokeWidth={2} />
              <circle cx={x} cy={84 - (i % 3) * 4} r={4.5} fill={i % 2 ? p.bloom : p.tree2} />
            </g>
          ))
        )}
      </>
    ),
  },
  {
    id: 'zelt',
    draw: (p) => (
      <>
        <Sun p={p} x={130} y={26} r={10} />
        <Hills p={p} y={74} />
        <path d="M30 92 L52 56 L74 92Z" fill="#c4682f" />
        <path d="M52 56 L60 92 H44Z" fill="#8f4519" />
        <path d="M100 96 l8 -4 l8 4" stroke="#6b4630" strokeWidth={3} strokeLinecap="round" />
        <path d="M108 92 q-6 -8 0 -16 q6 8 0 16Z" fill="#f2a03a" />
        {(p.night || p.dusk) && <circle cx={108} cy={88} r={18} fill="#f2a03a" opacity={0.18} />}
      </>
    ),
  },
  {
    id: 'strand',
    draw: (p) => (
      <>
        <Sun p={p} x={124} y={30} />
        <rect y={58} width={160} height={24} fill={p.snow ? '#7f9cae' : '#5fb1c7'} />
        <path d="M0 64 q10 -3 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" stroke="#d8ecf5" strokeWidth={1.5} fill="none" opacity={0.8} />
        <path d="M0 80 Q80 70 160 82 V110 H0Z" fill={p.snow ? '#e3e7ea' : '#f2d39b'} />
        {!p.snow && (
          <g>
            <path d="M46 92 V64" stroke="#8a6a50" strokeWidth={2} />
            <path d="M28 66 Q46 50 64 66Z" fill="#e66a4f" />
          </g>
        )}
      </>
    ),
  },
  {
    id: 'boot',
    draw: (p) => (
      <>
        <Sun p={p} x={36} y={30} />
        <path d="M0 66 Q50 56 100 64 T160 60 V70 H0Z" fill={p.ground2} />
        <rect y={68} width={160} height={42} fill={p.snow ? '#9fb6c8' : '#6f9fbf'} />
        <path d="M84 84 L84 44 L106 82Z" fill="#fffaf2" />
        <path d="M82 50 L82 82 L66 80Z" fill="#f0e2cf" />
        <path d="M64 86 H112 L104 94 H72Z" fill="#8a5a3c" />
        <path d="M20 100 h24 M120 98 h22" stroke="#d8ecf5" strokeWidth={2} strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'leuchtturm',
    draw: (p) => (
      <>
        <Sun p={p} x={36} y={28} r={10} />
        <rect y={74} width={160} height={36} fill={p.snow ? '#9fb6c8' : '#6f9fbf'} />
        <path d="M86 110 L96 70 Q120 60 160 66 V110Z" fill={p.ground2} />
        <path d="M116 72 L120 32 H130 L134 72Z" fill="#fffaf2" />
        <path d="M117 60 H133 M118 48 H132" stroke="#d9534f" strokeWidth={5} />
        <rect x={118} y={24} width={14} height={9} rx={2} fill={p.night || p.dusk ? '#ffe08a' : '#cfd8de'} />
        {(p.night || p.dusk) && <path d="M118 28 L40 14 L40 40Z" fill="#ffe08a" opacity={0.22} />}
      </>
    ),
  },
  {
    id: 'haus',
    draw: (p) => (
      <>
        <Sun p={p} x={128} y={26} r={10} />
        <Hills p={p} y={74} />
        <rect x={52} y={56} width={48} height={34} fill="#efe2cf" />
        <path d="M46 58 L76 36 L106 58Z" fill="#b8562f" />
        {p.snow && <path d="M46 58 L76 36 L106 58 L100 58 L76 41 L52 58Z" fill="#fff" />}
        <rect x={90} y={38} width={6} height={12} fill="#8f4519" />
        <path d="M93 34 q-4 -6 2 -10 q-6 -4 0 -10" stroke="#f6efe6" strokeWidth={2} fill="none" opacity={0.7} />
        <rect x={60} y={64} width={11} height={10} fill={p.night || p.dusk ? '#ffd27a' : '#a8c6d8'} />
        <rect x={81} y={64} width={11} height={10} fill={p.night || p.dusk ? '#ffd27a' : '#a8c6d8'} />
        <rect x={71} y={74} width={10} height={16} fill="#8a5a3c" />
      </>
    ),
  },
  {
    id: 'stadt',
    draw: (p) => (
      <>
        <Sun p={p} x={30} y={26} r={10} />
        {[
          [8, 44, 24],
          [34, 28, 20],
          [56, 52, 26],
          [84, 20, 22],
          [108, 46, 20],
          [130, 34, 24],
        ].map(([x, y, w], i) => (
          <g key={x}>
            <rect x={x} y={y} width={w} height={110 - y} fill={p.night ? '#3d3a52' : i % 2 ? '#8a7f9c' : '#9c90ac'} />
            {Array.from({ length: Math.floor((96 - y) / 10) }, (_, r) => (
              <g key={r}>
                <rect x={x + 4} y={y + 6 + r * 10} width={4} height={4} fill={p.night || p.dusk ? ((r + i) % 3 ? '#ffd27a' : '#55506a') : '#c8d4e2'} />
                <rect x={x + w - 8} y={y + 6 + r * 10} width={4} height={4} fill={p.night || p.dusk ? ((r + i) % 2 ? '#ffd27a' : '#55506a') : '#c8d4e2'} />
              </g>
            ))}
          </g>
        ))}
        <rect y={96} width={160} height={14} fill={p.snow ? '#e3e7ea' : '#5c556b'} />
      </>
    ),
  },
  {
    id: 'kaffee',
    draw: (p, time) => (
      <>
        <rect width={160} height={110} fill="#e9dcc9" />
        <Window p={p} x={88} y={12} w={56} h={52} time={time} />
        <rect y={76} width={160} height={34} fill="#9c7350" />
        <ellipse cx={58} cy={78} rx={30} ry={7} fill="#f6efe6" />
        <path d="M40 58 h36 v14 a18 12 0 0 1 -36 0Z" fill="#f6efe6" />
        <ellipse cx={58} cy={58} rx={18} ry={4} fill="#5a3825" />
        <path d="M76 62 q10 0 8 8 q-2 5 -8 3" stroke="#f6efe6" strokeWidth={3.5} fill="none" />
        <path d="M52 48 q-4 -7 2 -12 M64 48 q-4 -7 2 -12" stroke="#fff" strokeWidth={1.8} fill="none" opacity={0.7} />
      </>
    ),
  },
  {
    id: 'buch',
    draw: (p, time) => (
      <>
        <rect width={160} height={110} fill="#e7dcce" />
        <Window p={p} x={14} y={12} w={52} h={50} time={time} />
        <rect y={80} width={160} height={30} fill="#8b6a4f" />
        <path d="M70 80 c10 -6 22 -6 32 0 v-24 c-10 -6 -22 -6 -32 0Z" fill="#fffaf2" />
        <path d="M134 80 c-10 -6 -22 -6 -32 0 v-24 c10 -6 22 -6 32 0Z" fill="#f3e7d6" />
        <path d="M128 80 V44 M120 80 h16" stroke="#5a4636" strokeWidth={2.5} strokeLinecap="round" />
        <path d="M117 44 h22 l-5 -14 h-12Z" fill={p.night || p.dusk ? '#ffd27a' : '#d9c8b0'} stroke="#5a4636" strokeWidth={1.5} strokeLinejoin="round" />
        {(p.night || p.dusk) && <circle cx={128} cy={50} r={26} fill="#ffd27a" opacity={0.18} />}
      </>
    ),
  },
  {
    id: 'kuchen',
    draw: (p, time) => (
      <>
        <rect width={160} height={110} fill="#efe1d6" />
        <Window p={p} x={100} y={10} w={46} h={44} time={time} />
        <rect y={82} width={160} height={28} fill="#a07a5c" />
        <rect x={48} y={58} width={56} height={24} rx={4} fill="#f6d7c8" />
        <rect x={48} y={58} width={56} height={7} rx={3} fill="#fffaf2" />
        {[60, 76, 92].map((x) => (
          <g key={x}>
            <rect x={x - 1.5} y={46} width={3} height={12} fill="#7fb3d5" />
            <path d={`M${x} 46 q-3 -4 0 -8 q3 4 0 8Z`} fill="#f2a03a" />
          </g>
        ))}
        {[
          [20, 20, '#e66a4f'],
          [36, 36, '#7fb3d5'],
          [14, 50, '#f2d16b'],
          [72, 20, '#9cc785'],
          [86, 34, '#e66a4f'],
        ].map(([x, y, c]) => (
          <rect key={`${x}`} x={x as number} y={y as number} width={4} height={2} fill={c as string} transform={`rotate(30 ${x} ${y})`} />
        ))}
      </>
    ),
  },
  {
    id: 'regen',
    draw: (p) => (
      <>
        <rect width={160} height={110} fill={p.night ? '#2a3045' : '#9aa6b2'} opacity={0.55} />
        <ellipse cx={56} cy={24} rx={34} ry={12} fill={p.night ? '#4a5168' : '#e4e8ec'} />
        <ellipse cx={104} cy={30} rx={30} ry={11} fill={p.night ? '#3f465d' : '#d6dce2'} />
        <Hills p={p} y={84} />
        {Array.from({ length: 16 }, (_, i) =>
          p.snow ? (
            <circle key={i} cx={8 + i * 10} cy={44 + ((i * 13) % 34)} r={1.6} fill="#fff" />
          ) : (
            <path key={i} d={`M${10 + i * 10} ${44 + ((i * 13) % 30)} l-4 9`} stroke="#eef3f7" strokeWidth={1.8} strokeLinecap="round" />
          ),
        )}
      </>
    ),
  },
  {
    id: 'schreibtisch',
    draw: (p, time) => (
      <>
        <rect width={160} height={110} fill={lofiWall(p)} />
        <Window p={p} x={14} y={10} w={64} h={52} time={time} />
        <Drizzle p={p} x={14} y={12} w={64} h={48} />
        <Glow p={p} x={128} y={50} r={40} />
        <rect x={8} y={60} width={76} height={4} rx={1} fill="#e7d8c8" />
        <rect y={74} width={160} height={6} fill="#7a5340" />
        <rect y={80} width={160} height={30} fill={p.night ? '#1f1a30' : '#3e3152'} />
        <rect x={10} y={80} width={4} height={30} fill="#5d3f31" />
        <rect x={146} y={80} width={4} height={30} fill="#5d3f31" />
        <path d="M56 74 l4 -22 h34 l-2 22Z" fill="#3a3a4a" />
        <path d="M59 71 l3.4 -16 h28 l-1.6 16Z" fill={p.night ? '#9fd8e6' : '#bfe3ec'} opacity={0.9} />
        <rect x={50} y={73} width={50} height={2.5} rx={1} fill="#4a4a5c" />
        <path d="M138 74 v-4 h-8 v4 M134 70 l-10 -18 l14 -10" stroke="#2f2840" strokeWidth={2.2} fill="none" strokeLinecap="round" />
        <path d="M132 40 l14 -6 l4 10 l-14 4Z" fill="#e88fa8" />
        <rect x={110} y={64} width={10} height={10} rx={2} fill="#f6efe6" />
        <path d="M120 66 q5 0 4 4 q-1 3 -4 2" stroke="#f6efe6" strokeWidth={1.6} fill="none" />
        <path d="M112 60 q-2 -4 1 -7 M117 60 q-2 -4 1 -7" stroke="#fff" strokeWidth={1} fill="none" opacity={0.6} />
        <path d="M24 74 q0 -12 10 -12 q10 0 10 12" stroke="#3b3150" strokeWidth={2.4} fill="none" />
        <rect x={21} y={68} width={6} height={7} rx={2} fill="#e88fa8" />
        <rect x={41} y={68} width={6} height={7} rx={2} fill="#e88fa8" />
        <Plant x={18} y={60} s={0.8} c={p.snow ? '#6f8f7a' : '#5f9a6a'} />
        <rect x={100} y={66} width={8} height={8} fill="#6d8fc0" />
        <rect x={98} y={70} width={10} height={4} fill="#e2b45a" />
      </>
    ),
  },
  {
    id: 'dachterrasse',
    draw: (p) => {
      const lit = p.night || p.dusk
      const roofs = [[0, 46, 22], [20, 34, 16], [36, 52, 20], [56, 28, 18], [74, 44, 14], [88, 22, 22], [110, 40, 16], [126, 30, 20], [146, 50, 14]]
      return (
        <>
          <Sun p={p} x={118} y={26} r={14} />
          {roofs.map(([x, top, w]) => (
            <g key={x}>
              <rect x={x} y={top} width={w} height={110 - top} fill={p.night ? '#241d3a' : p.dusk ? '#4b3866' : '#8d86a8'} />
              {p.snow && <rect x={x} y={top - 1.5} width={w} height={2} fill="#f4f6fa" />}
              {Array.from({ length: Math.floor((80 - top) / 8) }, (_, row) =>
                [0, 1].map((col) => <rect key={`${row}-${col}`} x={x + 4 + col * (w / 2 - 2)} y={top + 5 + row * 8} width={3} height={3} fill={lit && (row + col + x) % 3 !== 0 ? '#ffd59a' : '#6f6890'} opacity={0.9} />),
              )}
            </g>
          ))}
          <path d="M96 22 v-10 h10 v10 M94 12 h14 l-7 -6Z" fill={p.night ? '#1b1530' : '#5a4f76'} />
          <rect y={86} width={160} height={24} fill={p.snow ? '#dfe4ec' : '#6e5a6e'} />
          <path d="M0 80 H160" stroke="#2f2840" strokeWidth={1.4} />
          {Array.from({ length: 17 }, (_, index) => <path key={index} d={`M${index * 10} 80 V88`} stroke="#2f2840" strokeWidth={1} />)}
          <Lights x1={0} x2={160} y={58} sag={8} n={11} />
          {lit && <Glow p={p} x={80} y={70} r={60} />}
          <path d="M28 104 v-14 h16 v6 h-12 M40 96 v8" stroke="#2f2840" strokeWidth={2} fill="none" />
          <Plant x={130} y={100} s={1.1} c={p.snow ? '#7a9488' : p.tree} />
        </>
      )
    },
  },
  {
    id: 'zug',
    draw: (p) => (
      <>
        <Sun p={p} x={110} y={30} r={10} />
        <Hills p={p} y={56} />
        {[30, 70, 110, 150].map((x) => <path key={x} d={`M${x} 64 v-26 m-4 4 h8`} stroke="#4a4058" strokeWidth={1.2} />)}
        <path d="M0 40 Q40 46 70 42 T160 44" stroke="#4a4058" strokeWidth={0.5} fill="none" />
        <Pine x={52} y={70} h={16} c={p.snow ? '#c9d3db' : p.tree} />
        <Pine x={62} y={72} h={12} c={p.snow ? '#b7c2cc' : p.tree2} />
        <path
          fillRule="evenodd"
          d="M0 0H160V110H0Z M22 12 h116 a10 10 0 0 1 10 10 v48 a10 10 0 0 1 -10 10 h-116 a10 10 0 0 1 -10 -10 v-48 a10 10 0 0 1 10 -10Z"
          fill={p.night ? '#233041' : '#3f5a66'}
        />
        <path d="M22 12 h116 a10 10 0 0 1 10 10 v48 a10 10 0 0 1 -10 10 h-116 a10 10 0 0 1 -10 -10 v-48 a10 10 0 0 1 10 -10Z" fill="none" stroke="#c9d6d9" strokeWidth={2.5} />
        <Drizzle p={p} x={14} y={16} w={130} h={60} />
        <rect x={6} y={84} width={148} height={6} rx={2} fill="#d8c3a5" />
        <rect x={76} y={90} width={8} height={20} fill="#9a8466" />
        <rect x={30} y={76} width={12} height={9} rx={2} fill="#f6efe6" />
        <path d="M42 78 q5 0 4 4 q-1 3 -4 2" stroke="#f6efe6" strokeWidth={1.6} fill="none" />
        <path d="M100 84 l4 -6 h22 l-2 6Z" fill="#e88fa8" />
        <path d="M104 78 h22" stroke="#fff" strokeWidth={0.8} />
        {p.night && <Glow p={p} x={36} y={80} r={30} />}
      </>
    ),
  },
  {
    id: 'platten',
    draw: (p, time) => (
      <>
        <rect width={160} height={110} fill={lofiWall(p)} />
        <Window p={p} x={104} y={10} w={42} h={40} time={time} />
        <Lights x1={4} x2={98} y={8} sag={6} n={9} />
        <rect x={14} y={22} width={30} height={38} rx={1} fill="#e88fa8" opacity={0.85} />
        <circle cx={29} cy={38} r={9} fill="#ffd59a" opacity={0.9} />
        <path d="M18 54 h22" stroke="#2f2840" strokeWidth={1.4} />
        <rect x={54} y={40} width={40} height={3} fill="#7a5340" />
        <Plant x={60} y={40} s={0.7} c="#5f9a6a" />
        {[72, 76, 80, 84].map((x, index) => <rect key={x} x={x} y={28} width={3} height={12} fill={['#6d8fc0', '#e2b45a', '#c7795a', '#9fd8e6'][index]} />)}
        <Glow p={p} x={60} y={70} r={46} />
        <rect x={8} y={74} width={144} height={36} fill="#7a5340" />
        <rect x={8} y={74} width={144} height={4} fill="#8f6550" />
        {[14, 18, 22, 26, 30, 34].map((x, index) => <rect key={x} x={x} y={82} width={3.4} height={22} fill={['#2f2840', '#e88fa8', '#3b3150', '#e2b45a', '#2f2840', '#6d8fc0'][index]} />)}
        <rect x={52} y={64} width={50} height={10} rx={1.5} fill="#3a3046" />
        <ellipse cx={72} cy={64} rx={17} ry={4.5} fill="#151220" />
        <ellipse cx={72} cy={64} rx={5} ry={1.4} fill="#e88fa8" />
        <path d="M96 62 l-6 -8 l-10 6" stroke="#cfc6d8" strokeWidth={1.4} fill="none" />
        <path d="M112 58 q8 -10 6 -22 M118 60 q2 -10 -4 -18" stroke="#5f9a6a" strokeWidth={2} fill="none" />
        <path d="M108 74 l3 -14 h10 l3 14Z" fill="#c7795a" />
        <path d="M44 50 q4 -4 8 0 M48 44 q4 -4 8 0" stroke={p.night ? '#ffd59a' : '#2f2840'} strokeWidth={0.9} fill="none" opacity={0.8} />
      </>
    ),
  },
  {
    id: 'neon',
    draw: (p) => {
      const dark = p.night || p.dusk
      return (
        <>
          <rect x={0} y={10} width={48} height={100} fill={dark ? '#2a2140' : '#7f7595'} />
          <rect x={112} y={4} width={48} height={106} fill={dark ? '#251d38' : '#756b8c'} />
          {p.snow && (
            <>
              <rect x={0} y={8.5} width={48} height={2} fill="#f4f6fa" />
              <rect x={112} y={2.5} width={48} height={2} fill="#f4f6fa" />
            </>
          )}
          {[20, 34, 48].map((y) => [6, 22, 36].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width={6} height={7} fill={dark && (x + y) % 4 ? '#ffd59a' : '#5b5375'} />))}
          {[16, 32].map((y) => [118, 134, 148].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width={6} height={7} fill={dark && (x + y) % 3 ? '#ffd59a' : '#5b5375'} />))}
          <rect x={6} y={62} width={34} height={9} rx={2} fill="none" stroke="#ff7fa8" strokeWidth={1.6} />
          <path d="M11 66.5 h24" stroke="#ff7fa8" strokeWidth={1.4} strokeDasharray="3 2" />
          <rect x={118} y={52} width={30} height={12} rx={2} fill="none" stroke="#7fe6ee" strokeWidth={1.6} />
          <path d="M123 58 h20" stroke="#7fe6ee" strokeWidth={1.4} strokeDasharray="5 2" />
          {dark && (
            <>
              <Glow p={p} x={23} y={66} r={22} />
              <Glow p={p} x={133} y={58} r={22} />
            </>
          )}
          <rect x={4} y={76} width={40} height={34} fill={dark ? '#ffcf8a' : '#d9c6b4'} opacity={dark ? 0.75 : 1} />
          <rect x={120} y={72} width={16} height={26} rx={1.5} fill={dark ? '#9fe0e6' : '#c3d5da'} />
          <path d="M0 98 H160 V110 H0Z" fill={p.snow ? '#e6eaf0' : dark ? '#1c1730' : '#5f5774'} />
          <path d="M56 110 L72 74 H88 L104 110Z" fill={p.snow ? '#d9dee6' : dark ? '#251e3a' : '#6b6382'} />
          {!p.snow && (
            <>
              <ellipse cx={80} cy={100} rx={14} ry={2.2} fill="#ff7fa8" opacity={0.35} />
              <ellipse cx={96} cy={106} rx={10} ry={1.6} fill="#7fe6ee" opacity={0.35} />
            </>
          )}
          <path d="M98 98 V44 q0 -6 -6 -6 h-4" stroke="#2f2840" strokeWidth={1.6} fill="none" />
          <circle cx={88} cy={40} r={2.2} fill="#ffd59a" />
          {dark && <Glow p={p} x={88} y={46} r={18} />}
          <path d="M48 26 Q80 34 112 20 M48 30 Q80 40 112 26" stroke="#2f2840" strokeWidth={0.5} fill="none" />
          <Drizzle p={p} x={48} y={36} w={64} h={60} />
        </>
      )
    },
  },
  {
    id: 'fensterplatz',
    draw: (p, time) => (
      <>
        <rect width={160} height={110} fill={lofiWall(p)} />
        <path d="M36 70 V36 a44 30 0 0 1 88 0 V70Z" fill={SKY[time][0]} />
        <path d="M36 70 V36 a44 30 0 0 1 88 0 V70Z" fill={SKY[time][1]} opacity={0.5} />
        <Sun p={p} x={100} y={22} r={7} />
        <path d="M36 62 Q60 54 80 58 T124 56 V70 H36Z" fill={p.ground} />
        {[48, 60, 104, 114].map((x, index) => <rect key={x} x={x} y={50 - index * 2} width={8} height={12 + index * 2} fill={p.night ? '#241d3a' : '#8d86a8'} />)}
        <Drizzle p={p} x={38} y={12} w={84} h={50} />
        <path d="M80 6 V70 M36 40 H124" stroke="#f6efe6" strokeWidth={2} />
        <path d="M36 70 V36 a44 30 0 0 1 88 0 V70" stroke="#f6efe6" strokeWidth={3.5} fill="none" />
        <rect x={26} y={70} width={108} height={8} rx={2} fill={p.snow ? '#f4f6fa' : '#e7d8c8'} />
        <rect x={26} y={78} width={108} height={32} fill="#7a5340" />
        <rect x={40} y={60} width={24} height={12} rx={5} fill="#e88fa8" />
        <rect x={100} y={62} width={22} height={10} rx={5} fill="#9fd8e6" />
        <path d="M66 70 q0 -12 14 -12 q14 0 14 10 q0 2 -2 2Z" fill="#2f2840" />
        <path d="M86 60 l2 -6 l3 5 l3 -5 l1 7" fill="#2f2840" />
        <path d="M66 70 q-8 0 -6 -6" stroke="#2f2840" strokeWidth={3} fill="none" strokeLinecap="round" />
        <rect x={110} y={52} width={8} height={9} rx={2} fill="#f6efe6" />
        <Glow p={p} x={20} y={40} r={36} />
        <path d="M16 0 v22" stroke="#2f2840" strokeWidth={0.8} />
        <path d="M10 22 h12 l-3 8 h-6Z" fill="#e2b45a" />
        <path d="M146 0 v12" stroke="#2f2840" strokeWidth={0.8} />
        <Plant x={146} y={26} s={0.8} c="#5f9a6a" />
        <path d="M140 28 q-2 10 2 18 M150 28 q3 12 -1 20" stroke="#5f9a6a" strokeWidth={1.4} fill="none" />
      </>
    ),
  },
  {
    id: 'cafe',
    draw: (p, time) => {
      const wall = p.night ? '#3a2a44' : p.dusk ? '#7a5068' : '#e9d3c0'
      return (
        <>
          <rect width={160} height={110} fill={wall} />
          <Window p={p} x={6} y={10} w={70} h={54} time={time} />
          <Drizzle p={p} x={6} y={12} w={70} h={50} />
          <rect x={104} y={14} width={44} height={26} rx={1.5} fill="#2f2840" />
          <path d="M110 21 h20 M110 27 h28 M110 33 h16" stroke="#f6efe6" strokeWidth={1} opacity={0.8} />
          <rect x={96} y={58} width={64} height={18} fill="#7a5340" />
          <rect x={96} y={56} width={64} height={3} fill="#9c7350" />
          <rect x={132} y={44} width={16} height={12} rx={1.5} fill="#cfd4dc" />
          <rect x={136} y={52} width={3} height={4} fill="#2f2840" />
          <rect x={104} y={50} width={6} height={6} rx={1} fill="#f6efe6" />
          {[100, 128].map((x) => (
            <g key={x}>
              <path d={`M${x} 0 v10`} stroke="#2f2840" strokeWidth={0.8} />
              <path d={`M${x - 6} 16 q6 -10 12 0Z`} fill="#e2b45a" />
              <Glow p={p} x={x} y={20} r={22} />
            </g>
          ))}
          <rect y={96} width={160} height={14} fill="#5d3f31" />
          <rect x={44} y={72} width={52} height={3.5} rx={1} fill="#c9a27e" />
          <rect x={68} y={75} width={4} height={21} fill="#8a6a50" />
          <rect x={58} y={95} width={24} height={2} fill="#8a6a50" />
          <rect x={22} y={82} width={14} height={3} rx={1} fill="#8a6a50" />
          <rect x={28} y={85} width={2.5} height={11} fill="#8a6a50" />
          <Sitter x={30} y={80} hoodie="#e88fa8" phones reach={[24, -9]} />
          <path d="M54 72 h16" stroke="#4a4a5c" strokeWidth={2} strokeLinecap="round" />
          <path d="M70 72 l4 -13" stroke="#3a3a4a" strokeWidth={2.6} strokeLinecap="round" />
          {(p.night || p.dusk) && <Glow p={p} x={60} y={62} r={14} />}
          <rect x={80} y={66} width={7} height={6} rx={1.5} fill="#f6efe6" />
          <path d="M87 67.5 q3 0 2.5 2.5 q-0.5 1.5 -2.5 1" stroke="#f6efe6" strokeWidth={1} fill="none" />
          <path d="M82 63 q-1.5 -2.5 0.5 -4.5 M85 63 q-1.5 -2.5 0.5 -4.5" stroke="#fff" strokeWidth={0.8} fill="none" opacity={0.6} />
          <Plant x={150} y={96} s={1} c="#5f9a6a" />
        </>
      )
    },
  },
  {
    id: 'bibliothek',
    draw: (p, time) => {
      const spines = ['#6d8fc0', '#e2b45a', '#c7795a', '#5f9a6a', '#e88fa8', '#3b3150', '#9fd8e6']
      return (
        <>
          <rect width={160} height={110} fill={p.night ? '#2a2236' : p.dusk ? '#4c3a52' : '#8b6f63'} />
          <path d="M62 66 V24 a18 16 0 0 1 36 0 V66Z" fill={SKY[time][0]} />
          <path d="M62 66 V24 a18 16 0 0 1 36 0 V66Z" fill={SKY[time][1]} opacity={0.5} />
          <Sun p={p} x={88} y={24} r={5} />
          <path d="M62 58 Q80 52 98 57 V66 H62Z" fill={p.ground} />
          <Drizzle p={p} x={62} y={12} w={36} h={50} />
          <path d="M80 8 V66 M62 40 H98" stroke="#e7d8c8" strokeWidth={1.6} />
          <path d="M62 66 V24 a18 16 0 0 1 36 0 V66" stroke="#e7d8c8" strokeWidth={2.6} fill="none" />
          {[[2, 54], [104, 54]].map(([x0, w]) => (
            <g key={x0}>
              <rect x={x0} y={4} width={w} height={70} fill="#5d3f31" />
              {[0, 1, 2, 3].map((row) => (
                <g key={row}>
                  {Array.from({ length: Math.floor(w / 5) }, (_, index) => (
                    <rect key={index} x={x0 + 2 + index * 5} y={8 + row * 17 + (index % 3)} width={4} height={13 - (index % 3)} fill={spines[(index + row * 2 + x0) % spines.length]} />
                  ))}
                  <rect x={x0} y={21 + row * 17} width={w} height={2} fill="#7a5340" />
                </g>
              ))}
            </g>
          ))}
          <rect y={92} width={160} height={18} fill="#4a3428" />
          <rect x={30} y={76} width={104} height={4} rx={1} fill="#9c7350" />
          <rect x={36} y={80} width={4} height={16} fill="#7a5340" />
          <rect x={124} y={80} width={4} height={16} fill="#7a5340" />
          <Sitter x={44} y={84} hoodie="#6d8fc0" reach={[22, -9]} />
          <path d="M60 76 q6 -4 10 0 q4 -4 10 0" stroke="#f6efe6" strokeWidth={2.4} fill="none" />
          <path d="M102 76 v-6 M98 70 h8 M96 70 q6 -10 12 0Z" stroke="#c9a27e" strokeWidth={1.4} fill="#3f7a5a" />
          <Glow p={p} x={102} y={70} r={26} />
          <rect x={112} y={70} width={14} height={6} fill="#c7795a" />
          <rect x={113} y={66} width={12} height={4} fill="#e2b45a" />
        </>
      )
    },
  },
  {
    id: 'bushaltestelle',
    draw: (p) => {
      const dark = p.night || p.dusk
      return (
        <>
          {[[0, 30, 26], [26, 44, 20], [104, 26, 22], [128, 40, 32]].map(([x, top, w]) => (
            <g key={x}>
              <rect x={x} y={top} width={w} height={70} fill={dark ? '#251d38' : '#8d86a8'} />
              {p.snow && <rect x={x} y={top - 1.5} width={w} height={2} fill="#f4f6fa" />}
              {[0, 1, 2].map((row) => <rect key={row} x={x + 5} y={top + 6 + row * 10} width={4} height={4} fill={dark && (row + x) % 2 ? '#ffd59a' : '#6f6890'} />)}
            </g>
          ))}
          <rect y={86} width={160} height={24} fill={p.snow ? '#e6eaf0' : dark ? '#1c1730' : '#5f5774'} />
          <rect y={84} width={160} height={3} fill="#8d86a8" />
          {!p.snow && (
            <>
              <ellipse cx={40} cy={100} rx={18} ry={2} fill="#ffd59a" opacity={0.3} />
              <ellipse cx={120} cy={104} rx={14} ry={1.6} fill="#9fe0e6" opacity={0.3} />
            </>
          )}
          <rect x={60} y={40} width={64} height={4} fill="#3b3150" />
          <rect x={62} y={44} width={2.5} height={42} fill="#3b3150" />
          <rect x={118} y={44} width={2.5} height={42} fill="#3b3150" />
          <rect x={65} y={46} width={52} height={36} fill="#bfe3ec" opacity={dark ? 0.25 : 0.4} />
          <rect x={92} y={52} width={22} height={28} rx={1} fill={dark ? '#ffcf8a' : '#f6efe6'} opacity={0.85} />
          <rect x={70} y={74} width={20} height={3} fill="#8d86a8" />
          <path d="M140 86 V36" stroke="#2f2840" strokeWidth={1.6} />
          <circle cx={140} cy={32} r={6} fill="#5fa3a5" />
          <path d="M137 32 h6" stroke="#fff" strokeWidth={1.2} />
          <path d="M20 86 V30 q0 -4 6 -4 h4" stroke="#2f2840" strokeWidth={1.6} fill="none" />
          <circle cx={31} cy={28} r={2.2} fill="#ffd59a" />
          {dark && <Glow p={p} x={31} y={40} r={24} />}
          <g transform="translate(46 86)">
            <path d="M-3 0 v-16 M3 0 v-16" stroke="#3b3150" strokeWidth={4.5} strokeLinecap="round" />
            <path d="M-7 -14 q-2 -16 2 -22 q6 -4 12 0 q3 8 1 22Z" fill="#e88fa8" />
            <circle cx={0} cy={-42} r={6} fill="#f1c7a8" />
            <path d="M-6 -43 q1 -10 11 -6 q2 3 -1 4 q-6 -1 -10 3Z" fill="#2f2840" />
            <path d="M5 -30 q6 -2 8 -14" stroke="#e88fa8" strokeWidth={3.6} fill="none" strokeLinecap="round" />
            <path d="M13 -46 v-14" stroke="#2f2840" strokeWidth={1} />
            <path d="M-4 -58 q17 -16 34 0Z" fill="#5fa3a5" />
          </g>
          <Drizzle p={p} x={0} y={4} w={160} h={78} />
        </>
      )
    },
  },
  {
    id: 'balkon',
    draw: (p) => {
      const lit = p.night || p.dusk
      return (
        <>
          <Sun p={p} x={124} y={28} r={13} />
          {[[0, 50, 20], [18, 38, 18], [36, 56, 16], [52, 44, 22], [76, 30, 16], [92, 52, 18], [110, 40, 22], [132, 48, 28]].map(([x, top, w]) => (
            <g key={x}>
              <rect x={x} y={top} width={w} height={60} fill={p.night ? '#241d3a' : p.dusk ? '#4b3866' : '#8d86a8'} />
              {p.snow && <rect x={x} y={top - 1.5} width={w} height={2} fill="#f4f6fa" />}
              {[0, 1, 2].map((row) => <rect key={row} x={x + 4} y={top + 5 + row * 8} width={3} height={3} fill={lit && (row + x) % 3 ? '#ffd59a' : '#6f6890'} />)}
            </g>
          ))}
          <rect y={82} width={160} height={28} fill={p.snow ? '#dfe4ec' : '#6e5a6e'} />
          <path d="M0 64 H160" stroke="#2f2840" strokeWidth={1.6} />
          {Array.from({ length: 21 }, (_, index) => <path key={index} d={`M${index * 8} 64 V84`} stroke="#2f2840" strokeWidth={1} />)}
          <Lights x1={0} x2={160} y={6} sag={5} n={10} />
          {lit && <Glow p={p} x={70} y={80} r={46} />}
          <rect x={48} y={88} width={22} height={4} rx={1} fill="#7a5340" />
          <rect x={50} y={92} width={2.5} height={14} fill="#7a5340" />
          <rect x={65} y={92} width={2.5} height={14} fill="#7a5340" />
          <Sitter x={56} y={88} hoodie="#5fa3a5" reach={[17, -5]} />
          <ellipse cx={74} cy={84} rx={8} ry={6} fill="#c7795a" transform="rotate(-20 74 84)" />
          <circle cx={74} cy={84} r={1.8} fill="#3b2a24" />
          <path d="M80 80 L98 66" stroke="#7a5340" strokeWidth={2.4} strokeLinecap="round" />
          <path d="M84 76 q4 -6 6 -14" stroke={lit ? '#ffd59a' : '#2f2840'} strokeWidth={0.8} fill="none" opacity={0.7} />
          <Plant x={20} y={104} s={1.2} c={p.snow ? '#7a9488' : p.tree} />
          <Plant x={140} y={104} s={1} c="#5f9a6a" />
          <rect x={104} y={92} width={8} height={7} rx={1.5} fill="#f6efe6" />
        </>
      )
    },
  },
]


/** How each motif is drawn, by its id. */
export const DRAWINGS: Record<string, Drawing> = Object.fromEntries(LIST.map((entry) => [entry.id, entry.draw]))

/** "Berge am See, Abend, Herbst": the name of an illustration in the language of the page. */
export function useIlluName(): (id: string) => string {
  const { t } = useTranslation()
  return (id: string) => {
    const [motif, time, season] = id.split('.')
    return `${t(`covers.motifs.${motif}`)}, ${t(`covers.times.${time}`)}, ${t(`covers.seasons.${season}`)}`
  }
}

export function Illustration({ id, className = '' }: { id: string; className?: string }) {
  const name = useIlluName()
  const [m, t, s] = id.split('.') as [string, Time, Season]
  const motif = MOTIFS.find((x) => x.id === m) ?? MOTIFS.find((x) => x.id === 'baum')!
  const time: Time = TIMES.includes(t) ? t : 'tag'
  const season: Season = SEASONS.includes(s) ? s : 'sommer'
  const gid = useId().replace(/:/g, '')
  const pal: Pal = {
    ...GROUND[season],
    snow: season === 'winter',
    night: time === 'nacht',
    dusk: time === 'abend',
    sun: time === 'abend' ? '#ffcf8a' : time === 'morgen' ? '#fff1d6' : '#fff6dc',
  }
  const [a, b] = SKY[time]
  const draw = DRAWINGS[motif.id] ?? DRAWINGS.baum
  return (
    <svg viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={name(`${motif.id}.${time}.${season}`)}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width={160} height={110} fill={`url(#${gid})`} />
      {draw(pal, time)}
      {!motif.indoor && time === 'nacht' && <rect width={160} height={110} fill="#0d1330" opacity={0.28} />}
      {!motif.indoor && time === 'abend' && <rect width={160} height={110} fill="#7a2f4a" opacity={0.1} />}
      {motif.indoor && time === 'nacht' && <rect width={160} height={110} fill="#1b1430" opacity={0.18} />}
    </svg>
  )
}
