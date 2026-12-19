import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';
import { cn } from '../cn';

export interface SectionHeadingProps {
  /** Two-digit section number, e.g. "02". Rendered in gold mono. */
  index?: string;
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  /** id for the h2, so the section can be aria-labelledby it. */
  id?: string;
  className?: string;
}

/** Left-aligned section opener: index + eyebrow, serif title, lede. Reveals once on scroll. */
export function SectionHeading({
  index,
  eyebrow,
  title,
  lede,
  id,
  className,
}: SectionHeadingProps) {
  return (
    <motion.div
      className={cn('max-w-3xl', className)}
      variants={staggerChildren(0.07)}
      initial="hidden"
      whileInView="visible"
      viewport={viewportOnce}
    >
      <motion.p variants={reveal} className="eyebrow flex items-center gap-3 text-turquoise-bright">
        {index && <span className="text-gold">{index}</span>}
        <span aria-hidden className="h-px w-8 bg-turquoise/45" />
        <span>{eyebrow}</span>
      </motion.p>
      <motion.h2 variants={reveal} id={id} className="mt-5 text-title text-ink">
        {title}
      </motion.h2>
      {lede && (
        <motion.p variants={reveal} className="mt-5 max-w-2xl text-lede text-ink-muted">
          {lede}
        </motion.p>
      )}
    </motion.div>
  );
}
