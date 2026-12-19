import { useInView } from 'framer-motion';
import { lazy, type ReactNode, Suspense, useEffect, useRef } from 'react';
import { Hero } from './landing/hero/Hero';

/** Below-the-fold sections: each is its own chunk. */
const chunks = {
  numbers: () => import('./landing/LiveNumbers'),
  how: () => import('./landing/HowItWorks'),
  segments: () => import('./landing/Segments'),
  protection: () => import('./landing/Protection'),
  data: () => import('./landing/OpenData'),
  final: () => import('./landing/FinalCta'),
};

const LiveNumbers = lazy(chunks.numbers);
const HowItWorks = lazy(chunks.how);
const Segments = lazy(chunks.segments);
const Protection = lazy(chunks.protection);
const OpenData = lazy(chunks.data);
const FinalCta = lazy(chunks.final);

/** Renders its section once it is within ~one screen of the viewport. */
function Deferred({ minHeight, children }: { minHeight: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { once: true, margin: '0px 0px 900px 0px' });
  const placeholder = <div style={{ minHeight }} />;
  return (
    <div ref={ref}>
      {near ? <Suspense fallback={placeholder}>{children}</Suspense> : placeholder}
    </div>
  );
}

export default function LandingPage() {
  // Fetch the section chunks once the browser is idle, so scrolling never waits on the network.
  useEffect(() => {
    const prefetch = () => Object.values(chunks).forEach((load) => void load());
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(prefetch, 1500);
    return () => clearTimeout(id);
  }, []);

  return (
    <>
      <Hero />
      <Deferred minHeight="42rem">
        <LiveNumbers />
      </Deferred>
      <Deferred minHeight="80rem">
        <HowItWorks />
      </Deferred>
      <Deferred minHeight="70rem">
        <Segments />
      </Deferred>
      <Deferred minHeight="56rem">
        <Protection />
      </Deferred>
      <Deferred minHeight="40rem">
        <OpenData />
      </Deferred>
      <Deferred minHeight="36rem">
        <FinalCta />
      </Deferred>
    </>
  );
}
