'use client';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import FeedbackPanel, { type FeedbackInvite, type FeedbackResponse } from '@/components/admin/FeedbackPanel';
import AdminHistory, { type AdminHistoryItem } from '@/components/admin/AdminHistory';

interface User {
  id: number;
  email: string;
  name: string | null;
  created_at: string;
  is_admin: boolean;
  plan: string;
  quota_remaining: number;
  quota_total: number;
  trial_ends_at: string | null;
}

interface Stats {
  totalUsers: number;
  totalRevenueCents: number;
  totalPayments: number;
  totalPosters: number;
  planBreakdown: { plan: string; count: number }[];
}

type ToastKind = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

const USERS_PER_PAGE = 10;

export default function AdminPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [history, setHistory] = useState<AdminHistoryItem[]>([]);
  const [feedback, setFeedback] = useState<{ invites: FeedbackInvite[]; responses: FeedbackResponse[] }>({
    invites: [],
    responses: [],
  });
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editQuota, setEditQuota] = useState('');
  const [planLoadingUserId, setPlanLoadingUserId] = useState<number | null>(null);
  const [emailLoadingUserId, setEmailLoadingUserId] = useState<number | null>(null);
  const [adminLoadingUserId, setAdminLoadingUserId] = useState<number | null>(null);
  const [selectedPlanByUser, setSelectedPlanByUser] = useState<Record<number, string>>({});
  const [selectedTemplateByUser, setSelectedTemplateByUser] = useState<Record<number, string>>({});
  const [customSubjectByUser, setCustomSubjectByUser] = useState<Record<number, string>>({});
  const [customMessageByUser, setCustomMessageByUser] = useState<Record<number, string>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  function pushToast(message: string, kind: ToastKind = 'info') {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 4500);
  }

  useEffect(() => {
    if (status === 'loading') return;
    if (!session?.user?.isAdmin) {
      router.push('/dashboard');
      return;
    }
    async function load() {
      const [uRes, sRes, hRes, fRes] = await Promise.all([
        fetch('/api/admin/users'),
        fetch('/api/admin/stats'),
        fetch('/api/admin/history'),
        fetch('/api/admin/feedback'),
      ]);
      if (uRes.ok) {
        setUsers(await uRes.json());
      } else {
        const data = await uRes.json().catch(() => ({ error: 'Erreur de chargement utilisateurs.' }));
        pushToast(data.error ?? 'Erreur de chargement utilisateurs.', 'error');
      }
      if (sRes.ok) setStats(await sRes.json());
      if (hRes.ok) setHistory(await hRes.json());
      if (fRes.ok) setFeedback(await fRes.json());
      setLoading(false);
    }
    load();
  }, [session, status, router]);

  const filteredUsers = users.filter((user) => {
    const haystack = `${user.email} ${user.name ?? ''}`.toLowerCase();
    return haystack.includes(search.toLowerCase());
  });
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / USERS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pagedUsers = filteredUsers.slice((currentPage - 1) * USERS_PER_PAGE, currentPage * USERS_PER_PAGE);

  async function saveQuota(userId: number) {
    await fetch('/api/admin/quota', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, quotaRemaining: Number(editQuota) }),
    });
    setUsers((prev) =>
      prev.map((u) => u.id === userId ? { ...u, quota_remaining: Number(editQuota) } : u)
    );
    setEditingId(null);
  }

  async function updatePlan(userId: number) {
    const selectedPlan = selectedPlanByUser[userId] ?? 'starter';
    const currentUser = users.find((user) => user.id === userId);

    const isSensitiveDowngrade = currentUser
      && currentUser.plan !== 'starter'
      && selectedPlan === 'starter';

    if (isSensitiveDowngrade && !window.confirm('Confirmer le passage de cet utilisateur vers Starter ?')) {
      return;
    }

    setPlanLoadingUserId(userId);

    const res = await fetch('/api/admin/users', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, plan: selectedPlan }),
    });

    setPlanLoadingUserId(null);

    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Erreur inconnue.' }));
      pushToast(data.error ?? 'Impossible de mettre à jour le plan.', 'error');
      return;
    }

    const updatedUsers = await fetch('/api/admin/users');
    if (updatedUsers.ok) {
      setUsers(await updatedUsers.json());
    }
    const updatedHistory = await fetch('/api/admin/history');
    if (updatedHistory.ok) {
      setHistory(await updatedHistory.json());
    }
    pushToast('Plan mis à jour.', 'success');
  }

  async function sendTemplate(userId: number) {
    const template = selectedTemplateByUser[userId] ?? 'welcome';

    if (template === 'trial_ended') {
      pushToast('Envoi du template trial_ended en cours.', 'warning');
    }

    const subject = customSubjectByUser[userId] ?? '';
    const message = customMessageByUser[userId] ?? '';

    if (template === 'custom' && (!subject.trim() || !message.trim())) {
      pushToast('Sujet et message sont requis pour un email custom.', 'error');
      return;
    }

    setEmailLoadingUserId(userId);

    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, template, subject, message }),
    });

    setEmailLoadingUserId(null);

    const data = await res.json().catch(() => ({} as { error?: string; warning?: string }));

    if (!res.ok) {
      pushToast(data.error ?? 'Impossible d\'envoyer l\'email.', 'error');
      return;
    }

    if (data.warning) {
      pushToast(data.warning, 'warning');
    }
    pushToast('Email envoyé.', 'success');

    if (template === 'feedback_request') {
      const updatedFeedback = await fetch('/api/admin/feedback');
      if (updatedFeedback.ok) setFeedback(await updatedFeedback.json());
    }

    const updatedHistory = await fetch('/api/admin/history');
    if (updatedHistory.ok) {
      setHistory(await updatedHistory.json());
    }
  }

  async function toggleAdmin(userId: number, nextValue: boolean) {
    if (!nextValue && !window.confirm('Confirmer le retrait du rôle admin pour cet utilisateur ?')) {
      return;
    }

    setAdminLoadingUserId(userId);

    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, isAdmin: nextValue }),
    });

    setAdminLoadingUserId(null);

    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Erreur inconnue.' }));
      pushToast(data.error ?? 'Impossible de mettre à jour le rôle admin.', 'error');
      return;
    }

    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, is_admin: nextValue } : u)));
    const updatedHistory = await fetch('/api/admin/history');
    if (updatedHistory.ok) {
      setHistory(await updatedHistory.json());
    }
    pushToast(nextValue ? 'Utilisateur promu admin.' : 'Utilisateur retiré des admins.', 'success');
  }

  if (status === 'loading' || loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#020f07] text-white">Chargement…</div>;
  }

  if (!session?.user?.isAdmin) return null;

  return (
    <div className="min-h-screen bg-[#020f07]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-6 pb-16 pt-28 md:px-12">
        <h1 className="font-display text-4xl uppercase text-white mb-8">Administration</h1>
        {/* Stats */}
        {stats && (
          <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Utilisateurs', value: stats.totalUsers },
              { label: 'Affiches générées', value: stats.totalPosters },
              { label: 'Revenus', value: `${(stats.totalRevenueCents / 100).toFixed(2)}€` },
              { label: 'Paiements', value: stats.totalPayments },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-green-900/30 bg-green-950/10 p-5">
                <p className="text-xs text-gray-500">{s.label}</p>
                <p className="font-display text-3xl text-white mt-1">{s.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Plan breakdown */}
        {stats && stats.planBreakdown.length > 0 && (
          <div className="mb-10 rounded-xl border border-green-900/30 bg-green-950/10 p-6">
            <h2 className="font-semibold text-white mb-4">Répartition des plans</h2>
            <div className="flex gap-6 flex-wrap">
              {stats.planBreakdown.map((p) => (
                <div key={p.plan} className="text-center">
                  <p className="text-2xl font-display text-green-400">{p.count}</p>
                  <p className="text-xs text-gray-500 capitalize">{p.plan}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mb-6">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Rechercher un utilisateur par email"
            className="w-full rounded-xl border border-green-900/30 bg-green-950/10 px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none"
          />
        </div>

        {/* Users table */}
        <div className="rounded-xl border border-green-900/30 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-green-950/20">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Email</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Plan</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Rôle</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Fin essai</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Quota restant</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Inscrit le</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-green-900/20">
              {pagedUsers.map((user) => (
                <tr key={user.id} className="hover:bg-green-950/10">
                  <td className="px-4 py-3 text-white">
                    <div>{user.email}</div>
                    {user.name && <div className="text-xs text-gray-500">{user.name}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      user.plan === 'club' ? 'bg-purple-900/40 text-purple-300' :
                      user.plan === 'pro' ? 'bg-green-900/40 text-green-300' :
                      'bg-gray-800 text-gray-400'
                    }`}>
                      {user.plan}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className={`rounded-full px-2 py-0.5 font-medium ${
                      user.is_admin ? 'bg-green-900/40 text-green-300' : 'bg-gray-800 text-gray-400'
                    }`}>
                      {user.is_admin ? 'admin' : 'user'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">
                    {user.trial_ends_at
                      ? new Date(user.trial_ends_at).toLocaleDateString('fr-FR')
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-300">
                    {editingId === user.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={editQuota}
                          onChange={(e) => setEditQuota(e.target.value)}
                          className="w-20 rounded border border-green-900/40 bg-[#020f07] px-2 py-1 text-white text-xs"
                        />
                        <button onClick={() => saveQuota(user.id)} className="text-xs text-green-400 hover:text-green-300">✓</button>
                        <button onClick={() => setEditingId(null)} className="text-xs text-gray-500 hover:text-white">✕</button>
                      </div>
                    ) : (
                      <span>{user.quota_total === 999999 ? '∞' : `${user.quota_remaining} / ${user.quota_total}`}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {new Date(user.created_at).toLocaleDateString('fr-FR')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => { setEditingId(user.id); setEditQuota(String(user.quota_remaining)); }}
                        className="text-xs text-gray-500 hover:text-white transition-colors"
                      >
                        Modifier quota
                      </button>

                      <select
                        value={selectedPlanByUser[user.id] ?? user.plan}
                        onChange={(e) => setSelectedPlanByUser((prev) => ({ ...prev, [user.id]: e.target.value }))}
                        className="rounded border border-green-900/40 bg-[#020f07] px-2 py-1 text-xs text-white"
                      >
                        <option value="starter">starter</option>
                        <option value="pro">pro</option>
                        <option value="club">club</option>
                        <option value="club_trial_90">club_trial_90j</option>
                      </select>
                      <button
                        onClick={() => updatePlan(user.id)}
                        disabled={planLoadingUserId === user.id}
                        className="rounded border border-green-900/40 px-2 py-1 text-xs text-green-300 hover:bg-green-900/20 disabled:opacity-60"
                      >
                        {planLoadingUserId === user.id ? '...' : 'Appliquer plan'}
                      </button>

                      <select
                        value={selectedTemplateByUser[user.id] ?? 'welcome'}
                        onChange={(e) => setSelectedTemplateByUser((prev) => ({ ...prev, [user.id]: e.target.value }))}
                        className="rounded border border-green-900/40 bg-[#020f07] px-2 py-1 text-xs text-white"
                      >
                        <option value="welcome">welcome</option>
                        <option value="trial_welcome">trial_welcome</option>
                        <option value="trial_reminder_7">trial_reminder_7</option>
                        <option value="trial_ended">trial_ended</option>
                        <option value="generation_incident_resolved">generation_incident_resolved</option>
                        <option value="activation_nudge">activation_nudge</option>
                        <option value="feedback_request">feedback_request (lien avis)</option>
                        <option value="custom">custom</option>
                      </select>
                      {selectedTemplateByUser[user.id] === 'custom' && (
                        <>
                          <input
                            type="text"
                            value={customSubjectByUser[user.id] ?? ''}
                            onChange={(e) => setCustomSubjectByUser((prev) => ({ ...prev, [user.id]: e.target.value }))}
                            placeholder="Sujet"
                            className="rounded border border-green-900/40 bg-[#020f07] px-2 py-1 text-xs text-white placeholder:text-gray-500"
                          />
                          <textarea
                            value={customMessageByUser[user.id] ?? ''}
                            onChange={(e) => setCustomMessageByUser((prev) => ({ ...prev, [user.id]: e.target.value }))}
                            placeholder="Message"
                            className="min-h-20 rounded border border-green-900/40 bg-[#020f07] px-2 py-1 text-xs text-white placeholder:text-gray-500"
                          />
                        </>
                      )}
                      <button
                        onClick={() => sendTemplate(user.id)}
                        disabled={emailLoadingUserId === user.id}
                        className="rounded border border-green-900/40 px-2 py-1 text-xs text-green-300 hover:bg-green-900/20 disabled:opacity-60"
                      >
                        {emailLoadingUserId === user.id ? '...' : 'Envoyer email'}
                      </button>

                      <button
                        onClick={() => toggleAdmin(user.id, !user.is_admin)}
                        disabled={adminLoadingUserId === user.id || String(user.id) === session.user.id}
                        className="rounded border border-green-900/40 px-2 py-1 text-xs text-green-300 hover:bg-green-900/20 disabled:opacity-60"
                        title={String(user.id) === session.user.id ? 'Vous ne pouvez pas modifier votre propre rôle ici.' : ''}
                      >
                        {adminLoadingUserId === user.id
                          ? '...'
                          : user.is_admin
                            ? 'Retirer admin'
                            : 'Promouvoir admin'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-500">
                    Aucun utilisateur trouvé ou chargement impossible.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filteredUsers.length > USERS_PER_PAGE && (
          <div className="mt-3 flex items-center justify-between text-xs text-gray-400">
            <span>
              {(currentPage - 1) * USERS_PER_PAGE + 1}–{Math.min(currentPage * USERS_PER_PAGE, filteredUsers.length)} sur{' '}
              {filteredUsers.length} inscrits
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage <= 1}
                className="rounded border border-green-900/40 px-3 py-1 text-green-300 hover:bg-green-900/20 disabled:opacity-40"
              >
                Précédent
              </button>
              <span>
                Page {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="rounded border border-green-900/40 px-3 py-1 text-green-300 hover:bg-green-900/20 disabled:opacity-40"
              >
                Suivant
              </button>
            </div>
          </div>
        )}

        <FeedbackPanel invites={feedback.invites} responses={feedback.responses} />

        <AdminHistory history={history} />
      </main>

      <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-lg backdrop-blur transition-all ${
              toast.kind === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/70 text-emerald-200'
                : toast.kind === 'error'
                  ? 'border-red-500/40 bg-red-950/70 text-red-200'
                  : toast.kind === 'warning'
                    ? 'border-amber-500/40 bg-amber-950/70 text-amber-200'
                    : 'border-cyan-500/40 bg-cyan-950/70 text-cyan-200'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}
