import type { Metadata } from 'next';

// La page est un composant client : les métadonnées doivent être portées par un layout serveur.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function CheckoutSuccessLayout({ children }: { children: React.ReactNode }) {
  return children;
}
