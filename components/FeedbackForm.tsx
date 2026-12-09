'use client';

import { useState } from 'react';

type Channel = 'chatgpt' | 'google' | 'instagram' | 'proche' | 'autre';

const CHANNELS: Array<{ value: Channel; label: string }> = [
  { value: 'chatgpt', label: 'ChatGPT' },
  { value: 'google', label: 'Google' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'proche', label: 'Un proche, un club, le bouche-à-oreille' },
  { value: 'autre', label: 'Autre' },
];

// Question de suivi adaptée au canal (jamais de formulation qui demande de montrer une conversation).
function followUpQuestion(channel: Channel | null): string | null {
  switch (channel) {
    case 'chatgpt':
      return 'Qu’avez-vous demandé à ChatGPT qui vous a amené sur Tifo ?';
    case 'google':
      return 'Qu’avez-vous tapé dans Google pour arriver sur Tifo ?';
    case 'instagram':
    case 'proche':
      return 'Qu’est-ce qui vous a donné envie d’essayer Tifo ?';
    default:
      return null;
  }
}

type TextField = 'searchQuery' | 'previousTool' | 'usage' | 'mainBenefit' | 'upgradeReason' | 'blockers';

const inputStyle = { border: '1px solid rgba(22,163,74,0.3)' };
const inputClass =
  'w-full bg-[#020f07] px-3 py-2 font-body text-sm text-white placeholder:text-slate-500 focus:outline-none';

export default function FeedbackForm({
  token,
  firstName,
  isPaid,
}: {
  token: string;
  firstName: string | null;
  isPaid: boolean;
}) {
  const [channel, setChannel] = useState<Channel | null>(null);
  const [channelOther, setChannelOther] = useState('');
  const [texts, setTexts] = useState<Record<TextField, string>>({
    searchQuery: '',
    previousTool: '',
    usage: '',
    mainBenefit: '',
    upgradeReason: '',
    blockers: '',
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const followUp = followUpQuestion(channel);
  const setText = (field: TextField, value: string) => setTexts((prev) => ({ ...prev, [field]: value }));

  const textQuestions: Array<{ field: TextField; label: string }> = [
    { field: 'previousTool', label: 'Qu’utilisiez-vous avant pour vos affiches ?' },
    { field: 'usage', label: 'Pour quel usage utilisez-vous Tifo, et à quel rythme ?' },
    { field: 'mainBenefit', label: 'Qu’est-ce que Tifo vous apporte le plus aujourd’hui ?' },
    {
      field: 'upgradeReason',
      label: isPaid
        ? 'Qu’est-ce qui vous a donné envie de passer au plan Pro ?'
        : 'Qu’est-ce qui vous retiendrait de passer à un plan payant ?',
    },
    { field: 'blockers', label: 'Y a-t-il quelque chose qui vous a freiné, déçu, ou qui vous manque ?' },
  ];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;

    const hasAnswer = Boolean(channel) || Object.values(texts).some((value) => value.trim());
    if (!hasAnswer) {
      setError('Répondez à au moins une question, ou fermez simplement cette page.');
      return;
    }

    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/avis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          answers: {
            channel,
            channelOther: channel === 'autre' ? channelOther : undefined,
            ...texts,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? 'Impossible d’envoyer vos réponses. Réessayez.');
        return;
      }
      setDone(true);
    } catch {
      setError('Erreur réseau. Réessayez.');
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-3 text-center">
        <h1 className="font-display text-3xl uppercase text-white">Merci !</h1>
        <p className="font-body text-sm text-slate-300">
          Vos réponses m’aident à améliorer Tifo pour les clubs comme le vôtre. Je les lis toutes.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <p className="font-body text-[10px] font-bold uppercase tracking-[0.3em] text-green-500">Quelques questions</p>
        <h1 className="mt-2 font-display text-3xl uppercase text-white">
          {firstName ? `${firstName}, votre avis sur Tifo` : 'Votre avis sur Tifo'}
        </h1>
        <p className="mt-2 font-body text-sm text-slate-300">
          Environ 3 minutes. Toutes les questions sont facultatives : répondez à celles qui vous parlent.
        </p>
      </div>

      <div
        className="space-y-1 p-4 font-body text-xs leading-relaxed text-slate-400"
        style={{ background: 'rgba(5,46,22,0.3)', border: '1px solid rgba(22,163,74,0.25)' }}
      >
        <p className="font-bold uppercase tracking-[0.15em] text-green-600">Vos réponses</p>
        <p>
          Elles sont lues uniquement par le créateur de Tifo, ne sont jamais publiées ni transmises à des tiers, et
          servent à améliorer le produit. Elles sont conservées 12 mois au plus et rattachées à votre compte.
        </p>
        <p>
          Pour les consulter ou les faire supprimer, écrivez à{' '}
          <a className="underline" href="mailto:contact.tifo@sassify.fr">
            contact.tifo@sassify.fr
          </a>
          . N’indiquez pas de données personnelles sensibles.
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 font-body text-sm font-bold text-white">Où avez-vous connu Tifo ?</legend>
        {CHANNELS.map((item) => (
          <label
            key={item.value}
            className="flex cursor-pointer items-center gap-3 px-3 py-2 font-body text-sm text-slate-200 transition-colors hover:bg-green-900/40"
            style={{ border: `1px solid ${channel === item.value ? 'rgba(34,197,94,0.8)' : 'rgba(22,163,74,0.25)'}` }}
          >
            <input
              type="radio"
              name="channel"
              value={item.value}
              checked={channel === item.value}
              onChange={() => setChannel(item.value)}
              className="accent-green-500"
            />
            {item.label}
          </label>
        ))}
        {channel === 'autre' && (
          <input
            type="text"
            value={channelOther}
            onChange={(event) => setChannelOther(event.target.value)}
            maxLength={200}
            placeholder="Précisez (facultatif)"
            className={inputClass}
            style={inputStyle}
          />
        )}
      </fieldset>

      {followUp && (
        <label className="block space-y-2">
          <span className="font-body text-sm font-bold text-white">{followUp}</span>
          <textarea
            value={texts.searchQuery}
            onChange={(event) => setText('searchQuery', event.target.value)}
            maxLength={1000}
            rows={3}
            className={`${inputClass} resize-none`}
            style={inputStyle}
          />
        </label>
      )}

      {textQuestions.map(({ field, label }) => (
        <label key={field} className="block space-y-2">
          <span className="font-body text-sm font-bold text-white">{label}</span>
          <textarea
            value={texts[field]}
            onChange={(event) => setText(field, event.target.value)}
            maxLength={1000}
            rows={3}
            className={`${inputClass} resize-none`}
            style={inputStyle}
          />
        </label>
      ))}

      {error && (
        <p
          className="px-4 py-3 font-body text-sm text-red-400"
          style={{ background: 'rgba(153,27,27,0.2)', border: '1px solid rgba(153,27,27,0.4)' }}
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={sending}
        className="w-full bg-green-700 py-3 font-body text-xs font-black uppercase tracking-[0.25em] text-white transition-colors hover:bg-green-600 disabled:opacity-60"
      >
        {sending ? 'Envoi…' : 'Envoyer mes réponses'}
      </button>
    </form>
  );
}
