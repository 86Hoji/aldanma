import type { ElementType, HTMLAttributes } from 'react';
import { cn } from '../cn';

export interface ContainerProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
}

/** Site width (78rem) with the fluid gutter. Sections are full-bleed; their content sits in this. */
export function Container({ as: Tag = 'div', className, ...rest }: ContainerProps) {
  return (
    <Tag className={cn('mx-auto w-full max-w-site px-(--space-gutter)', className)} {...rest} />
  );
}
