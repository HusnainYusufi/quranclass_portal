import type { ReactNode } from 'react';
import { Wordmark } from '@/components/brand/wordmark';
import { Girih } from '@/components/ornament/girih';
import { LanguageSwitch } from '@/components/site/language-switch';

/** Quiet shell for sign-in and onboarding: brand, language, nothing else. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-svh overflow-hidden">
      <Girih className="absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_50%_0%,black,transparent_60%)] text-gold opacity-[0.07]" />
      <header className="relative page-container flex h-18 items-center justify-between">
        <Wordmark />
        <LanguageSwitch />
      </header>
      <main id="main" className="relative page-container pt-lg pb-2xl">
        {children}
      </main>
    </div>
  );
}
