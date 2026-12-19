import type { ElementType, HTMLAttributes } from 'react';
import { cn } from '../cn';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
}

/** A solid white card: hairline border, soft shadow. The site has no glass outside the header. */
export function Card({ as: Tag = 'div', className, ...rest }: CardProps) {
  return <Tag className={cn('card relative', className)} {...rest} />;
}
