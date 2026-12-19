import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';
import { cn } from '../cn';

export interface SectionHeadingProps {
  title: ReactNode;
  lede?: ReactNode;
  /** id for the h2, so the section can be aria-labelledby it. */
  id?: string;
  className?: string;
}

/** Section opener: a display-face title and an optional lede. No eyebrow, no numbering. */
export function SectionHeading({ title, lede, id, className }: SectionHeadingProps) {
  return (
    <motion.div
      className={cn('max-w-3xl', className)}
      variants={staggerChildren(0.07)}
      initial="hidden"
      whileInView="visible"
      viewport={viewportOnce}
    >
      <motion.h2 variants={reveal} id={id} className="text-title text-ink">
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
