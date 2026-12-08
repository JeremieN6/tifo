// Recupere l'ecusson d'un club (fichier televerse ou URL issue de la recherche de club)
// et le normalise en PNG pour le fournir au modele d'image.
import sharp from 'sharp';

const MAX_LOGO_BYTES = 5 * 1024 * 1024;

// Le serveur ne telecharge QUE depuis ces hotes : une URL envoyee par le navigateur ne doit
// jamais permettre d'atteindre une adresse arbitraire ou interne.
const ALLOWED_LOGO_HOSTS = new Set([
  'media.api-sports.io',
  'images.fotmob.com',
  'upload.wikimedia.org',
  'commons.wikimedia.org',
  'www.thesportsdb.com',
  'r2.thesportsdb.com',
]);

function isAllowedUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && ALLOWED_LOGO_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

async function downloadLogo(url: string): Promise<Buffer | null> {
  if (!isAllowedUrl(url)) return null;

  const request = () => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  // Une seconde tentative : l'hebergeur des logos a parfois depasse le delai lors des tests,
  // et un logo ignore ne se voit pas avant d'avoir l'affiche.
  const response = await request().catch(request);
  // Une redirection peut sortir de la liste autorisee : on verifie aussi l'adresse finale.
  if (!response.ok || !isAllowedUrl(response.url)) return null;
  if (Number(response.headers.get('content-length') ?? 0) > MAX_LOGO_BYTES) return null;

  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer.length <= MAX_LOGO_BYTES ? buffer : null;
}

// Retourne null si aucun logo exploitable : un logo illisible ne doit pas faire echouer la generation.
export async function loadTeamLogo(
  value: FormDataEntryValue | null,
  fileName: string,
): Promise<File | null> {
  try {
    let source: Buffer | null = null;
    if (value instanceof File) {
      if (value.size > 0 && value.size <= MAX_LOGO_BYTES) {
        source = Buffer.from(await value.arrayBuffer());
      }
    } else if (value) {
      source = await downloadLogo(value);
    }
    if (!source) return null;

    const png = await sharp(source)
      .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer();
    return new File([new Uint8Array(png)], fileName, { type: 'image/png' });
  } catch (error) {
    console.warn('[team-logos] logo ignore:', error instanceof Error ? error.message : error);
    return null;
  }
}
