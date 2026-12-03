import {
  Ban,
  Heart,
  Library,
  ListMusic,
  Megaphone,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { computeSpotifySummaryStats } from '../../lib/spotify/stats';
import type { SpotifyHistoryDataset } from '../../types/spotify';

interface SpotifyAccountViewProps {
  dataset: SpotifyHistoryDataset;
}

export function SpotifyAccountView({ dataset }: SpotifyAccountViewProps) {
  const [showAllSearches, setShowAllSearches] = useState(false);
  const { extras } = dataset;

  const stats = useMemo(
    () => computeSpotifySummaryStats(dataset, 'all'),
    [dataset],
  );

  const visibleSearches = showAllSearches
    ? extras.topSearches.slice(0, 50)
    : extras.topSearches.slice(0, 12);

  const hasAnyExtras =
    extras.searchTotal > 0 ||
    Boolean(extras.account) ||
    Boolean(extras.playlists) ||
    Boolean(extras.library) ||
    extras.inferences.length > 0 ||
    extras.marqueeSegments.length > 0;

  return (
    <div className="space-y-6">
      {/* Privacy Notice */}
      <div className="flex flex-col gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <div className="text-xs text-emerald-100">
            <p className="font-semibold text-white">
              Privacidad y tratamiento local de datos de cuenta
            </p>
            <p className="mt-0.5 text-emerald-200/90">
              Las búsquedas, biblioteca y perfil publicitario se analizan
              exclusivamente en tu navegador. El importador{' '}
              <strong>
                ignora datos personales como correo electrónico, fecha de
                nacimiento, dirección postal y datos de pago
              </strong>
              .
            </p>
          </div>
        </div>
      </div>

      {!hasAnyExtras && (
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-8 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-amber-400" />
          <h3 className="mt-3 font-display text-lg font-bold text-white">
            No se detectaron archivos de datos de cuenta en tu carga
          </h3>
          <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-zinc-400">
            Estos apartados provienen del paquete estándar{' '}
            <strong>"Datos de la cuenta"</strong> de Spotify (
            <code>SearchQueries.json</code>, <code>YourLibrary.json</code>,{' '}
            <code>Playlist1.json</code>, <code>Userdata.json</code>,{' '}
            <code>Inferences.json</code>, <code>Marquee.json</code>). Puedes
            usar el botón <strong>Añadir ZIP / Fusionar</strong> arriba para
            combinarlo con tu historial ampliado.
          </p>
        </div>
      )}

      {/* Account Summary & Searches */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Searches */}
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-cyan-400" />
                <h3 className="font-display text-lg font-bold text-white">
                  Búsquedas en Spotify
                </h3>
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                Leídas de <code>SearchQueries.json</code> (búsquedas hechas en
                la app de Spotify, no en el explorador local).
              </p>
            </div>
            {extras.searchTotal > 0 && (
              <span className="rounded-full border border-white/10 bg-black/40 px-3 py-1 font-mono text-xs text-cyan-300">
                {extras.searchTotal.toLocaleString('es-ES')} total
              </span>
            )}
          </div>

          {extras.searchTotal > 0 ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap gap-3 text-xs text-zinc-400">
                {extras.searchFirstDate && (
                  <span>
                    Primera fecha:{' '}
                    <strong className="text-zinc-200">
                      {extras.searchFirstDate.slice(0, 10)}
                    </strong>
                  </span>
                )}
                {extras.searchPlatforms.length > 0 && (
                  <span>
                    Plataformas:{' '}
                    <strong className="text-zinc-200">
                      {extras.searchPlatforms
                        .map((p) => `${p.platform} (${p.count})`)
                        .join(' • ')}
                    </strong>
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {visibleSearches.map((sq, idx) => (
                  <div
                    key={sq.query}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-black/30 px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-5 shrink-0 font-mono text-[11px] text-zinc-500">
                        #{idx + 1}
                      </span>
                      <span className="truncate font-medium text-white">
                        {sq.query}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[11px] text-zinc-400">
                      <span className="hidden sm:inline">
                        {sq.platforms.join(', ')}
                      </span>
                      <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-white">
                        {sq.count}x
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {extras.topSearches.length > 12 && (
                <button
                  type="button"
                  onClick={() => setShowAllSearches((v) => !v)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
                >
                  {showAllSearches
                    ? 'Mostrar top 12'
                    : `Ver hasta ${Math.min(50, extras.topSearches.length)} consultas`}
                </button>
              )}
            </div>
          ) : (
            <p className="mt-4 text-xs text-zinc-500">
              No hay datos de <code>SearchQueries.json</code> en este paquete.
            </p>
          )}
        </div>

        {/* Account & Playlists */}
        <div className="space-y-6">
          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display text-lg font-bold text-white">
                Cuenta y Wrapped oficiales
              </h3>
            </div>
            {extras.account ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <p className="text-[11px] text-zinc-400">Creación</p>
                  <p className="mt-1 font-mono text-sm font-bold text-white">
                    {extras.account.creationTime ?? '-'}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <p className="text-[11px] text-zinc-400">Seguidores</p>
                  <p className="mt-1 font-display text-xl font-bold text-white">
                    {extras.account.followersCount ?? '-'}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <p className="text-[11px] text-zinc-400">Siguiendo</p>
                  <p className="mt-1 font-display text-xl font-bold text-white">
                    {extras.account.followingCount ?? '-'}
                  </p>
                </div>
                {extras.account.wrappedYears.length > 0 && (
                  <div className="col-span-2 sm:col-span-3 rounded-xl border border-white/10 bg-black/30 p-3">
                    <p className="text-[11px] text-zinc-400">
                      Años de Wrapped oficial incluidos en el ZIP
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {extras.account.wrappedYears.map((y) => (
                        <span
                          key={y}
                          className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-300"
                        >
                          {y}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs text-zinc-500">
                Sin información de <code>Userdata.json</code> /{' '}
                <code>Follow.json</code>.
              </p>
            )}
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListMusic className="h-4 w-4 text-violet-400" />
                <h3 className="font-display text-lg font-bold text-white">
                  Tus Playlists guardadas
                </h3>
              </div>
              {extras.playlists?.lastModified && (
                <span className="text-[11px] text-zinc-400">
                  Últ. mod: {extras.playlists.lastModified}
                </span>
              )}
            </div>

            {extras.playlists ? (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                    <p className="text-[11px] text-zinc-400">Playlists</p>
                    <p className="font-display text-lg font-bold text-white">
                      {extras.playlists.totalPlaylists}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                    <p className="text-[11px] text-zinc-400">Pistas totales</p>
                    <p className="font-display text-lg font-bold text-white">
                      {extras.playlists.totalTracks.toLocaleString('es-ES')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                    <p className="text-[11px] text-zinc-400">Seguidores</p>
                    <p className="font-display text-lg font-bold text-white">
                      {extras.playlists.totalFollowers}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-zinc-300">
                      Playlists más grandes
                    </p>
                    <div className="space-y-1.5">
                      {extras.playlists.largestPlaylists
                        .slice(0, 5)
                        .map((pl) => (
                          <div
                            key={pl.name}
                            className="flex justify-between gap-2 rounded-lg bg-black/30 px-2.5 py-1.5 text-xs"
                          >
                            <span className="truncate text-white">
                              {pl.name}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                              {pl.trackCount}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-zinc-300">
                      Artistas frecuentes en listas
                    </p>
                    <div className="space-y-1.5">
                      {extras.playlists.topArtistsInPlaylists
                        .slice(0, 5)
                        .map((ar) => (
                          <div
                            key={ar.artist}
                            className="flex justify-between gap-2 rounded-lg bg-black/30 px-2.5 py-1.5 text-xs"
                          >
                            <span className="truncate text-white">
                              {ar.artist}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                              {ar.count} pistas
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-zinc-500">
                Sin archivo <code>Playlist*.json</code> en este paquete.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Library & Comparison */}
      {extras.library && (
        <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Library className="h-4 w-4 text-emerald-400" />
              <h3 className="font-display text-lg font-bold text-white">
                Biblioteca y comparativa con &ldquo;Me gusta&rdquo;
              </h3>
            </div>
            {(extras.library.bannedArtistsCount > 0 ||
              extras.library.bannedTracksCount > 0) && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs text-rose-200">
                <Ban className="h-3.5 w-3.5" />
                Bloqueados: {extras.library.bannedArtistsCount} artistas •{' '}
                {extras.library.bannedTracksCount} pistas
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
              <p className="text-[11px] text-zinc-400">Canciones guardadas</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-400">
                {extras.library.tracksCount.toLocaleString('es-ES')}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
              <p className="text-[11px] text-zinc-400">Álbumes</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {extras.library.albumsCount}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
              <p className="text-[11px] text-zinc-400">Artistas</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {extras.library.artistsCount}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
              <p className="text-[11px] text-zinc-400">Pódcasts</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {extras.library.showsCount}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
              <p className="text-[11px] text-zinc-400">Episodios</p>
              <p className="mt-1 font-display text-2xl font-bold text-white">
                {extras.library.episodesCount}
              </p>
            </div>
          </div>

          {stats.libraryComparison && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <Heart className="h-3.5 w-3.5" />
                    &ldquo;Me gusta&rdquo; más escuchadas en tu historial
                  </p>
                  <span className="text-[11px] text-zinc-400">
                    {stats.libraryComparison.playedLikedCount} de{' '}
                    {stats.libraryComparison.totalLiked} escuchadas
                  </span>
                </div>
                <div className="mt-3 space-y-1.5">
                  {stats.libraryComparison.mostPlayedLiked
                    .slice(0, 8)
                    .map((item) => (
                      <div
                        key={`${item.track}-${item.artist}`}
                        className="flex justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5 text-xs"
                      >
                        <span className="truncate text-white">
                          {item.track}{' '}
                          <span className="text-zinc-400">— {item.artist}</span>
                        </span>
                        <span className="shrink-0 font-mono text-emerald-300">
                          {item.plays} plays
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                <p className="text-xs font-semibold text-amber-300">
                  Muestra de guardadas sin escuchas registradas
                </p>
                <div className="mt-3 space-y-1.5">
                  {stats.libraryComparison.unplayedLikedSample.length === 0 ? (
                    <p className="text-xs text-zinc-500">
                      ¡Has escuchado todas tus canciones guardadas registradas!
                    </p>
                  ) : (
                    stats.libraryComparison.unplayedLikedSample
                      .slice(0, 8)
                      .map((item) => (
                        <div
                          key={`${item.track}-${item.artist}`}
                          className="flex justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5 text-xs"
                        >
                          <span className="truncate text-white">
                            {item.track}
                          </span>
                          <span className="shrink-0 truncate text-zinc-400 max-w-[160px]">
                            {item.artist}
                          </span>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Advertising Inferences & Marquee Segments */}
      {(extras.inferences.length > 0 || extras.marqueeSegments.length > 0) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-lg font-bold text-white">
                Categorías de perfil publicitario (Inferences)
              </h3>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Etiquetas que Spotify asigna a tu cuenta para segmentación de
              anuncios.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {extras.inferences.map((inf) => (
                <span
                  key={inf}
                  className="rounded-xl border border-white/10 bg-black/35 px-3 py-1.5 font-mono text-xs text-zinc-200"
                >
                  {inf}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-zinc-900/65 p-6">
            <h3 className="font-display text-lg font-bold text-white">
              Segmentos de artistas (Marquee)
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Segmentos usados por Spotify y discográficas para promocionar
              lanzamientos.
            </p>
            <div className="mt-4 space-y-2 max-h-64 overflow-y-auto pr-1">
              {extras.marqueeSegments.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Sin segmentos Marquee en este paquete.
                </p>
              ) : (
                extras.marqueeSegments.map((m, idx) => (
                  <div
                    key={`${m.artist}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-black/30 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-white">{m.artist}</span>
                    <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-200">
                      {m.segment}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
