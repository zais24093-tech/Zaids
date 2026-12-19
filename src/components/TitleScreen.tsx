interface TitleScreenProps {
  vehicleName: string;
  onStart: () => void;
  onOpenGarage: () => void;
  onOpenMap: () => void;
}

export function TitleScreen({
  vehicleName,
  onStart,
  onOpenGarage,
  onOpenMap,
}: TitleScreenProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 md:p-12">
      {/* Subtle scrim only behind left negative space so 3D vista stays bright & clear */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(105deg, rgba(10,13,18,0.82) 0%, rgba(10,13,18,0.44) 45%, rgba(10,13,18,0) 72%)',
        }}
      />

      {/* Top-Left Bespoke Inline SVG Title Emblem & Lockup */}
      <div className="flex max-w-xl flex-col gap-4 pt-2 sm:gap-6 sm:pt-4">
        <div className="flex items-center gap-4">
          <svg
            viewBox="0 0 64 64"
            className="h-14 w-14 shrink-0"
            aria-hidden="true"
          >
            {/* Outer Octagon Crest inspired by Azerbaijani star */}
            <polygon
              points="32,3 52,12 61,32 52,52 32,61 12,52 3,32 12,12"
              fill="#11161d"
              stroke="#e09f3e"
              strokeWidth="2.5"
            />
            {/* Tricolor subtle interior chevron bands */}
            <path d="M12 24 L32 14 L52 24 L52 29 L12 29 Z" fill="#0092bc" opacity="0.9" />
            <path d="M12 29 L52 29 L52 35 L12 35 Z" fill="#e4002b" opacity="0.9" />
            <path d="M12 35 L52 35 L52 40 L32 50 L12 40 Z" fill="#00af66" opacity="0.9" />
            {/* Mountain silhouette */}
            <path
              d="M16 44 L27 28 L33 35 L40 24 L48 44 Z"
              fill="#11161d"
              stroke="#f4f1ea"
              strokeWidth="1.4"
            />
          </svg>
          <div>
            <div className="text-xs font-medium tracking-widest text-amber-300/90 uppercase hud-text-shadow">
              Açıq Dünya Simulyatoru
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-stone-100 sm:text-4xl md:text-5xl hud-text-shadow">
              Qarabağ &amp; Xəzər
            </h1>
          </div>
        </div>

        <p className="max-w-md text-sm leading-relaxed text-stone-200/90 hud-text-shadow">
          Azərbaycanın bütün bölgələri — Ağdam, Şuşa, Laçın, Kəlbəcər, Lerik, Lənkəran,
          Bakı və Naxçıvan arasında sərbəst sürüş, konvoy daşımaları və taktiki əməliyyatlar.
        </p>

        {/* Maximum 3 primary menu actions */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="whitespace-nowrap shrink-0 rounded-md bg-amber-500 px-7 py-3 text-sm font-bold text-stone-950 shadow-lg transition hover:bg-amber-400 active:scale-95"
          >
            Oyuna Başla
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenGarage();
            }}
            className="hud-panel whitespace-nowrap shrink-0 rounded-md px-5 py-3 text-sm font-semibold text-stone-100 transition hover:border-amber-400/60"
          >
            Qaraj (27)
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMap();
            }}
            className="hud-panel whitespace-nowrap shrink-0 rounded-md px-5 py-3 text-sm font-semibold text-stone-100 transition hover:border-amber-400/60"
          >
            Xəritə &amp; Missiyalar
          </button>
        </div>

        <div className="text-xs text-stone-300/85 hud-text-shadow">
          Seçilmiş texnika: <span className="font-semibold text-stone-100">{vehicleName}</span>
        </div>
      </div>

      {/* Bottom Single-Line Control Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-200/80 sm:gap-4 sm:text-xs hud-text-shadow">
        <div className="hidden sm:block">
          WASD / Oxlar Sürüş · Space Əl əyləci · V Kokpit / TPS · M Xəritə · B Qaraj · U UAV Dron · L Diff kilidi · J Vinç
        </div>
        <div className="sm:hidden">
          Sol Joystick Sükan · Sağ Qaz / Əyləc · Kokpit · Qaraj · Xəritə
        </div>
        <div className="font-mono-num text-stone-300/75">23 Bölgə · 27 Texnika · 5 Tank</div>
      </div>
    </div>
  );
}
