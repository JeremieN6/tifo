import { NextRequest, NextResponse } from 'next/server';
import { getPublicOrigin } from '@/lib/app-url';
import { createUser } from '@/lib/users';
import { validateSignup } from '@/lib/validation';
import pool from '@/lib/db';
import { captureServerEvent } from '@/lib/posthog-server';
import { buildSignupWelcomeEmail, sendEmail } from '@/lib/email';
import { attributionSource, saveAttribution, type Attribution } from '@/lib/acquisition';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const input = validateSignup(body);
    if (input.error !== null) {
      return NextResponse.json({ error: input.error }, { status: 400 });
    }
    const { email, password, name } = input;
    const rawAttribution = body.attribution;

    // Vérifier si l'email existe déjà
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      captureServerEvent({
        distinctId: 'anonymous',
        event: 'signup_failed',
        properties: { reason: 'email_already_exists' },
      });
      return NextResponse.json({ error: 'Cet email est déjà utilisé.' }, { status: 409 });
    }

    const user = await createUser(email, password, name);

    try {
      const appUrl = getPublicOrigin(req);
      await sendEmail({
        to: user.email,
        subject: 'Bienvenue sur Tifo',
        html: buildSignupWelcomeEmail(user.name ?? user.email, appUrl),
        text: 'Bienvenue sur Tifo. Votre compte est créé et prêt à l\'emploi.',
      });
    } catch (emailError) {
      console.error('[signup/welcome-email]', emailError);
    }

    // Origine du visiteur (first-touch) : ne doit jamais empecher l'inscription.
    let attribution: Attribution | null = null;
    try {
      attribution = await saveAttribution(user.id, rawAttribution);
    } catch (attributionError) {
      console.error('[signup/attribution]', attributionError);
    }

    captureServerEvent({
      distinctId: user.id,
      event: 'signup_succeeded',
      properties: {
        has_name: Boolean(name),
        acquisition_source: attribution ? attributionSource(attribution) : 'unknown',
        utm_source: attribution?.utmSource,
        referrer_domain: attribution?.referrerDomain,
        landing_path: attribution?.landingPath,
        device_type: attribution?.deviceType,
        $set: { acquisition_source: attribution ? attributionSource(attribution) : 'unknown' },
      },
    });
    return NextResponse.json({ success: true, userId: user.id }, { status: 201 });
  } catch (err) {
    captureServerEvent({
      distinctId: 'anonymous',
      event: 'signup_failed',
      properties: { reason: 'server_error' },
    });
    console.error('[signup]', err);
    return NextResponse.json({ error: 'Erreur serveur.' }, { status: 500 });
  }
}
