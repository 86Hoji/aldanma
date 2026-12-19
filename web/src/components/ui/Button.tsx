import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { spring } from '@/styles/motion';
import { cn } from '../cn';

const MotionLink = motion.create(Link);

/** inverse / inverseGhost: on the dark band (numbers, final call). */
export type ButtonVariant = 'primary' | 'ghost' | 'inverse' | 'inverseGhost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icon before the label. */
  icon?: LucideIcon;
  /** Icon after the label; nudges forward on hover (for "go" actions). */
  iconEnd?: LucideIcon;
  className?: string;
  children: ReactNode;
  'aria-label'?: string;
  onClick?: () => void;
}

/** Internal route (react-router). */
interface ToProps extends BaseProps {
  to: string;
  href?: never;
  type?: never;
  disabled?: never;
}
/** External link; opens in a new tab. */
interface HrefProps extends BaseProps {
  href: string;
  to?: never;
  type?: never;
  disabled?: never;
}
interface NativeProps extends BaseProps {
  to?: never;
  href?: never;
  type?: 'button' | 'submit';
  disabled?: boolean;
}

export type ButtonProps = ToProps | HrefProps | NativeProps;

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white shadow-card hover:bg-primary-hover',
  ghost: 'chip text-ink hover:border-primary/40 hover:bg-primary-soft hover:text-primary-hover',
  inverse: 'bg-surface text-ink hover:bg-page',
  inverseGhost: 'border border-band-line text-on-band hover:border-on-band-muted',
};

const SIZE: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-4 text-sm',
  md: 'h-11 gap-2 px-5 text-[0.9375rem]',
  lg: 'h-13 gap-2.5 px-6 text-base',
};

const ICON_SIZE: Record<ButtonSize, number> = { sm: 16, md: 18, lg: 19 };

/** Primary (solid blue-green) or ghost (white, outlined) action. Lifts on hover, presses on tap. */
export function Button(props: ButtonProps) {
  const {
    variant = 'primary',
    size = 'md',
    icon: Icon,
    iconEnd: IconEnd,
    className,
    children,
    onClick,
    'aria-label': ariaLabel,
  } = props;

  const classes = cn(
    'group relative inline-flex items-center justify-center rounded-pill font-semibold whitespace-nowrap select-none',
    'transition-[background-color,border-color,color,box-shadow] duration-200 ease-standard',
    'disabled:pointer-events-none disabled:opacity-50',
    VARIANT[variant],
    SIZE[size],
    className,
  );

  const content = (
    <>
      {Icon && <Icon aria-hidden size={ICON_SIZE[size]} strokeWidth={2} />}
      <span>{children}</span>
      {IconEnd && (
        <IconEnd
          aria-hidden
          size={ICON_SIZE[size]}
          strokeWidth={2}
          className="transition-transform duration-200 ease-out-expo group-hover:translate-x-0.5"
        />
      )}
    </>
  );

  const motionProps = {
    whileHover: { y: -1.5 },
    whileTap: { scale: 0.97, y: 0 },
    transition: spring.snappy,
  };

  if (props.to !== undefined) {
    return (
      <MotionLink
        to={props.to}
        className={classes}
        onClick={onClick}
        aria-label={ariaLabel}
        {...motionProps}
      >
        {content}
      </MotionLink>
    );
  }

  if (props.href !== undefined) {
    return (
      <motion.a
        href={props.href}
        target="_blank"
        rel="noopener noreferrer"
        className={classes}
        onClick={onClick}
        aria-label={ariaLabel}
        {...motionProps}
      >
        {content}
      </motion.a>
    );
  }

  return (
    <motion.button
      type={props.type ?? 'button'}
      disabled={props.disabled}
      className={classes}
      onClick={onClick}
      aria-label={ariaLabel}
      {...motionProps}
    >
      {content}
    </motion.button>
  );
}
