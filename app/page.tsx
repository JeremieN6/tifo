import type { Metadata } from 'next';
import { canonicalUrl } from '@/lib/seo';
import Navbar from '@/components/Navbar';
import HeroSection from '@/components/HeroSection';
import ExemplesSection from '@/components/ExemplesSection';
import HowItWorksSection from '@/components/HowItWorksSection';
import BenefitsSection from '@/components/BenefitsSection';
import FeaturesSection from '@/components/FeaturesSection';
import ConsistencySection from '@/components/ConsistencySection';
import PricingSection from '@/components/PricingSection';
import FAQSection from '@/components/FAQSection';
import CTASection from '@/components/CTASection';
import FooterSection from '@/components/FooterSection';

// Canonical sans paramètres : /?ref=... (ex. trustmrr) est un doublon de l'accueil.
// Le paramètre ref reste dans l'URL, seule la balise canonical est fixée.
export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl('/') },
};

export default function HomePage() {
  return (
    <div className="relative min-h-screen bg-[#020f07] pitch-lines scanlines">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0" />
      <Navbar />
      <main>
        <HeroSection />
        <ExemplesSection />
        <HowItWorksSection />
        <BenefitsSection />
        <ConsistencySection />
        <FeaturesSection />
        <PricingSection />
        <FAQSection />
        <CTASection />
      </main>
      <FooterSection />
    </div>
  );
}
