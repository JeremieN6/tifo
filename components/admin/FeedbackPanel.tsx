'use client';

export interface FeedbackInvite {
  id: number;
  email: string;
  created_at: string;
  expires_at: string;
  used_at: string | null;
}

export interface FeedbackResponse {
  id: number;
  email: string;
  name: string | null;
  plan: string | null;
  created_at: string;
  answers: Record<string, string | null>;
}

const CHANNEL_LABELS: Record<string, string> = {
  chatgpt: 'ChatGPT',
  google: 'Google',
  instagram: 'Instagram',
  proche: 'Un proche',
  autre: 'Autre',
};

// Ordre d'affichage des réponses dans une fiche.
const ANSWER_LABELS: Array<[string, string]> = [
  ['searchQuery', 'Ce qu\'il a demandé / cherché'],
  ['previousTool', 'Avant Tifo'],
  ['usage', 'Usage et rythme'],
  ['mainBenefit', 'Apport principal'],
  ['upgradeReason', 'Passage au payant'],
  ['blockers', 'Freins, manques'],
];

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function channelOf(answers: Record<string, string | null>) {
  const key = answers.channel;
  if (!key) return null;
  const base = CHANNEL_LABELS[key] ?? key;
  return key === 'autre' && answers.channelOther ? `Autre : ${answers.channelOther}` : base;
}

function Counter({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg border border-green-900/30 bg-black/20 px-4 py-2 text-center">
      <p className="text-xl font-semibold text-white">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}

export default function FeedbackPanel({
  invites,
  responses,
}: {
  invites: FeedbackInvite[];
  responses: FeedbackResponse[];
}) {
  const now = Date.now();
  const pending = invites.filter((invite) => !invite.used_at && new Date(invite.expires_at).getTime() > now);
  const expired = invites.filter((invite) => !invite.used_at && new Date(invite.expires_at).getTime() <= now);

  return (
    <section className="mt-10 rounded-xl border border-green-900/30 bg-green-950/10 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-white">Avis des utilisateurs</h2>
          <p className="mt-1 text-xs text-gray-500">Un lien par compte, valable 30 jours, à usage unique.</p>
        </div>
        <div className="flex gap-2">
          <Counter value={invites.length} label="envoyés" />
          <Counter value={responses.length} label="répondus" />
          <Counter value={pending.length} label="en attente" />
        </div>
      </div>

      <div className="mt-5 space-y-2">
        {responses.map((item, index) => {
          const channel = channelOf(item.answers);
          const filled = ANSWER_LABELS.filter(([key]) => item.answers[key]);
          return (
            <details
              key={item.id}
              open={index === 0}
              className="group rounded-lg border border-green-900/25 bg-black/20"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                <span className="text-green-700 transition-transform group-open:rotate-90">▸</span>
                <span className="font-medium text-white">{item.name ?? item.email}</span>
                {item.plan && (
                  <span className="rounded-full bg-slate-700/60 px-2 py-0.5 text-xs text-slate-300">{item.plan}</span>
                )}
                {channel && (
                  <span className="rounded-full bg-green-900/40 px-2 py-0.5 text-xs text-green-300">{channel}</span>
                )}
                <span className="ml-auto text-xs text-gray-500">{formatDateTime(item.created_at)}</span>
              </summary>
              <div className="border-t border-green-900/20 px-4 py-4">
                {filled.length === 0 ? (
                  <p className="text-xs text-gray-500">Seul le canal d&apos;arrivée a été renseigné.</p>
                ) : (
                  <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    {filled.map(([key, label]) => (
                      <div key={key} className={item.answers[key]!.length > 140 ? 'sm:col-span-2' : ''}>
                        <dt className="text-xs font-medium uppercase tracking-wide text-green-600">{label}</dt>
                        <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-gray-200">
                          {item.answers[key]}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </details>
          );
        })}
        {responses.length === 0 && <p className="text-sm text-gray-500">Aucune réponse pour le moment.</p>}
      </div>

      {(pending.length > 0 || expired.length > 0) && (
        <div className="mt-6">
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">Liens sans réponse</h3>
          <div className="overflow-hidden rounded-lg border border-green-900/25">
            <table className="w-full text-left text-xs">
              <tbody>
                {[...pending, ...expired].map((invite) => {
                  const isExpired = new Date(invite.expires_at).getTime() <= now;
                  return (
                    <tr key={invite.id} className="border-b border-green-900/15 last:border-0">
                      <td className="px-3 py-2 text-gray-300">{invite.email}</td>
                      <td className="px-3 py-2 text-gray-500">envoyé le {formatDate(invite.created_at)}</td>
                      <td className="px-3 py-2 text-gray-500">
                        {isExpired ? 'expiré le' : 'valable jusqu\'au'} {formatDate(invite.expires_at)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span
                          className={`rounded-full px-2 py-0.5 ${
                            isExpired ? 'bg-red-900/30 text-red-300' : 'bg-amber-900/30 text-amber-300'
                          }`}
                        >
                          {isExpired ? 'Expiré' : 'En attente'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
