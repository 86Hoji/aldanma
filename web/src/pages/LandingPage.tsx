import { useInView } from 'framer-motion';
import {
  lazy,
  type ReactNode,
  startTransition,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react';
import { SectionErrorBoundary } from '@/components/SectionErrorBoundary';
import { Hero } from './landing/hero/Hero';

/** Below-the-fold sections: each is its own chunk. */
const chunks = {
  steps: () => import('./landing/Steps'),
  numbers: () => import('./landing/LiveNumbers'),
  pipeline: () => import('./landing/Pipeline'),
  evidence: () => import('./landing/Evidence'),
  law: () => import('./landing/LawVsAd'),
  story: () => import('./landing/Story'),
  segments: () => import('./landing/Segments'),
  protection: () => import('./landing/Protection'),
  data: () => import('./landing/OpenData'),
  final: () => import('./landing/FinalCta'),
};

const Steps = lazy(chunks.steps);
const LiveNumbers = lazy(chunks.numbers);
const Pipeline = lazy(chunks.pipeline);
const Evidence = lazy(chunks.evidence);
const LawVsAd = lazy(chunks.law);
const Story = lazy(chunks.story);
const Segments = lazy(chunks.segments);
const Protection = lazy(chunks.protection);
const OpenData = lazy(chunks.data);
const FinalCta = lazy(chunks.final);

/**
 * Renders its section once it nears the viewport, or once the page is idle, whichever comes
 * first. Mounting on idle means no section depends on an intersection callback to exist:
 * a fast fling, a full-page capture or a slow device still finds every section in place.
 */
function Deferred({
  minHeight,
  ready,
  children,
}: {
  minHeight: string;
  ready: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { once: true, margin: '0px 0px 900px 0px' });
  const placeholder = <div style={{ minHeight }} />;
  return (
    <div ref={ref}>
      {near || ready ? (
        <SectionErrorBoundary>
          <Suspense fallback={placeholder}>{children}</Suspense>
        </SectionErrorBoundary>
      ) : (
        placeholder
      )}
    </div>
  );
}

export default function LandingPage() {
  const [ready, setReady] = useState(false);

  // Once the hero has had the main thread, fetch every section chunk, then mount them all
  // in a transition, so scrolling never waits on the network or lands on an empty block.
  useEffect(() => {
    let cancelled = false;
    const mountAll = () => {
      Promise.allSettled(Object.values(chunks).map((load) => load())).then(() => {
        if (!cancelled) startTransition(() => setReady(true));
      });
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(mountAll, { timeout: 2000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const id = setTimeout(mountAll, 1200);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, []);

  return (
    <>
      <Hero />
      <Deferred ready={ready} minHeight="16rem">
        <Steps />
      </Deferred>
      <Deferred ready={ready} minHeight="24rem">
        <LiveNumbers />
      </Deferred>
      <Deferred ready={ready} minHeight="40rem">
        <Pipeline />
      </Deferred>
      <Deferred ready={ready} minHeight="90rem">
        <Evidence />
      </Deferred>
      <Deferred ready={ready} minHeight="56rem">
        <LawVsAd />
      </Deferred>
      <Deferred ready={ready} minHeight="300svh">
        <Story />
      </Deferred>
      <Deferred ready={ready} minHeight="70rem">
        <Segments />
      </Deferred>
      <Deferred ready={ready} minHeight="56rem">
        <Protection />
      </Deferred>
      <Deferred ready={ready} minHeight="24rem">
        <OpenData />
      </Deferred>
      <Deferred ready={ready} minHeight="32rem">
        <FinalCta />
      </Deferred>
    </>
  );
}
