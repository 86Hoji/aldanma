import type { ReactNode } from 'react';
import { cn } from '../cn';
import { Container } from './Container';

/** Content area for inner site pages: clears the fixed header. */
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Container className={cn('pt-[calc(var(--header-h)+4rem)] pb-24', className)}>
      {children}
    </Container>
  );
}
