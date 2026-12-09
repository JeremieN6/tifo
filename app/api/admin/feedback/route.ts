import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listFeedbackForAdmin } from '@/lib/feedback';

// Reponses du questionnaire "avis" et etat des invitations (jamais les jetons : seul leur hash existe).
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) {
    return NextResponse.json({ error: 'Accès refusé.' }, { status: 403 });
  }

  try {
    return NextResponse.json(await listFeedbackForAdmin());
  } catch (err) {
    console.error('[admin/feedback]', err);
    return NextResponse.json({ invites: [], responses: [] });
  }
}
