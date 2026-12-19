import { motion, useReducedMotion } from 'framer-motion';
import { CreditCard, FileText, MapPin, Phone, UserRound, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Graph, GraphNodeType } from '@/api/types';
import { agencyStatusMeta } from '@/components/risk';
import { layoutGraph, type LaidNode } from './layout';

const FEATURE_ICON: Record<Exclude<GraphNodeType, 'agency'>, LucideIcon> = {
  phone: Phone,
  card: CreditCard,
  address: MapPin,
  director: UserRound,
  ad: FileText,
};

const STEP = 0.32;

function truncate(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * The link graph as plain SVG: agencies as labelled cards, shared features (phone, card, address,
 * director, ad) as small round nodes between them. It reveals outward from the focus agency, so the
 * story reads in order: this agency → the shared phone → the revoked agency.
 */
export function LinkGraph({ graph, focusId }: { graph: Graph; focusId?: string }) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const laid = useMemo(() => layoutGraph(graph, focusId), [graph, focusId]);
  const byId = useMemo(() => new Map(laid.nodes.map((n) => [n.id, n])), [laid]);
  const [hover, setHover] = useState<string | null>(null);

  const linked = useMemo(() => {
    if (!hover) return null;
    const set = new Set([hover]);
    for (const e of laid.edges) {
      if (e.source === hover) set.add(e.target);
      if (e.target === hover) set.add(e.source);
    }
    return set;
  }, [hover, laid]);

  const dim = (id: string) => (linked && !linked.has(id) ? 0.25 : 1);
  const delay = (order: number) => (reduce ? 0 : 0.15 + order * STEP);

  const label = (n: LaidNode) => {
    if (n.type === 'ad' && n.count > 1) return t('graphPage.adsCluster', { count: n.count });
    if (n.type === 'director') return t('graphPage.node.director');
    return n.label;
  };

  return (
    <svg
      viewBox={`0 0 ${laid.width} ${laid.height}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label={graph.explanation}
    >
      {laid.edges.map((e) => {
        const a = byId.get(e.source)!;
        const b = byId.get(e.target)!;
        const toRevoked = a.status === 'revoked' || b.status === 'revoked';
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const bend = 0.12;
        const qx = mx - (b.y - a.y) * bend;
        const qy = my + (b.x - a.x) * bend;
        const stroke = toRevoked ? agencyStatusMeta('revoked').cssVar : 'var(--color-line-strong)';
        const opacity = linked && !(linked.has(e.source) && linked.has(e.target)) ? 0.15 : 1;
        return (
          <g key={`${e.source}-${e.target}-${e.type}`} style={{ opacity }}>
            <motion.path
              d={`M ${a.x} ${a.y} Q ${qx} ${qy} ${b.x} ${b.y}`}
              fill="none"
              stroke={stroke}
              strokeWidth={toRevoked ? 2.2 : 1.6}
              strokeDasharray={e.type === 'mentioned_in' ? '5 5' : undefined}
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{
                duration: reduce ? 0 : 0.6,
                delay: delay(e.order) - 0.1,
                ease: 'easeOut',
              }}
            />
            <title>{t(`graphPage.edge.${e.type}`)}</title>
          </g>
        );
      })}

      {laid.nodes.map((n) => {
        const common = {
          initial: reduce ? false : { opacity: 0, scale: 0.6 },
          animate: { opacity: dim(n.id), scale: 1 },
          transition: {
            type: 'spring' as const,
            stiffness: 220,
            damping: 20,
            delay: delay(n.order),
          },
          onMouseEnter: () => setHover(n.id),
          onMouseLeave: () => setHover(null),
          style: { transformOrigin: `${n.x}px ${n.y}px`, transformBox: 'view-box' as const },
        };

        if (n.type === 'agency') {
          const meta = agencyStatusMeta(n.status ?? 'active');
          const name = truncate(n.label, 24);
          const statusText = t(meta.labelKey);
          const w = Math.max(150, name.length * 8.4 + 44, statusText.length * 6.6 + 44);
          return (
            <motion.g key={n.id} {...common}>
              {n.status === 'revoked' && (
                <motion.rect
                  x={n.x - w / 2 - 8}
                  y={n.y - 34}
                  width={w + 16}
                  height={68}
                  rx={22}
                  fill={meta.cssVar}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: reduce ? 0.12 : [0, 0.22, 0.12] }}
                  transition={{ delay: delay(n.order) + 0.25, duration: 0.9 }}
                />
              )}
              <rect
                x={n.x - w / 2}
                y={n.y - 26}
                width={w}
                height={52}
                rx={16}
                fill="var(--color-surface)"
                stroke={meta.cssVar}
                strokeWidth={n.status === 'active' ? 1.4 : 2.4}
              />
              <circle cx={n.x - w / 2 + 18} cy={n.y - 6} r={4.5} fill={meta.cssVar} />
              <text x={n.x - w / 2 + 30} y={n.y - 2} className="fill-ink text-[14px] font-semibold">
                {name}
              </text>
              <text x={n.x - w / 2 + 30} y={n.y + 15} className="fill-ink-muted text-[11.5px]">
                {statusText}
              </text>
              <title>{`${n.label} — ${t(meta.labelKey)}`}</title>
            </motion.g>
          );
        }

        const Icon = FEATURE_ICON[n.type];
        const isAd = n.type === 'ad';
        return (
          <motion.g key={n.id} {...common}>
            {isAd ? (
              <rect
                x={n.x - 22}
                y={n.y - 22}
                width={44}
                height={44}
                rx={12}
                fill="var(--color-well)"
                stroke="var(--color-line-strong)"
                strokeDasharray="4 3"
              />
            ) : (
              <circle
                cx={n.x}
                cy={n.y}
                r={22}
                fill="var(--color-surface)"
                stroke="var(--color-ink)"
                strokeWidth={1.4}
              />
            )}
            <Icon
              x={n.x - 9}
              y={n.y - 9}
              width={18}
              height={18}
              className="text-ink"
              strokeWidth={1.8}
            />
            <text
              x={n.x}
              y={n.y + 40}
              textAnchor="middle"
              className={
                n.type === 'phone' || n.type === 'card'
                  ? 'fill-ink font-mono text-[12px]'
                  : 'fill-ink text-[12.5px]'
              }
              style={{ paintOrder: 'stroke', stroke: 'var(--color-surface)', strokeWidth: 4 }}
            >
              {truncate(label(n), 30)}
            </text>
            <title>{label(n)}</title>
          </motion.g>
        );
      })}
    </svg>
  );
}
