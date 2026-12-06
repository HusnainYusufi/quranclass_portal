'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface RevealProps {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section';
  id?: string;
}

/**
 * Rises and fades `[data-reveal]` descendants as they scroll into view, once.
 * GSAP is loaded lazily, only on public pages. Elements already on screen when
 * it loads are left alone, so nothing flashes; without JavaScript or with
 * reduced motion everything is simply visible.
 */
export function Reveal({ children, className, as: Tag = 'div', id }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let revert: (() => void) | undefined;

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        const ctx = gsap.context(() => {
          const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]')).filter(
            (el) => el.getBoundingClientRect().top > window.innerHeight * 0.95,
          );
          if (targets.length === 0) return;
          gsap.set(targets, { opacity: 0, y: 24 });
          ScrollTrigger.batch(targets, {
            start: 'top 88%',
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, {
                opacity: 1,
                y: 0,
                duration: 0.7,
                ease: 'power4.out',
                stagger: 0.07,
                overwrite: true,
              }),
          });
        }, root);
        revert = () => ctx.revert();
      },
    );

    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  const setRef = (el: HTMLElement | null) => {
    ref.current = el;
  };

  return Tag === 'section' ? (
    <section ref={setRef} className={className} id={id}>
      {children}
    </section>
  ) : (
    <div ref={setRef} className={className} id={id}>
      {children}
    </div>
  );
}
