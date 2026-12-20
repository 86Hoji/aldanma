import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, FileText, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Evidence, EvidenceShared, RiskLevel } from '@/api/types';
import { riskLevelMeta } from '@/components/risk';
import { Button } from '@/components/ui/Button';
import { ease, viewportOnce } from '@/styles/motion';
import { LEVELS } from './levels';

const W = 360;
const H = 300;
const CX = W / 2;
const CY = H / 2 + 6;
const R = 112;

/** The shared number most worth showing: the hero's phone, else the first one of an unlisted agency. */
function featuredShared(ev: Evidence): EvidenceShared | undefined {
  const unlisted = ev.shared.filter((s) => s.agency?.masked);
  const heroPhone = ev.hero?.extracted.phones[0];
  return (
    unlisted.find((s) => s.masked === heroPhone && s.agency?.name === ev.hero?.agency?.name) ??
    unlisted[0]
  );
}

/** One phone in the middle, every ad that carries it around it, each in its verdict's colour. */
function Radial({ item }: { item: EvidenceShared }) {
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const levels: RiskLevel[] = LEVELS.flatMap((l) => Array<RiskLevel>(item.levels[l] ?? 0).fill(l));
  const n = levels.length;
  const nodes = levels.map((level, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return { level, x: CX + Math.cos(a) * R, y: CY + Math.sin(a) * R * 0.86 };
  });

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full max-w-[26rem]"
      role="img"
      aria-label={t('landing.evidence.cluster.title', { count: item.ads })}
    >
      {nodes.map((node, i) => (
        <motion.line
          key={`l${i}`}
          x1={CX}
          y1={CY}
          x2={node.x}
          y2={node.y}
          stroke="var(--color-ink)"
          strokeOpacity={0.25}
          strokeWidth={1}
          initial={reduce ? false : { pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={viewportOnce}
          transition={{ duration: 0.5, delay: 0.3 + i * 0.12, ease: ease.outExpo }}
        />
      ))}
      {nodes.map((node, i) => {
        const meta = riskLevelMeta(node.level);
        return (
          <motion.g
            key={`n${i}`}
            initial={reduce ? false : { opacity: 0, scale: 0.6 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={viewportOnce}
            transition={{ duration: 0.4, delay: 0.55 + i * 0.12, ease: ease.outExpo }}
            style={{ transformOrigin: `${node.x}px ${node.y}px` }}
          >
            <rect
              x={node.x - 17}
              y={node.y - 21}
              width={34}
              height={42}
              rx={6}
              fill="var(--color-surface)"
              stroke={meta.cssVar}
              strokeWidth={1.5}
            />
            <rect x={node.x - 17} y={node.y - 21} width={34} height={5} rx={2} fill={meta.cssVar} />
            <FileText
              x={node.x - 8}
              y={node.y - 8}
              width={16}
              height={16}
              color="var(--color-ink-muted)"
            />
          </motion.g>
        );
      })}
      <circle cx={CX} cy={CY} r={30} fill="var(--color-ink)" />
      <Phone x={CX - 11} y={CY - 11} width={22} height={22} color="white" />
      <rect
        x={CX - 66}
        y={CY + 38}
        width={132}
        height={24}
        rx={12}
        fill="var(--color-surface)"
        stroke="var(--color-line)"
      />
      <text
        x={CX}
        y={CY + 54}
        textAnchor="middle"
        className="font-mono text-[11.5px]"
        fill="var(--color-ink)"
      >
        {item.masked}
      </text>
    </svg>
  );
}

/** "One number, N ads": the shared-identifier finding, with the other unlisted numbers and the graph. */
export function SharedCluster({ ev }: { ev: Evidence }) {
  const { t } = useTranslation();
  const item = featuredShared(ev);
  if (!item) return null;
  // Other numbers of unlisted agencies, grouped by agency: different numbers can mask to the same
  // last two digits, so listing them one by one would look like one number repeated.
  const others: { agency: string; counts: number[] }[] = [];
  for (const s of ev.shared) {
    if (s === item || !s.agency?.masked) continue;
    const row = others.find((o) => o.agency === s.agency?.name);
    if (row) row.counts.push(s.ads);
    else others.push({ agency: s.agency.name, counts: [s.ads] });
  }
  const verdicts = LEVELS.filter((l) => item.levels[l])
    .map((l) => `${item.levels[l]} — ${t(riskLevelMeta(l).labelKey).toLowerCase()}`)
    .join(', ');

  return (
    <div className="grid items-center gap-x-12 gap-y-8 rounded-panel bg-page p-5 ring-1 ring-line ring-inset sm:p-8 lg:grid-cols-12">
      <div className="flex justify-center lg:col-span-5">
        <Radial item={item} />
      </div>
      <div className="lg:col-span-7">
        <h3 className="text-title text-ink">
          {t('landing.evidence.cluster.title', { count: item.ads })}
        </h3>
        <p className="mt-4 max-w-xl text-lede text-ink-muted">
          {t('landing.evidence.cluster.text', {
            count: item.ads,
            agency: item.agency?.name ?? '—',
            channels: item.channels.join(', '),
          })}
        </p>
        <p className="figures mt-3 text-sm text-ink-muted">
          {t('landing.evidence.cluster.verdicts', { list: verdicts })}
        </p>

        {others.length > 0 && (
          <div className="mt-6">
            <p className="text-sm font-semibold text-ink">{t('landing.evidence.cluster.others')}</p>
            <ul className="mt-2 divide-y divide-line rounded-md bg-surface ring-1 ring-line ring-inset">
              {others.map((o) => (
                <li
                  key={o.agency}
                  className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-semibold text-ink">{o.agency}</span>
                  <span className="figures text-ink-muted">
                    {t('landing.evidence.cluster.numbers', { count: o.counts.length })}
                  </span>
                  <span className="figures ml-auto text-ink">
                    {t('landing.evidence.cluster.perNumber', { list: o.counts.join(' · ') })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-4 max-w-xl text-sm text-ink-muted">
          {t('landing.evidence.cluster.normal')}
        </p>
        <div className="mt-6">
          <Button to="/graph/demo" variant="ghost" iconEnd={ArrowRight}>
            {t('landing.evidence.cluster.graph')}
          </Button>
        </div>
      </div>
    </div>
  );
}
