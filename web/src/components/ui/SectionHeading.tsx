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
  /** Wide screens: title on the left, lede on the right, so the opener spans the row. */
  split?: boolean;
}

/** Section opener: a display-face title and an optional lede. No eyebrow, no numbering. */
export function SectionHeading({ title, lede, id, className, split }: SectionHeadingProps) {
  return (
    <motion.div
      className={cn(
        split ? 'grid gap-5 lg:grid-cols-12 lg:items-end lg:gap-12' : 'max-w-3xl',
        className,
      )}
      variants={staggerChildren(0.07)}
      initial="hidden"
      whileInView="visible"
      viewport={viewportOnce}
    >
      <motion.h2
        variants={reveal}
        id={id}
        className={cn('text-title text-ink', split && 'lg:col-span-6')}
      >
        {title}
      </motion.h2>
      {lede && (
        <motion.p
          variants={reveal}
          className={cn(
            'max-w-2xl text-lede text-ink-muted',
            split ? 'lg:col-span-6 lg:pb-1' : 'mt-5',
          )}
        >
          {lede}
        </motion.p>
      )}
    </motion.div>
  );
}
