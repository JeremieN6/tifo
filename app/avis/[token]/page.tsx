import type { Metadata } from 'next';
import FeedbackForm from '@/components/FeedbackForm';
import { getFeedbackInviteState } from '@/lib/feedback';

// Page personnelle (lien unique) : jamais indexee, et l'adresse n'est pas transmise aux sites
// qu'on pourrait ouvrir depuis la page.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Quelques questions sur Tifo',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-3 text-center">
      <h1 className="font-display text-3xl uppercase text-white">{title}</h1>
      <p className="font-body text-sm text-slate-300">{text}</p>
    </div>
  );
}

export default async function FeedbackPage({ params }: { params: { token: string } }) {
  let invite: Awaited<ReturnType<typeof getFeedbackInviteState>>;
  try {
    invite = await getFeedbackInviteState(params.token);
  } catch (err) {
    console.error('[avis/page]', err);
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center bg-[#020f07] px-6 py-16">
        <Message title="Service indisponible" text="Réessayez dans quelques minutes." />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#020f07] px-6 py-16">
      <div className="mx-auto max-w-xl">
        {invite.state === 'open' ? (
          <FeedbackForm token={params.token} firstName={invite.firstName} isPaid={invite.isPaid} />
        ) : invite.state === 'used' ? (
          <Message title="Merci !" text="Vos réponses ont déjà été envoyées. Ce lien ne peut servir qu'une fois." />
        ) : invite.state === 'expired' ? (
          <Message title="Lien expiré" text="Ce lien n'est plus valable. Merci quand même de votre intérêt pour Tifo." />
        ) : (
          <Message title="Lien introuvable" text="Ce lien n'existe pas ou a été mal copié. Utilisez le lien reçu par e-mail." />
        )}
      </div>
    </main>
  );
}
