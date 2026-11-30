import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Staggers above-the-fold hero typography, actions, and imagery on mount.
 */
export function useHeroEntrance(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const bg = gsap.utils.toArray<HTMLElement>('[data-hero-bg]', el);
      const items = gsap.utils.toArray<HTMLElement>('[data-hero-stagger]', el);
      const media = gsap.utils.toArray<HTMLElement>('[data-hero-media]', el);
      const wordmark = gsap.utils.toArray<HTMLElement>('[data-hero-wordmark]', el);

      const tl = gsap.timeline({
        defaults: { ease: 'power3.out', clearProps: 'transform,opacity,clipPath,filter' },
      });

      if (bg.length > 0) {
        tl.fromTo(
          bg,
          { scale: 1.1, opacity: 0.72, filter: 'blur(6px)' },
          { scale: 1, opacity: 1, filter: 'blur(0px)', duration: 1.15 },
          0
        );
      }

      if (items.length > 0) {
        tl.fromTo(
          items,
          { y: 22, opacity: 0, filter: 'blur(4px)' },
          { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.72, stagger: 0.09 },
          bg.length > 0 ? 0.12 : 0
        );
      }

      if (media.length > 0) {
        tl.fromTo(
          media,
          { scale: 1.03, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.85 },
          items.length > 0 ? '-=0.45' : 0
        );
      }

      if (wordmark.length > 0) {
        tl.fromTo(
          wordmark,
          { y: 44, opacity: 0, filter: 'blur(6px)' },
          { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.9 },
          0.22
        );
      }
    }, el);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Reveals `[data-reveal]` blocks and `[data-reveal-grid]` / `[data-reveal-item]`
 * groups as they enter the viewport using ScrollTrigger, plus `[data-reveal-image]`
 * clip/scale transitions. Falls back cleanly in headless/test environments.
 */
export function useScrollReveal(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const blocks = gsap.utils.toArray<HTMLElement>('[data-reveal]', el);
      blocks.forEach((block) => {
        gsap.fromTo(
          block,
          { y: 24, opacity: 0, filter: 'blur(6px)' },
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform,opacity,filter',
            scrollTrigger: {
              trigger: block,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });

      const grids = gsap.utils.toArray<HTMLElement>('[data-reveal-grid]', el);
      grids.forEach((grid) => {
        const items = gsap.utils.toArray<HTMLElement>('[data-reveal-item]', grid);
        if (items.length === 0) return;
        gsap.fromTo(
          items,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            stagger: 0.06,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: grid,
              start: 'top 86%',
              once: true,
            },
          }
        );
      });

      const images = gsap.utils.toArray<HTMLElement>('[data-reveal-image]', el);
      images.forEach((imgWrapper) => {
        gsap.fromTo(
          imgWrapper,
          { scale: 1.03, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.75,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: imgWrapper,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });
    }, el);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Applies restrained vertical scrub parallax on desktop (`>= 1024px`) only.
 * Disabled on mobile/tablet viewports and when `prefers-reduced-motion: reduce`.
 */
export function useRestrainedParallax(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const mm = gsap.matchMedia();

    mm.add('(min-width: 1024px)', () => {
      const targets = gsap.utils.toArray<HTMLElement>('[data-parallax]', el);
      targets.forEach((target) => {
        const shift = Number(target.dataset.parallax ?? '22');
        gsap.fromTo(
          target,
          { y: -shift * 0.45 },
          {
            y: shift * 0.45,
            ease: 'none',
            scrollTrigger: {
              trigger: target.closest('section') ?? target,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          }
        );
      });
    });

    return () => mm.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Backward-compatible reveal helper for secondary pages with `[data-reveal]` sections.
 */
export function useGsapReveal(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useScrollReveal(ref, deps);
}
