import { Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnnouncementBar } from '../../components/layout/AnnouncementBar';
import { Header } from '../../components/layout/Header';
import { Footer } from '../../components/layout/Footer';
import { MobileBottomNav } from '../../components/layout/MobileBottomNav';
import { ToastContainer } from '../../components/feedback/ToastContainer';
import { CatalogLiveSync } from '../../components/common/CatalogLiveSync';
import { PageRouteSkeleton } from '../../components/feedback/LoadingSkeleton';

export function MainLayout() {
  const location = useLocation();
  const prevPathnameRef = useRef<string>(location.pathname);

  useLayoutEffect(() => {
    const pathnameChanged = prevPathnameRef.current !== location.pathname;
    prevPathnameRef.current = location.pathname;

    const navState = location.state as { scrollToTop?: boolean } | null;

    if (location.hash) {
      const targetId = location.hash.replace(/^#/, '');
      const targetEl = document.getElementById(targetId);
      if (targetEl && typeof targetEl.scrollIntoView === 'function') {
        targetEl.scrollIntoView({ behavior: 'auto', block: 'start' });
        return;
      }
    }

    if (pathnameChanged || navState?.scrollToTop) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [location.pathname, location.search, location.hash, location.state]);

  useEffect(() => {
    const refreshId = window.requestAnimationFrame(() => {
      try {
        ScrollTrigger.refresh();
      } catch {
        // Ignore GSAP refresh errors in headless/test DOMs
      }
    });
    return () => window.cancelAnimationFrame(refreshId);
  }, [location.pathname, location.search]);

  return (
    <div className="flex min-h-screen flex-col bg-[#FCFDFB] text-[#171B18]">
      <CatalogLiveSync />
      <AnnouncementBar />
      <Header />
      <main id="main-content" className="flex-1">
        <Suspense fallback={<PageRouteSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <MobileBottomNav />
      <ToastContainer />
    </div>
  );
}
