import { NextRequest, NextResponse } from 'next/server';
import { parseFeedbackAnswers, submitFeedback } from '@/lib/feedback';
import { captureServerEvent } from '@/lib/posthog-server';

// Enregistre les reponses du questionnaire "avis". Pas de connexion : le jeton du lien personnel
// fait foi. Il est consomme ici (et non a l'ouverture de la page) et ne sert qu'une fois.
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { token?: unknown; answers?: unknown } | null;
  const token = typeof body?.token === 'string' ? body.token : '';
  const answers = parseFeedbackAnswers(body?.answers);

  if (!answers) {
    return NextResponse.json({ error: 'Répondez à au moins une question.' }, { status: 400 });
  }

  try {
    const userId = await submitFeedback(token, answers);
    if (!userId) {
      return NextResponse.json(
        { error: 'Ce lien n\'est plus valable (déjà utilisé ou expiré).' },
        { status: 410 }
      );
    }

    // Les textes libres restent en base : PostHog ne recoit que des indicateurs.
    captureServerEvent({
      distinctId: userId,
      event: 'feedback_submitted',
      properties: {
        channel: answers.channel,
        answered_questions: [
          answers.channel,
          answers.searchQuery,
          answers.previousTool,
          answers.usage,
          answers.mainBenefit,
          answers.upgradeReason,
          answers.blockers,
        ].filter(Boolean).length,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[avis/post]', err);
    return NextResponse.json({ error: 'Erreur serveur. Réessayez dans un instant.' }, { status: 500 });
  }
}
