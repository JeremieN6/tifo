'use client';
import { useState } from 'react';

export interface AdminHistoryItem {
  id: number;
  action_type: string;
  actor_email: string | null;
  target_email: string | null;
  metadata: {
    template?: string;
    requestedPlan?: string;
    subject?: string;
    quotaRemaining?: number;
    isAdmin?: boolean;
  } | null;
  created_at: string;
}

type Filter = 'all' | 'email_sent' | 'plan_changed' | 'quota_updated' | 'admin_toggled';

const FILTERS: Array<[Filter, string]> = [
  ['all', 'Tout'],
  ['email_sent', 'E-mails'],
  ['plan_changed', 'Plans'],
  ['quota_updated', 'Quotas'],
  ['admin_toggled', 'Rôles'],
];

const ACTION_LABELS: Record<string, { label: string; className: string }> = {
  email_sent: { label: 'E-mail', className: 'bg-cyan-900/30 text-cyan-300' },
  plan_changed: { label: 'Plan', className: 'bg-emerald-900/30 text-emerald-300' },
  quota_updated: { label: 'Quota', className: 'bg-amber-900/30 text-amber-300' },
  admin_toggled: { label: 'Rôle', className: 'bg-purple-900/30 text-purple-300' },
};

const TEMPLATE_LABELS: Record<string, string> = {
  welcome: 'Bienvenue',
  trial_welcome: 'Début d\'essai',
  trial_reminder_7: 'Rappel essai (7 jours)',
  trial_ended: 'Fin d\'essai',
  generation_incident_resolved: 'Incident de génération résolu',
  activation_nudge: 'Relance d\'activation',
  feedback_request: 'Demande d\'avis',
  custom: 'Message personnalisé',
};

function detail(item: AdminHistoryItem) {
  const meta = item.metadata;
  if (!meta) return '';
  if (item.action_type === 'email_sent') {
    const name = meta.template ? (TEMPLATE_LABELS[meta.template] ?? meta.template) : 'E-mail';
    return meta.subject ? `${name} · « ${meta.subject} »` : name;
  }
  if (item.action_type === 'plan_changed') return `Passage au plan ${meta.requestedPlan ?? '?'}`;
  if (item.action_type === 'quota_updated') return `Quota restant fixé à ${meta.quotaRemaining ?? '?'}`;
  if (item.action_type === 'admin_toggled') return meta.isAdmin ? 'Promu administrateur' : 'Rôle administrateur retiré';
  return '';
}

const PAGE_SIZE = 12;

export default function AdminHistory({ history }: { history: AdminHistoryItem[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const filtered = filter === 'all' ? history : history.filter((item) => item.action_type === filter);
  const shown = filtered.slice(0, visible);

  return (
    <section className="mt-10 rounded-xl border border-green-900/30 bg-green-950/10 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-white">Historique admin</h2>
        <div className="flex flex-wrap gap-1">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              onClick={() => {
                setFilter(key);
                setVisible(PAGE_SIZE);
              }}
              className={`rounded-full px-3 py-1 text-xs ${
                filter === key
                  ? 'bg-green-700/40 text-green-200'
                  : 'border border-green-900/30 text-gray-400 hover:bg-green-900/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-green-900/25">
        <table className="w-full text-left text-xs">
          <thead className="bg-black/20 text-gray-500">
            <tr>
              <th className="px-3 py-2 font-medium">Date</th>
              <th className="px-3 py-2 font-medium">Type</th>
              <th className="px-3 py-2 font-medium">Utilisateur</th>
              <th className="px-3 py-2 font-medium">Détail</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((item) => {
              const meta = ACTION_LABELS[item.action_type] ?? {
                label: item.action_type,
                className: 'bg-slate-700/50 text-slate-300',
              };
              return (
                <tr key={item.id} className="border-t border-green-900/15">
                  <td className="whitespace-nowrap px-3 py-2 text-gray-500">
                    {new Date(item.created_at).toLocaleString('fr-FR', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 ${meta.className}`}>{meta.label}</span>
                  </td>
                  <td className="px-3 py-2 text-gray-300">{item.target_email ?? 'Utilisateur supprimé'}</td>
                  <td className="px-3 py-2 text-gray-400">{detail(item)}</td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-center text-gray-500">
                  Aucune action enregistrée.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > visible && (
        <button
          onClick={() => setVisible((count) => count + PAGE_SIZE)}
          className="mt-3 text-xs text-green-400 hover:underline"
        >
          Voir plus ({filtered.length - visible} restantes)
        </button>
      )}
    </section>
  );
}
