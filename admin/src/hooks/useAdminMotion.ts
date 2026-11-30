import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Subtle vertical entrance for route content containers.
 * Restrained and fast for operational dashboard efficiency.
 */
export function usePageEntrance(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }, el);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Subtle stagger for dashboard KPI cards and top-level analytics panels.
 */
export function useDashboardEntrance(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const kpis = gsap.utils.toArray<HTMLElement>('[data-kpi-card]', el);
      const sections = gsap.utils.toArray<HTMLElement>('[data-dash-section]', el);

      if (kpis.length > 0) {
        gsap.fromTo(
          kpis,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.32,
            stagger: 0.04,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          }
        );
      }

      if (sections.length > 0) {
        gsap.fromTo(
          sections,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.35,
            stagger: 0.06,
            delay: kpis.length > 0 ? 0.08 : 0,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          }
        );
      }
    }, el);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Subtle entrance for modal panels and slide-over drawers.
 */
export function useOverlayMotion(
  ref: RefObject<HTMLElement | null>,
  isOpen: boolean,
  variant: 'modal' | 'drawer' = 'modal'
) {
  useEffect(() => {
    const el = ref.current;
    if (!isOpen || !el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      if (variant === 'drawer') {
        gsap.fromTo(
          el,
          { x: 24, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.24, ease: 'power2.out', clearProps: 'transform,opacity' }
        );
      } else {
        gsap.fromTo(
          el,
          { scale: 0.985, y: 8, opacity: 0 },
          {
            scale: 1,
            y: 0,
            opacity: 1,
            duration: 0.22,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          }
        );
      }
    }, el);

    return () => ctx.revert();
  }, [isOpen, variant, ref]);
}
