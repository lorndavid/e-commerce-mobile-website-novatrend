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
 * Reveals `[data-reveal]` blocks, `[data-reveal-grid]` / `[data-reveal-item]` groups,
 * and `[data-reveal-image]` wrappers reliably without leaving elements hidden when
 * route heights change or scroll jumps occur.
 */
export function useScrollReveal(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const blocks = gsap.utils.toArray<HTMLElement>('[data-reveal]', el);
    const grids = gsap.utils.toArray<HTMLElement>('[data-reveal-grid]', el);
    const images = gsap.utils.toArray<HTMLElement>('[data-reveal-image]', el);

    const allGridItems = grids.flatMap((grid) =>
      gsap.utils.toArray<HTMLElement>('[data-reveal-item]', grid)
    );
    const allTargets = [...blocks, ...allGridItems, ...images];

    const clearHiddenStyles = (targets: HTMLElement[]) => {
      if (targets.length === 0) return;
      gsap.killTweensOf(targets);
      gsap.set(targets, {
        opacity: 1,
        y: 0,
        scale: 1,
        filter: 'none',
        clearProps: 'transform,opacity,filter',
      });
    };

    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      clearHiddenStyles(allTargets);
      return;
    }

    const revealed = new WeakSet<HTMLElement>();
    const viewportCutoff = () => (typeof window !== 'undefined' ? window.innerHeight * 1.05 : 900);

    const animateVisible = (target: HTMLElement, delay = 0) => {
      if (revealed.has(target)) return;
      revealed.add(target);
      gsap.fromTo(
        target,
        { y: 14, opacity: 0.01 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          delay,
          ease: 'power2.out',
          clearProps: 'transform,opacity,filter',
        }
      );
    };

    const revealImmediately = (target: HTMLElement) => {
      if (revealed.has(target)) return;
      revealed.add(target);
      clearHiddenStyles([target]);
    };

    const isAlreadyInOrPastView = (target: HTMLElement) => {
      const rect = target.getBoundingClientRect();
      return rect.height > 0 && rect.top <= viewportCutoff();
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const target = entry.target as HTMLElement;
          if (!entry.isIntersecting && entry.boundingClientRect.top > viewportCutoff()) return;
          observer.unobserve(target);

          if (target.hasAttribute('data-reveal-grid')) {
            const items = gsap.utils.toArray<HTMLElement>('[data-reveal-item]', target);
            items.forEach((item, idx) => animateVisible(item, Math.min(idx * 0.04, 0.2)));
            revealed.add(target);
            return;
          }

          animateVisible(target);
        });
      },
      { rootMargin: '120px 0px', threshold: 0.01 }
    );

    blocks.forEach((block) => {
      if (isAlreadyInOrPastView(block)) {
        revealImmediately(block);
      } else {
        gsap.set(block, { opacity: 0, y: 14 });
        observer.observe(block);
      }
    });

    grids.forEach((grid) => {
      const items = gsap.utils.toArray<HTMLElement>('[data-reveal-item]', grid);
      if (items.length === 0) return;
      if (isAlreadyInOrPastView(grid)) {
        items.forEach(revealImmediately);
      } else {
        gsap.set(items, { opacity: 0, y: 14 });
        observer.observe(grid);
      }
    });

    images.forEach((imgWrapper) => {
      if (isAlreadyInOrPastView(imgWrapper)) {
        revealImmediately(imgWrapper);
      } else {
        gsap.set(imgWrapper, { opacity: 0, scale: 1.02 });
        observer.observe(imgWrapper);
      }
    });

    // Guarantee nothing ever stays hidden if navigation/dynamic sizing jumps past observers
    const safetyTimer = window.setTimeout(() => {
      clearHiddenStyles(allTargets.filter((t) => !revealed.has(t)));
    }, 900);

    return () => {
      window.clearTimeout(safetyTimer);
      observer.disconnect();
      clearHiddenStyles(allTargets);
    };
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
