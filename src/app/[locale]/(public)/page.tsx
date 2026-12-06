import { Hero } from '@/components/marketing/hero';
import { Faq } from '@/components/marketing/sections/faq';
import { FeaturedUstads } from '@/components/marketing/sections/featured-ustads';
import { FinalCta } from '@/components/marketing/sections/final-cta';
import { ForParents } from '@/components/marketing/sections/for-parents';
import { HowItWorks } from '@/components/marketing/sections/how-it-works';
import { Pricing } from '@/components/marketing/sections/pricing';
import { Programs } from '@/components/marketing/sections/programs';
import { Testimonials } from '@/components/marketing/sections/testimonials';
import { UstadBand } from '@/components/marketing/sections/ustad-band';
import { Reveal } from '@/components/motion/reveal';

/** Home (PRD §4). Static shell; only the Ustad cards stream from the API. */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Reveal>
        <Programs />
        <FeaturedUstads />
        <HowItWorks />
        <Pricing />
        <ForParents />
        <Testimonials />
        <Faq />
        <UstadBand />
        <FinalCta />
      </Reveal>
    </>
  );
}
