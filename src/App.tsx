/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';
import { AppView, CATEGORIES, VideoDetails, VideoItem } from './types/video';
import { useLibrary } from './hooks/useLibrary';
import { FALLBACK_VIDEOS } from './data/fallbackVideos';
import { extractStartSeconds, extractYouTubeVideoId } from './utils/youtube';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { CategoryBar } from './components/CategoryBar';
import { VideoCard } from './components/VideoCard';
import { VideoGridSkeleton, VideoRowSkeleton } from './components/VideoSkeleton';
import { LibraryView, SubscriptionsView } from './components/LibraryView';
import { WatchView } from './components/WatchView';
import { MiniPlayer } from './components/MiniPlayer';
import { PasteUrlModal, PlaylistPickerModal, SettingsModal } from './components/Modals';
import { AccountModal } from './components/AccountModal';
import { DonationsModal } from './components/DonationsModal';
import { ShareAppModal } from './components/ShareAppModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { ChatDrawer } from './components/ChatDrawer';
import { useCommunityChat } from './hooks/useCommunityChat';

export default function App() {
  const library = useLibrary();

  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [view, setView] = useState<AppView>('home');
  const [activeCategory, setActiveCategory] = useState<string>('todo');
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');

  const [feedVideos, setFeedVideos] = useState<VideoItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedSort, setFeedSort] = useState<'recent' | 'relevance'>('recent');
  const [feedSourceNote, setFeedSourceNote] = useState<'live' | 'fallback' | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [searchResults, setSearchResults] = useState<VideoItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [currentVideoId, setCurrentVideoId] = useState<string | null>(null);
  const [currentVideoMeta, setCurrentVideoMeta] = useState<VideoItem | null>(null);
  const [currentStartSeconds, setCurrentStartSeconds] = useState(0);
  const [queue, setQueue] = useState<VideoItem[]>([]);
  const [miniVideo, setMiniVideo] = useState<VideoItem | null>(null);

  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [donationsModalOpen, setDonationsModalOpen] = useState(false);
  const [shareAppModalOpen, setShareAppModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [playlistPickerVideo, setPlaylistPickerVideo] = useState<VideoItem | null>(null);
  const [playlistPickerOpen, setPlaylistPickerOpen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const chat = useCommunityChat(library.activeEmail, chatOpen);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Load feed when category, sort, or trending view changes
  const loadCategoryFeed = useCallback(async (cat: string, sort: 'recent' | 'relevance' = 'recent') => {
    setFeedLoading(true);
    try {
      const res = await fetch(
        `/api/category?name=${encodeURIComponent(cat)}&sort=${encodeURIComponent(sort)}`
      );
      if (!res.ok) throw new Error('Category fetch failed');
      const data = await res.json();
      if (Array.isArray(data.videos) && data.videos.length > 0) {
        setFeedVideos(data.videos);
        setFeedSourceNote('live');
      } else {
        setFeedVideos(FALLBACK_VIDEOS);
        setFeedSourceNote('fallback');
      }
    } catch {
      setFeedVideos(FALLBACK_VIDEOS);
      setFeedSourceNote('fallback');
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'home') {
      loadCategoryFeed(activeCategory, feedSort);
    } else if (view === 'trending') {
      loadCategoryFeed('tendencias', 'recent');
    }
  }, [view, activeCategory, feedSort, loadCategoryFeed]);

  const handleToggleWatchLater = useCallback(
    (video: VideoItem) => {
      const already = library.isInWatchLater(video.id);
      library.toggleWatchLater(video);
      showToast(already ? 'Quitado de Ver más tarde' : 'Guardado en Ver más tarde');
    },
    [library.isInWatchLater, library.toggleWatchLater, showToast]
  );

  const handleToggleLiked = useCallback(
    (video: VideoItem) => {
      const already = library.isLiked(video.id);
      library.toggleLiked(video);
      showToast(already ? 'Quitado de Me gusta' : 'Guardado en Me gusta');
    },
    [library.isLiked, library.toggleLiked, showToast]
  );

  // Play video helper
  const handlePlayVideo = useCallback(
    (video: VideoItem, opts?: { queue?: VideoItem[]; startSeconds?: number }) => {
      setMiniVideo(null);
      setCurrentVideoId(video.id);
      setCurrentVideoMeta(video);
      setCurrentStartSeconds(opts?.startSeconds ?? 0);
      if (opts?.queue) {
        setQueue(opts.queue);
      }
      setView('watch');
      library.addToHistory(video);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [library.addToHistory]
  );

  const handlePlayVideoId = useCallback(
    (videoId: string, startSeconds = 0, meta?: Partial<VideoItem>) => {
      const video: VideoItem = {
        id: videoId,
        title: meta?.title || `Video ${videoId}`,
        channelName: meta?.channelName || 'Canal de YouTube',
        channelId: meta?.channelId || '',
        channelAvatar: meta?.channelAvatar || '',
        thumbnail: meta?.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: meta?.duration || '',
        views: meta?.views || '',
        published: meta?.published || '',
        description: meta?.description || '',
        isLive: Boolean(meta?.isLive),
      };
      handlePlayVideo(video, { startSeconds });
    },
    [handlePlayVideo]
  );

  const handleSearch = useCallback(
    async (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      if (!trimmed) return;

      const directId = extractYouTubeVideoId(trimmed);
      if (directId) {
        const startSec = extractStartSeconds(trimmed);
        handlePlayVideoId(directId, startSec);
        return;
      }

      setSearchInput(trimmed);
      setSubmittedQuery(trimmed);
      setView('search');
      setSearchLoading(true);
      setSearchError('');
      window.scrollTo({ top: 0, behavior: 'smooth' });

      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (!res.ok) throw new Error('search_failed');
        const data = await res.json();
        if (data.directVideoId) {
          handlePlayVideoId(data.directVideoId);
          return;
        }
        setSearchResults(Array.isArray(data.videos) ? data.videos : []);
      } catch {
        setSearchResults([]);
        setSearchError(
          'No se pudo obtener resultados de búsqueda ahora mismo. También puedes pegar cualquier enlace directo de YouTube.'
        );
      } finally {
        setSearchLoading(false);
      }
    },
    [handlePlayVideoId]
  );

  const handleNavigate = useCallback(
    (nextView: AppView, opts?: { category?: string; playlistId?: string }) => {
      if (opts?.category) {
        setActiveCategory(opts.category);
      }
      if (opts?.playlistId !== undefined) {
        setActivePlaylistId(opts.playlistId);
      }
      setView(nextView);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleMenuClick = () => {
    if (window.innerWidth < 1024) {
      setMobileMenuOpen((prev) => !prev);
    } else {
      setSidebarExpanded((prev) => !prev);
    }
  };

  const handleVideoMetaLoaded = useCallback(
    (details: VideoDetails) => {
      setCurrentVideoMeta(details);
      library.addToHistory({
        id: details.id,
        title: details.title,
        channelName: details.channelName,
        channelId: details.channelId,
        channelAvatar: details.channelAvatar,
        thumbnail: details.thumbnail,
        duration: details.duration,
        views: details.views,
        published: details.published,
        description: details.description,
        isLive: details.isLive,
      });
    },
    [library.addToHistory]
  );

  const openPlaylistPicker = useCallback((video: VideoItem | null) => {
    setPlaylistPickerVideo(video);
    setPlaylistPickerOpen(true);
  }, []);

  const activePlaylist = library.playlists.find((p) => p.id === activePlaylistId);
  const effectiveSidebarExpanded = view === 'watch' ? false : sidebarExpanded;

  const activeCategoryLabel =
    CATEGORIES.find((c) => c.id === activeCategory)?.label || 'Todo';

  return (
    <div className="min-h-screen bg-white text-[#0f0f0f] dark:bg-[#0f0f0f] dark:text-[#f1f1f1] flex flex-col">
      <Header
        searchQuery={searchInput}
        theme={library.settings.theme}
        activeEmail={library.activeEmail}
        chatUnreadCount={chat.unreadCount}
        onSearchChange={setSearchInput}
        onSearchSubmit={handleSearch}
        onMenuClick={handleMenuClick}
        onLogoClick={() => handleNavigate('home', { category: 'todo' })}
        onToggleTheme={() =>
          library.updateSettings({
            theme: library.settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onOpenPasteModal={() => setPasteModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenAccount={() => setAccountModalOpen(true)}
        onOpenDonations={() => setDonationsModalOpen(true)}
        onOpenChat={() => setChatOpen(true)}
        onOpenShareApp={() => setShareAppModalOpen(true)}
      />

      <div className="flex flex-1 min-w-0">
        <Sidebar
          expanded={effectiveSidebarExpanded}
          mobileOpen={mobileMenuOpen}
          activeView={view}
          activeCategory={activeCategory}
          activePlaylistId={activePlaylistId}
          subscriptions={library.subscriptions}
          playlists={library.playlists}
          historyCount={library.history.length}
          watchLaterCount={library.watchLater.length}
          likedCount={library.liked.length}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onNavigate={handleNavigate}
          onSearchChannel={handleSearch}
          onCreatePlaylist={() => openPlaylistPicker(null)}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onOpenDonations={() => setDonationsModalOpen(true)}
          onOpenChat={() => setChatOpen(true)}
          onOpenShareApp={() => setShareAppModalOpen(true)}
        />

        <main className="flex-1 min-w-0 px-4 sm:px-6 pb-16">
          {/* HOME & TRENDING */}
          {(view === 'home' || view === 'trending') && (
            <div className="space-y-4">
              {view === 'home' ? (
                <CategoryBar
                  activeCategory={activeCategory}
                  onSelect={(cat) => setActiveCategory(cat)}
                />
              ) : (
                <div className="pt-4 pb-2 border-b border-black/[0.08] dark:border-white/[0.08]">
                  <h1 className="font-display text-2xl font-bold tracking-tight">Tendencias</h1>
                  <p className="text-sm text-neutral-600 dark:text-[#aaaaaa] mt-0.5">
                    Videos destacados sin publicidad de página ni seguimiento
                  </p>
                </div>
              )}

              {feedSourceNote === 'fallback' && !feedLoading && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] text-sm">
                  <p className="text-neutral-700 dark:text-[#cccccc]">
                    Mostrando videos públicos destacados porque el servidor no pudo conectar con el buscador en este momento. Puedes pegar cualquier enlace de YouTube para verlo al instante.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPasteModalOpen(true)}
                    className="px-4 py-1.5 rounded-full bg-[#ff0033] text-white text-xs font-semibold hover:bg-[#e6002e] whitespace-nowrap cursor-pointer"
                  >
                    Pegar enlace
                  </button>
                </div>
              )}

              {view === 'home' && activeCategory === 'todo' && library.history.length > 0 && (
                <section className="space-y-3 pt-1 pb-5 border-b border-black/[0.08] dark:border-white/[0.08]">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-lg font-bold tracking-tight">
                      Videos que viste
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleNavigate('history')}
                      className="text-xs font-semibold text-neutral-600 dark:text-[#aaaaaa] hover:text-[#0f0f0f] dark:hover:text-white whitespace-nowrap cursor-pointer"
                    >
                      Ver historial ({library.history.length})
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6">
                    {library.history.slice(0, 4).map((video) => (
                      <VideoCard
                        key={`recent_${video.id}`}
                        video={video}
                        layout="grid"
                        isWatchLater={library.isInWatchLater(video.id)}
                        isLiked={library.isLiked(video.id)}
                        onPlay={(v) => handlePlayVideo(v, { queue: library.history })}
                        onToggleWatchLater={handleToggleWatchLater}
                        onToggleLiked={handleToggleLiked}
                        onOpenPlaylistPicker={openPlaylistPicker}
                        onSearchChannel={handleSearch}
                      />
                    ))}
                  </div>
                </section>
              )}

              {feedLoading ? (
                <VideoGridSkeleton count={12} />
              ) : (
                <div className="space-y-3 pt-1">
                  {view === 'home' && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-baseline gap-2.5">
                        <h1 className="font-display text-xl font-bold tracking-tight">
                          {activeCategory === 'todo' ? 'Explorar videos' : activeCategoryLabel}
                        </h1>
                        <span className="text-xs text-neutral-500 dark:text-[#999999]">
                          {feedSort === 'recent' ? 'Más recientes de YouTube' : 'Relevantes'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-100 dark:bg-[#1e1e1e]">
                        <button
                          type="button"
                          onClick={() => setFeedSort('recent')}
                          className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            feedSort === 'recent'
                              ? 'bg-white text-[#0f0f0f] dark:bg-[#333333] dark:text-[#f1f1f1] shadow-sm'
                              : 'text-neutral-600 dark:text-[#aaaaaa] hover:text-[#0f0f0f] dark:hover:text-white'
                          }`}
                        >
                          Más recientes
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeedSort('relevance')}
                          className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            feedSort === 'relevance'
                              ? 'bg-white text-[#0f0f0f] dark:bg-[#333333] dark:text-[#f1f1f1] shadow-sm'
                              : 'text-neutral-600 dark:text-[#aaaaaa] hover:text-[#0f0f0f] dark:hover:text-white'
                          }`}
                        >
                          Relevantes
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
                    {feedVideos.map((video) => (
                      <VideoCard
                        key={video.id}
                        video={video}
                        layout="grid"
                        isWatchLater={library.isInWatchLater(video.id)}
                        isLiked={library.isLiked(video.id)}
                        onPlay={(v) => handlePlayVideo(v)}
                        onToggleWatchLater={handleToggleWatchLater}
                        onToggleLiked={handleToggleLiked}
                        onOpenPlaylistPicker={openPlaylistPicker}
                        onSearchChannel={handleSearch}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SEARCH */}
          {view === 'search' && (
            <div className="max-w-5xl mx-auto py-4 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
                <h1 className="font-display text-lg font-semibold truncate">
                  Resultados para <span className="font-bold">"{submittedQuery}"</span>
                </h1>
                {!searchLoading && searchResults.length > 0 && (
                  <p className="text-xs text-neutral-500 dark:text-[#999999] tabular-nums">
                    {searchResults.length} videos
                  </p>
                )}
              </div>

              {searchLoading ? (
                <VideoRowSkeleton count={7} />
              ) : searchError ? (
                <div className="py-12 text-center space-y-4">
                  <p className="text-sm text-neutral-600 dark:text-[#aaaaaa] max-w-md mx-auto">
                    {searchError}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPasteModalOpen(true)}
                    className="px-5 py-2 rounded-full bg-[#ff0033] text-white text-sm font-semibold hover:bg-[#e6002e] cursor-pointer"
                  >
                    Pegar enlace de YouTube
                  </button>
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="text-sm text-neutral-600 dark:text-[#aaaaaa]">
                    No encontramos videos para esa búsqueda. Prueba con otras palabras o pega directamente la URL de YouTube.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {searchResults.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      layout="row"
                      isWatchLater={library.isInWatchLater(video.id)}
                      isLiked={library.isLiked(video.id)}
                      onPlay={(v) => handlePlayVideo(v)}
                      onToggleWatchLater={handleToggleWatchLater}
                      onToggleLiked={handleToggleLiked}
                      onOpenPlaylistPicker={openPlaylistPicker}
                      onSearchChannel={handleSearch}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* WATCH */}
          {view === 'watch' && currentVideoId && (
            <WatchView
              videoId={currentVideoId}
              initialVideo={currentVideoMeta}
              startSeconds={currentStartSeconds}
              queue={queue}
              history={library.history}
              settings={library.settings}
              notes={library.notes}
              isLiked={library.isLiked(currentVideoId)}
              isWatchLater={library.isInWatchLater(currentVideoId)}
              isSubscribed={library.isSubscribed(
                currentVideoMeta?.channelId || '',
                currentVideoMeta?.channelName || ''
              )}
              checkWatchLater={library.isInWatchLater}
              checkLiked={library.isLiked}
              fallbackRelated={feedVideos.length > 0 ? feedVideos : FALLBACK_VIDEOS}
              onPlayVideo={(v, opts) => handlePlayVideo(v, opts)}
              onToggleLiked={handleToggleLiked}
              onToggleWatchLater={handleToggleWatchLater}
              onToggleSubscribe={(v) => library.toggleSubscription(v)}
              onOpenPlaylistPicker={openPlaylistPicker}
              onSearchChannel={handleSearch}
              onMinimize={(v) => {
                setMiniVideo(v);
                setView('home');
              }}
              onAddNote={library.addNote}
              onDeleteNote={library.deleteNote}
              onUpdateQueue={setQueue}
              onUpdateSettings={library.updateSettings}
              onVideoMetaLoaded={handleVideoMetaLoaded}
            />
          )}

          {/* SUBSCRIPTIONS */}
          {view === 'subscriptions' && (
            <SubscriptionsView
              subscriptions={library.subscriptions}
              onSearchChannel={handleSearch}
              onUnsubscribe={(sub) => library.toggleSubscription(sub)}
              onExplore={() => handleNavigate('home', { category: 'todo' })}
            />
          )}

          {/* HISTORY */}
          {view === 'history' && (
            <LibraryView
              title="Historial"
              subtitle={`${library.history.length} ${
                library.history.length === 1 ? 'video visto' : 'videos vistos'
              } en este navegador`}
              videos={library.history}
              emptyMessage="Todavía no has reproducido videos. Lo que veas aparecerá aquí."
              onEmptyAction={() => handleNavigate('home', { category: 'todo' })}
              isWatchLater={library.isInWatchLater}
              isLiked={library.isLiked}
              onPlay={(v, q) => handlePlayVideo(v, { queue: q })}
              onToggleWatchLater={library.toggleWatchLater}
              onToggleLiked={library.toggleLiked}
              onOpenPlaylistPicker={openPlaylistPicker}
              onSearchChannel={handleSearch}
              onRemoveVideo={library.removeFromHistory}
              removeLabel="Quitar del historial"
              onClearAll={library.clearHistory}
            />
          )}

          {/* WATCH LATER */}
          {view === 'watchLater' && (
            <LibraryView
              title="Ver más tarde"
              subtitle={`${library.watchLater.length} ${
                library.watchLater.length === 1 ? 'video guardado' : 'videos guardados'
              }`}
              videos={library.watchLater}
              emptyMessage="Guarda videos desde el menú de opciones o desde el reproductor para verlos después."
              onEmptyAction={() => handleNavigate('home', { category: 'todo' })}
              isWatchLater={library.isInWatchLater}
              isLiked={library.isLiked}
              onPlay={(v, q) => handlePlayVideo(v, { queue: q })}
              onToggleWatchLater={handleToggleWatchLater}
              onToggleLiked={handleToggleLiked}
              onOpenPlaylistPicker={openPlaylistPicker}
              onSearchChannel={handleSearch}
              onRemoveVideo={(id) => {
                const target = library.watchLater.find((v) => v.id === id);
                if (target) handleToggleWatchLater(target);
              }}
              removeLabel="Quitar de más tarde"
              onSaveAsPlaylist={() => openPlaylistPicker(null)}
            />
          )}

          {/* LIKED */}
          {view === 'liked' && (
            <LibraryView
              title="Videos que me gustan"
              subtitle={`${library.liked.length} ${
                library.liked.length === 1 ? 'video favorito' : 'videos favoritos'
              }`}
              videos={library.liked}
              emptyMessage="Marca videos con Me gusta para tener tu colección favorita guardada localmente."
              onEmptyAction={() => handleNavigate('home', { category: 'todo' })}
              isWatchLater={library.isInWatchLater}
              isLiked={library.isLiked}
              onPlay={(v, q) => handlePlayVideo(v, { queue: q })}
              onToggleWatchLater={handleToggleWatchLater}
              onToggleLiked={handleToggleLiked}
              onOpenPlaylistPicker={openPlaylistPicker}
              onSearchChannel={handleSearch}
              onRemoveVideo={(id) => {
                const target = library.liked.find((v) => v.id === id);
                if (target) handleToggleLiked(target);
              }}
              removeLabel="Quitar de favoritos"
            />
          )}

          {/* PLAYLIST */}
          {view === 'playlist' && activePlaylist && (
            <LibraryView
              title={activePlaylist.name}
              subtitle={`${activePlaylist.videos.length} ${
                activePlaylist.videos.length === 1 ? 'video' : 'videos'
              }`}
              videos={activePlaylist.videos}
              playlist={activePlaylist}
              emptyMessage="Esta lista está vacía. Usa el botón Lista en cualquier video para añadirlo."
              onEmptyAction={() => handleNavigate('home', { category: 'todo' })}
              isWatchLater={library.isInWatchLater}
              isLiked={library.isLiked}
              onPlay={(v, q) => handlePlayVideo(v, { queue: q })}
              onToggleWatchLater={library.toggleWatchLater}
              onToggleLiked={library.toggleLiked}
              onOpenPlaylistPicker={openPlaylistPicker}
              onSearchChannel={handleSearch}
              onRemoveVideo={(id) => {
                const target = activePlaylist.videos.find((v) => v.id === id);
                if (target) library.toggleVideoInPlaylist(activePlaylist.id, target);
              }}
              removeLabel="Quitar de esta lista"
              onRenamePlaylist={library.renamePlaylist}
              onDeletePlaylist={(id) => {
                library.deletePlaylist(id);
                handleNavigate('home', { category: 'todo' });
              }}
            />
          )}

          {/* Bottom Compartir app footer (hidden when a video is maximized in fullscreen) */}
          {!isFullscreen && (
            <footer className="mt-12 pt-6 pb-8 border-t border-black/[0.08] dark:border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-center sm:text-left">
                <img
                  src="/apple-touch-icon.png"
                  alt="PSMTube"
                  className="w-9 h-9 rounded-xl shrink-0 border border-black/[0.08] dark:border-white/[0.1]"
                />
                <div>
                  <p className="font-display text-sm font-bold text-[#0f0f0f] dark:text-[#f1f1f1]">
                    ¿Te gusta PSMTube?
                  </p>
                  <p className="text-xs text-neutral-600 dark:text-[#aaaaaa]">
                    Compártela en TikTok, Facebook, WhatsApp o copia el enlace.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareAppModalOpen(true)}
                className="h-10 px-5 rounded-full bg-[#ff0033] text-white text-sm font-semibold hover:bg-[#e6002e] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>Compartir app</span>
              </button>
            </footer>
          )}
        </main>
      </div>

      {/* Floating Mini-Player when browsing away from active video */}
      {miniVideo && view !== 'watch' && (
        <MiniPlayer
          video={miniVideo}
          settings={library.settings}
          onExpand={() => handlePlayVideo(miniVideo)}
          onClose={() => setMiniVideo(null)}
        />
      )}

      {/* Modals */}
      <PasteUrlModal
        open={pasteModalOpen}
        onClose={() => setPasteModalOpen(false)}
        onPlayVideoId={handlePlayVideoId}
      />

      <PlaylistPickerModal
        open={playlistPickerOpen}
        video={playlistPickerVideo}
        playlists={library.playlists}
        watchLaterVideos={library.watchLater}
        onClose={() => setPlaylistPickerOpen(false)}
        onToggleVideo={(plId, vid) => {
          const added = library.toggleVideoInPlaylist(plId, vid);
          showToast(added ? 'Guardado en la lista' : 'Quitado de la lista');
        }}
        onCreatePlaylist={(name, initialVideos) => {
          const created = library.createPlaylist(name, initialVideos);
          if (created) {
            showToast(`Lista "${created.name}" creada (${created.videos.length})`);
          }
          return created;
        }}
      />

      <SettingsModal
        open={settingsModalOpen}
        settings={library.settings}
        historyCount={library.history.length}
        onClose={() => setSettingsModalOpen(false)}
        onUpdateSettings={library.updateSettings}
        onClearHistory={library.clearHistory}
        onExportJson={library.exportLibraryJson}
        onImportJson={library.importLibraryJson}
      />

      <AccountModal
        open={accountModalOpen}
        activeEmail={library.activeEmail}
        profiles={library.profiles}
        onClose={() => setAccountModalOpen(false)}
        onSignIn={library.signInWithEmail}
        onSignOut={library.signOut}
      />

      <DonationsModal
        open={donationsModalOpen}
        onClose={() => setDonationsModalOpen(false)}
      />

      <ShareAppModal
        open={shareAppModalOpen}
        onClose={() => setShareAppModalOpen(false)}
      />

      <ChatDrawer
        open={chatOpen}
        activeEmail={library.activeEmail}
        currentUser={chat.currentUser}
        users={chat.users}
        messages={chat.messages}
        onlineUserIds={chat.onlineUserIds}
        error={chat.error}
        sending={chat.sending}
        isOwnerAccount={chat.isOwnerAccount}
        adminConfigured={chat.adminConfigured}
        isAdminAuthenticated={chat.isAdminAuthenticated}
        adminBusy={chat.adminBusy}
        adminError={chat.adminError}
        onClose={() => setChatOpen(false)}
        onSendMessage={chat.sendMessage}
        onSignIn={library.signInWithEmail}
        onRegisterEmail={chat.registerEmail}
        onUpdateName={chat.updateDisplayName}
        onClearError={chat.clearError}
        onClearAdminError={chat.clearAdminError}
        onClaimAdminPassword={chat.claimAdminPassword}
        onLoginAdmin={chat.loginAdmin}
        onLogoutAdmin={chat.logoutAdmin}
        onDeleteMessage={chat.deleteMessage}
        onClearAllMessages={chat.clearAllMessages}
      />

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] text-xs font-semibold shadow-xl whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}

      <PWAInstallBanner hasMiniPlayer={Boolean(miniVideo && view !== 'watch')} />
      <OfflineIndicator />
    </div>
  );
}
