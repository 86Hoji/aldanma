import { motion, type MotionValue, useTransform } from 'framer-motion';
import { useTranslation } from 'react-i18next';

/** Schematic positions (not to scale): Tashkent far north-west, Bangkok, the border, Myanmar. */
const P = {
  tas: { x: 92, y: 74 },
  bkk: { x: 402, y: 350 },
  border: { x: 312, y: 306 },
  mm: { x: 238, y: 262 },
} as const;

const FLIGHT = `M${P.tas.x} ${P.tas.y} C 260 40, 430 170, ${P.bkk.x} ${P.bkk.y}`;
const ROAD = `M${P.bkk.x} ${P.bkk.y} C 372 344, 340 330, ${P.border.x} ${P.border.y}`;
const CROSS = `M${P.border.x} ${P.border.y} C 290 290, 262 280, ${P.mm.x} ${P.mm.y}`;

interface Props {
  /** Scroll progress of the story section, or null for the still (reduced-motion) version. */
  progress: MotionValue<number> | null;
  /** Progress at which each beat arrives. */
  arrive: readonly number[];
}

function useDraw(progress: MotionValue<number> | null, from: number, to: number) {
  const fallback = useTransform(() => 1);
  const drawn = useTransform(progress ?? fallback, [from, to], [0, 1], { clamp: true });
  return progress ? drawn : fallback;
}

function Pin({
  x,
  y,
  code,
  name,
  show,
  danger,
  labelLeft,
}: {
  x: number;
  y: number;
  code: string;
  name: string;
  show: MotionValue<number>;
  danger?: boolean;
  labelLeft?: boolean;
}) {
  const colour = danger ? 'var(--color-risk-red)' : 'var(--color-ink)';
  return (
    <motion.g style={{ opacity: show }}>
      <circle cx={x} cy={y} r={14} fill={colour} fillOpacity={0.1} />
      <circle cx={x} cy={y} r={5.5} fill={colour} />
      <text
        x={labelLeft ? x - 18 : x + 18}
        y={y - 4}
        textAnchor={labelLeft ? 'end' : 'start'}
        className="font-mono text-[12px] tracking-[0.12em]"
        fill={colour}
      >
        {code}
      </text>
      <text
        x={labelLeft ? x - 18 : x + 18}
        y={y + 13}
        textAnchor={labelLeft ? 'end' : 'start'}
        className="text-[13px]"
        fill="var(--color-ink-muted)"
      >
        {name}
      </text>
    </motion.g>
  );
}

/**
 * The route of the story, drawn as the beats arrive: the ad in Tashkent, the flight to Bangkok,
 * the minibus to the border, the crossing into Myanmar. Schematic, not a map to scale.
 */
export function StoryRoute({ progress, arrive }: Props) {
  const { t } = useTranslation();
  const [a0 = 0, a1 = 0.27, a2 = 0.5] = arrive;
  const tasOn = useDraw(progress, a0, a0 + 0.05);
  const flight = useDraw(progress, a1 - 0.04, a1 + 0.1);
  const bkkOn = useDraw(progress, a1 + 0.08, a1 + 0.12);
  const road = useDraw(progress, a1 + 0.1, a1 + 0.18);
  const borderOn = useDraw(progress, a1 + 0.16, a1 + 0.2);
  const cross = useDraw(progress, a2 - 0.02, a2 + 0.1);
  const mmOn = useDraw(progress, a2 + 0.08, a2 + 0.12);

  return (
    <svg
      viewBox="0 0 520 420"
      className="h-auto w-full"
      role="img"
      aria-label={t('landing.story.map.label')}
    >
      {/* A faint graticule, so the route reads as geography. */}
      <g stroke="var(--color-line)" strokeWidth={1}>
        {[70, 150, 230, 310, 390].map((y) => (
          <line key={`h${y}`} x1={20} x2={500} y1={y} y2={y} strokeDasharray="2 6" />
        ))}
        {[80, 180, 280, 380, 480].map((x) => (
          <line key={`v${x}`} y1={20} y2={400} x1={x} x2={x} strokeDasharray="2 6" />
        ))}
      </g>
      {/* The border itself: a soft dashed line between Thailand and Myanmar. */}
      <motion.path
        d="M300 210 C 318 250, 300 300, 330 360"
        stroke="var(--color-ink-faint)"
        strokeWidth={1.25}
        strokeDasharray="5 5"
        fill="none"
        style={{ opacity: borderOn }}
      />
      <motion.path
        d={FLIGHT}
        stroke="var(--color-primary)"
        strokeWidth={1.75}
        strokeDasharray="3 6"
        strokeLinecap="round"
        fill="none"
        style={{ pathLength: flight }}
      />
      <motion.path
        d={ROAD}
        stroke="var(--color-ink)"
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
        style={{ pathLength: road }}
      />
      <motion.path
        d={CROSS}
        stroke="var(--color-risk-red)"
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
        style={{ pathLength: cross }}
      />

      <Pin {...P.tas} code="TAS" name={t('landing.map.tashkent')} show={tasOn} />
      <Pin {...P.bkk} code="BKK" name={t('landing.map.bangkok')} show={bkkOn} />
      <Pin {...P.border} code="—" name={t('landing.story.map.border')} show={borderOn} labelLeft />
      <Pin {...P.mm} code="MM" name={t('landing.story.map.myanmar')} show={mmOn} danger labelLeft />
    </svg>
  );
}
