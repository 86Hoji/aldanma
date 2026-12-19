import { motion, type MotionValue } from 'framer-motion';
import { type CSSProperties, type RefObject, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ease } from '@/styles/motion';
import { LAND_ROWS, MAP_HEIGHT, MAP_STEP, MAP_WIDTH, ORIGIN, ROUTES } from './flightMap.data';

/** One path of zero-length segments; round caps turn each into a dot. */
function buildDots(): string {
  let d = '';
  LAND_ROWS.forEach((runs, row) => {
    const y = row * MAP_STEP;
    const offset = row % 2 ? MAP_STEP / 2 : 0;
    for (const [from, to] of runs) {
      for (let c = from; c <= to; c++) d += `M${c * MAP_STEP + offset} ${y}h0`;
    }
  });
  return d;
}

const DOTS = buildDots();

/** Map units → screen px. Smaller screens get a tighter map so routes leave the frame sooner. */
const scaleFor = (width: number, wide: boolean) => (wide ? 0.9 : width >= 768 ? 0.82 : 0.7);
/** The CSS lg breakpoint (two columns). Matched as a media query, like the CSS: the frame's
 *  clientWidth leaves out the scrollbar and would read 1009px at a 1024px viewport. */
const WIDE = '(min-width: 64rem)';
/** Labels closer than this to the top would sit under the floating header. */
const LABEL_TOP_CLEARANCE = 112;
/** Default top fade of the map (px): transparent down to FADE_FROM, opaque from FADE_TO. */
const FADE_FROM = 72;
const FADE_TO = 192;

/** Keeps strokes and text at a fixed screen size whatever the map scale. */
const px = (n: number): string => `calc(${n}px / var(--map-k, 1))`;

export interface FlightMapProps {
  /** Static routes, no travelling planes. */
  still: boolean;
  /** Tashkent is pinned just above this element's top-left corner (the live check). */
  anchorRef: RefObject<HTMLElement | null>;
  /** The hero copy. When the layout stacks, routes never enter it. */
  copyRef: RefObject<HTMLElement | null>;
  /** Pointer parallax offsets (px), opposite to the scene's. */
  x?: MotionValue<number>;
  y?: MotionValue<number>;
}

/**
 * Faint dotted map with routes from Tashkent to Seoul, New York, Warsaw and Bangkok.
 * Tashkent sits at the live check, so the routes fan out from the ad being checked. Kept quiet:
 * it is the backdrop, the check is the subject.
 * Routes draw once on load; a dot then travels each one, as a flight tracker shows a plane.
 * Decorative for assistive tech: the hero text carries the meaning.
 */
