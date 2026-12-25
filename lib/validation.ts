// Regles de saisie des comptes (inscription, changement et reinitialisation du mot de passe).
// Ne jamais les appliquer a la connexion : les comptes existants doivent continuer de fonctionner.

export const NAME_MAX_LENGTH = 80;
const EMAIL_MAX_LENGTH = 254;
const PASSWORD_MIN_LENGTH = 8;

// local@domaine.ext : le domaine doit contenir un point et finir par au moins 2 caracteres.
const EMAIL_PATTERN = /^[^\s@]+@([^\s@.]+\.)+[^\s@.]{2,}$/;

export function passwordError(password: unknown): string | null {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) {
    return `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  // Le mot de passe n'est jamais rogne : on refuse seulement celui qui n'est fait que d'espaces.
  if (password.trim() === '') {
    return 'Le mot de passe ne peut pas être composé uniquement d’espaces.';
  }
  return null;
}

type SignupValidation =
  | { error: string }
  | { error: null; email: string; password: string; name: string | undefined };

export function validateSignup(body: unknown): SignupValidation {
  const { email, password, name } = (body ?? {}) as Record<string, unknown>;

  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return { error: 'Email et mot de passe requis.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(cleanEmail)) {
    return { error: 'Adresse email invalide (exemple : coach@club.fr).' };
  }

  const invalidPassword = passwordError(password);
  if (invalidPassword) return { error: invalidPassword };

  // Le nom est facultatif : champ laisse vide accepte, nom fait d'espaces refuse.
  let cleanName: string | undefined;
  if (name !== undefined && name !== null && name !== '') {
    if (typeof name !== 'string') return { error: 'Nom invalide.' };
    cleanName = name.trim();
    // \u200B-\u200D et \u2060 : caracteres invisibles, que trim() ne retire pas.
    if (cleanName.replace(/[\s\u200B-\u200D\u2060]/g, '') === '') {
      return { error: 'Le nom ne peut pas être vide : saisissez un nom ou laissez le champ vide.' };
    }
    if (cleanName.length > NAME_MAX_LENGTH) {
      return { error: `Le nom ne doit pas dépasser ${NAME_MAX_LENGTH} caractères.` };
    }
  }

  return { error: null, email: cleanEmail, password, name: cleanName };
}
