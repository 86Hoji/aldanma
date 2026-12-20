import { MotionConfig } from 'framer-motion';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LoadingState } from '@/components/LoadingState';
import { SiteLayout } from '@/layouts/SiteLayout';
import { TmaLayout } from '@/layouts/TmaLayout';

const LandingPage = lazy(() => import('@/pages/LandingPage'));
const CheckPage = lazy(() => import('@/pages/CheckPage'));
const ResultPage = lazy(() => import('@/pages/ResultPage'));
const GraphPage = lazy(() => import('@/pages/GraphPage'));
const DataPage = lazy(() => import('@/pages/DataPage'));
const MethodPage = lazy(() => import('@/pages/MethodPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const TmaHomePage = lazy(() => import('@/pages/tma/TmaHomePage'));
const DevFixturesPage = import.meta.env.DEV
  ? lazy(() => import('@/pages/dev/DevFixturesPage'))
  : null;

export default function App() {
  return (
    <BrowserRouter>
      {/* Framer skips transform animations when the OS asks for reduced motion. */}
      <MotionConfig reducedMotion="user">
        <Suspense fallback={<LoadingState />}>
          <Routes>
            <Route element={<SiteLayout />}>
              <Route index element={<LandingPage />} />
              <Route path="check" element={<CheckPage />} />
              <Route path="result/:id" element={<ResultPage />} />
              <Route path="graph/demo" element={<GraphPage demo />} />
              <Route path="graph/:agencyId" element={<GraphPage />} />
              <Route path="data" element={<DataPage />} />
              <Route path="method" element={<MethodPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            <Route path="tma" element={<TmaLayout />}>
              <Route index element={<TmaHomePage />} />
              <Route path="*" element={<TmaHomePage />} />
            </Route>

            {DevFixturesPage && <Route path="dev/fixtures" element={<DevFixturesPage />} />}
          </Routes>
        </Suspense>
      </MotionConfig>
    </BrowserRouter>
  );
}