export function FlightMap({ still, anchorRef, copyRef, x, y }: FlightMapProps) {
  const { t } = useTranslation();
  const frameRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);

  // Position the map in the DOM directly (no React state), then fade it in; again on resize.
  // A passive effect, because the anchor's ref is attached after this component's layout phase.
  useEffect(() => {
    const frame = frameRef.current;
    const map = mapRef.current;
    const anchor = anchorRef.current;
    const copy = copyRef.current;
    if (!frame || !map || !anchor) return;

    const place = () => {
      const width = frame.clientWidth;
      const wide = window.matchMedia(WIDE).matches;
      const k = scaleFor(width, wide);
      // offsetLeft/Top ignore entrance transforms, so the pin doesn't drift.
      const ax = anchor.offsetLeft + 6;
      const ay = Math.max(anchor.offsetTop - 30, LABEL_TOP_CLEARANCE);
      const left = ax - ORIGIN.x * k;
      const top = ay - ORIGIN.y * k;
      map.style.setProperty('--map-k', String(k));
      map.style.width = `${MAP_WIDTH * k}px`;
      map.style.height = `${MAP_HEIGHT * k}px`;
      map.style.left = `${left}px`;
      map.style.top = `${top}px`;
      // Full opacity: the strokes carry their own low opacity, so the labels keep AA contrast.
      map.style.opacity = '1';

      // The top fade keeps routes out from under the header. When the layout stacks, the
      // copy sits right above Tashkent: the map starts below the copy's last line, so no
      // route crosses text. On wide screens the fade ends at the pin at the latest.
      let fadeFrom: number;
      let fadeTo: number;
      if (!wide) {
        const copyBottom = copy ? copy.offsetTop + copy.offsetHeight : ay - 50;
        fadeFrom = copyBottom + 6;
        fadeTo = Math.max(fadeFrom + 1, Math.min(ay - 8, fadeFrom + 28));
      } else {
        fadeTo = Math.min(FADE_TO, ay + 5);
        fadeFrom = Math.min(FADE_FROM, fadeTo - 50);
      }
      frame.style.setProperty('--fade-from', `${fadeFrom}px`);
      frame.style.setProperty('--fade-to', `${fadeTo}px`);

      // A label that would sit under the live check (the map is behind it) is hidden whole,
      // rather than shown cut off at the card's edge.
      const card = {
        x0: anchor.offsetLeft,
        y0: anchor.offsetTop - 4,
        x1: anchor.offsetLeft + anchor.offsetWidth,
        y1: anchor.offsetTop + anchor.offsetHeight,
      };
      for (const label of map.querySelectorAll<SVGTextElement>('[data-label]')) {
        const sx = left + Number(label.dataset.x) * k;
        const sy = top + Number(label.dataset.y) * k;
        const fits = sy > LABEL_TOP_CLEARANCE && sx > 24 && sx < width - 24;
        const box = label.getBBox(); // map units; zero while hidden on phones
        const lx0 = left + box.x * k;
        const ly0 = top + box.y * k;
        const underCard =
          box.width > 0 &&
          lx0 + box.width * k > card.x0 &&
          lx0 < card.x1 &&
          ly0 + box.height * k > card.y0 &&
          ly0 < card.y1;
        label.style.visibility = fits && !underCard ? 'visible' : 'hidden';
      }
    };

    place();
    const observer = new ResizeObserver(place);
    observer.observe(frame);
    observer.observe(anchor);
    if (copy) observer.observe(copy);
    return () => observer.disconnect();
  }, [anchorRef, copyRef]);

  return (
    <div
      ref={frameRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden mask-[linear-gradient(to_bottom,transparent_var(--fade-from,4.5rem),#000_var(--fade-to,12rem),#000_62%,transparent_98%)]"
    >
      <motion.div
        ref={mapRef}
        style={{ x, y }}
        className="absolute opacity-0 transition-opacity duration-700 ease-standard"
      >
        <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} className="block h-full w-full">
          <defs>
            <radialGradient
              id="map-fade"
              cx={ORIGIN.x}
              cy={ORIGIN.y}
              r="1100"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="var(--color-ink)" stopOpacity="0.07" />
              <stop offset="1" stopColor="var(--color-ink)" stopOpacity="0.02" />
            </radialGradient>
          </defs>

          {/* Land: hidden on phones, where the map simplifies to routes only. */}
          <path
            d={DOTS}
            className="hidden md:block"
            stroke="url(#map-fade)"
            strokeLinecap="round"
            fill="none"
            style={{ strokeWidth: px(2.3) }}
          />

          {/* Tashkent's parallel, like a line on a navigation chart. */}
          <line
            x1={0}
            x2={MAP_WIDTH}
            y1={ORIGIN.y}
            y2={ORIGIN.y}
            stroke="var(--color-primary)"
            strokeOpacity={0.1}
            strokeLinecap="round"
            style={{ strokeWidth: px(1), strokeDasharray: `${px(1)} ${px(7)}` }}
          />

          {ROUTES.map((route, i) => (
            <g key={route.code}>
              <motion.path
                d={route.d}
                fill="none"
                stroke="var(--color-primary)"
                strokeOpacity={0.22}
                strokeLinecap="round"
                style={{ strokeWidth: px(1.1) }}
                initial={still ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.6, delay: 0.35 + i * 0.22, ease: ease.inOutSoft }}
              />
              {!still && (
                // Hidden until its first departure; fades in after take-off, out on landing.
                <g opacity={0}>
                  <circle r={7} fill="var(--color-primary)" opacity={0.07} />
                  <circle r={2.6} fill="var(--color-primary)" opacity={0.75} />
                  <animateMotion
                    path={route.d}
                    dur={`${6.5 + i * 1.1}s`}
                    begin={`${2.2 + i * 0.7}s`}
                    repeatCount="indefinite"
                    keyPoints="0;1"
                    keyTimes="0;1"
                    calcMode="spline"
                    keySplines="0.45 0 0.3 1"
                  />
                  <animate
                    attributeName="opacity"
                    values="0;1;1;0"
                    keyTimes="0;0.08;0.88;1"
                    dur={`${6.5 + i * 1.1}s`}
                    begin={`${2.2 + i * 0.7}s`}
                    repeatCount="indefinite"
                  />
                </g>
              )}
              <circle
                cx={route.x}
                cy={route.y}
                r={3.4}
                fill="var(--color-page)"
                stroke="var(--color-primary)"
                strokeOpacity={0.45}
                style={{ strokeWidth: px(1.2) }}
              />
              <text
                data-label
                data-x={route.x}
                data-y={route.y}
                x={route.x + 12}
                y={route.y + 4}
                className="hidden font-mono tracking-[0.12em] uppercase md:block"
                style={{ fontSize: px(11) } as CSSProperties}
              >
                <tspan fill="var(--color-primary)" fontWeight={600}>
                  {route.code}
                </tspan>
                <tspan dx={8} fill="var(--color-ink-muted)">
                  {t(`landing.map.${route.key}`)}
                </tspan>
              </text>
            </g>
          ))}

          {/* Origin: Tashkent, a solid dot in the primary colour. */}
          <circle
            cx={ORIGIN.x}
            cy={ORIGIN.y}
            r={12}
            fill="none"
            stroke="var(--color-primary)"
            strokeOpacity={0.2}
            style={{ strokeWidth: px(1) }}
          />
          <circle cx={ORIGIN.x} cy={ORIGIN.y} r={4.6} fill="var(--color-primary)" />
          {/* A halo in the page colour keeps the label legible where routes leave Tashkent. */}
          <text
            x={ORIGIN.x + 22}
            y={ORIGIN.y + 4}
            className="font-mono tracking-[0.12em] uppercase"
            stroke="var(--color-page)"
            strokeOpacity={0.9}
            strokeLinejoin="round"
            style={{ fontSize: px(11), strokeWidth: px(5), paintOrder: 'stroke' }}
          >
            <tspan fill="var(--color-primary)" fontWeight={600}>
              TAS
            </tspan>
            <tspan dx={8} fill="var(--color-ink-muted)">
              {t('landing.map.tashkent')}
            </tspan>
            <tspan dx={10} fill="var(--color-ink-muted)" className="hidden sm:inline">
              41°18′N 69°14′E
            </tspan>
          </text>
        </svg>
      </motion.div>
    </div>
  );
}
