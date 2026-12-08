import type { ReactNode } from 'react';
import { Girih } from '@/components/ornament/girih';

interface PageIntroProps {
  id: string;
  eyebrow: string;
  title: string;
  intro: string;
  children?: ReactNode;
}

/** The opening of a public content page: a quiet framed panel, type first. */
export function PageIntro({ id, eyebrow, title, intro, children }: PageIntroProps) {
  return (
    <section aria-labelledby={id} className="page-container pt-md pb-xl">
      <div className="frame relative overflow-hidden rounded-xl bg-paper-raised p-lg sm:p-xl">
        <Girih className="absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_85%_40%,black,transparent_65%)] text-gold opacity-[0.1] rtl:[mask-image:radial-gradient(ellipse_at_15%_40%,black,transparent_65%)]" />
        <div className="relative max-w-[56ch] space-y-md py-lg sm:py-xl">
          <p className="label-caps text-gold-ink">{eyebrow}</p>
          <h1 id={id} className="headline text-h1 text-balance">
            {title}
          </h1>
          <p className="text-body-lg text-ink-2">{intro}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
