const points = [
  {
    tag: 'Style',
    icon: (
      <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} viewBox="0 0 24 24">
        <rect height="18" rx="2" width="18" x="3" y="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
      </svg>
    ),
    title: 'Vos images de référence',
    desc: 'Ajoutez jusqu\'à 3 images : une ancienne affiche du club, une charte, une inspiration. Tifo s\'inspire de leur style, de leur palette et de leur ambiance pour chaque nouveau match, sans en copier le contenu.',
  },
  {
    tag: 'Écussons',
    icon: (
      <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} viewBox="0 0 24 24">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
    title: 'Les vrais écussons, automatiquement',
    desc: 'Tapez le nom des deux clubs : Tifo retrouve leurs écussons et les place sur l\'affiche, avec la compétition et le score final. Si un écusson manque, importez le vôtre.',
  },
  {
    tag: 'Régularité',
    icon: (
      <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} viewBox="0 0 24 24">
        <rect height="18" rx="2" width="18" x="3" y="4" /><path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
    ),
    title: 'Une affiche par match, du même univers',
    desc: 'Avant-match, résultat final, annonce de transfert : gardez les mêmes références et les mêmes couleurs de club d\'une semaine à l\'autre pour une communication reconnaissable.',
  },
];

export default function ConsistencySection() {
  return (
    <section className="relative z-10 py-24 md:py-32" id="meme-style">
      <div className="relative mx-auto max-w-7xl px-6 md:px-12">
        <div className="mb-16 flex flex-col items-start">
          <div className="mb-4 flex items-center gap-2">
            <div className="h-px w-8 bg-green-600" />
            <span className="font-body text-xs font-bold uppercase tracking-[0.3em] text-green-600">Cohérence visuelle</span>
          </div>
          <h2
            className="font-display uppercase text-white"
            style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)', letterSpacing: '-0.01em' }}
          >
            Le même style,<br />
            <span className="text-gradient-green">chaque semaine.</span>
          </h2>
          <p className="mt-4 max-w-xl font-body text-sm leading-relaxed text-slate-400">
            Un club qui publie chaque semaine veut des affiches qui se ressemblent. Avec vos images de référence, Tifo garde la même identité visuelle d&apos;un match à l&apos;autre.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {points.map((point) => (
            <div
              key={point.title}
              className="card-hover group flex flex-col gap-4 p-6"
              style={{ background: 'rgba(2, 15, 7, 0.8)', border: '1px solid rgba(22, 163, 74, 0.1)' }}
            >
              <div className="flex items-start justify-between">
                <div
                  className="flex h-9 w-9 items-center justify-center text-green-500 transition-colors duration-200 group-hover:text-green-400"
                  style={{ background: 'rgba(22, 163, 74, 0.1)', border: '1px solid rgba(22, 163, 74, 0.2)' }}
                >
                  {point.icon}
                </div>
                <span
                  className="font-body text-[9px] font-bold uppercase tracking-[0.2em]"
                  style={{ color: 'rgba(22, 163, 74, 0.6)', background: 'rgba(22, 163, 74, 0.08)', border: '1px solid rgba(22, 163, 74, 0.15)', padding: '2px 8px' }}
                >
                  {point.tag}
                </span>
              </div>
              <div>
                <h3 className="font-body text-sm font-black uppercase tracking-wide text-white">{point.title}</h3>
                <p className="mt-2 font-body text-sm leading-relaxed text-slate-500 transition-colors duration-200 group-hover:text-slate-400">{point.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-6 font-body text-xs text-slate-600">
          Les affiches sont générées par IA : le résultat s&apos;inspire de vos références, il n&apos;en est pas une copie exacte.
        </p>
      </div>
    </section>
  );
}
