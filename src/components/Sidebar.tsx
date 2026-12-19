import {
  Clock,
  Compass,
  Cpu,
  Film,
  Flame,
  Gamepad2,
  Heart,
  History,
  Home,
  ListVideo,
  MessageSquare,
  Mic,
  Music2,
  Newspaper,
  Plus,
  Settings,
  Share2,
  ThumbsUp,
  Trophy,
  Tv2,
  Utensils,
  Code2,
  FlaskConical,
  X,
} from 'lucide-react';
import { AppView, ChannelSubscription, UserPlaylist } from '../types/video';
import { ChannelAvatar } from './ChannelAvatar';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  expanded: boolean;
  mobileOpen: boolean;
  activeView: AppView;
  activeCategory: string;
  activePlaylistId: string | null;
  subscriptions: ChannelSubscription[];
  playlists: UserPlaylist[];
  historyCount: number;
  watchLaterCount: number;
  likedCount: number;
  onCloseMobile: () => void;
  onNavigate: (view: AppView, opts?: { category?: string; playlistId?: string }) => void;
  onSearchChannel: (channelName: string) => void;
  onCreatePlaylist: () => void;
  onOpenSettings: () => void;
  onOpenDonations: () => void;
  onOpenChat: () => void;
  onOpenShareApp: () => void;
}

const EXPLORE_ITEMS = [
  { id: 'musica', label: 'Música', icon: Music2 },
  { id: 'tecnologia', label: 'Tecnología', icon: Cpu },
  { id: 'juegos', label: 'Videojuegos', icon: Gamepad2 },
  { id: 'ciencia', label: 'Ciencia', icon: FlaskConical },
  { id: 'documentales', label: 'Documentales', icon: Compass },
  { id: 'noticias', label: 'Noticias', icon: Newspaper },
  { id: 'deportes', label: 'Deportes', icon: Trophy },
  { id: 'cine', label: 'Cine', icon: Film },
  { id: 'podcast', label: 'Podcast', icon: Mic },
  { id: 'cocina', label: 'Cocina', icon: Utensils },
  { id: 'programacion', label: 'Programación', icon: Code2 },
];

export function Sidebar({
  expanded,
  mobileOpen,
  activeView,
  activeCategory,
  activePlaylistId,
  subscriptions,
  playlists,
  historyCount,
  watchLaterCount,
  likedCount,
  onCloseMobile,
  onNavigate,
  onSearchChannel,
  onCreatePlaylist,
  onOpenSettings,
  onOpenDonations,
  onOpenChat,
  onOpenShareApp,
}: SidebarProps) {
  const navBtnClass = (isActive: boolean) =>
    `w-full flex items-center gap-4 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap ${
      isActive
        ? 'bg-neutral-200/80 dark:bg-[#272727] font-semibold text-[#0f0f0f] dark:text-[#f1f1f1]'
        : 'text-neutral-700 dark:text-[#e5e5e5] hover:bg-neutral-100 dark:hover:bg-[#212121]'
    }`;

  const railBtnClass = (isActive: boolean) =>
    `w-full flex flex-col items-center justify-center gap-1 py-3 px-1 rounded-xl text-[10px] leading-tight transition-colors cursor-pointer ${
      isActive
        ? 'bg-neutral-200/70 dark:bg-[#272727] font-semibold text-[#0f0f0f] dark:text-[#f1f1f1]'
        : 'text-neutral-700 dark:text-[#d4d4d4] hover:bg-neutral-100 dark:hover:bg-[#212121]'
    }`;

  const renderExpandedContent = () => (
    <div className="flex flex-col h-full overflow-y-auto px-3 py-3 space-y-4">
      <div className="space-y-0.5">
        <button
          type="button"
          onClick={() => {
            onNavigate('home', { category: 'todo' });
            onCloseMobile();
          }}
          className={navBtnClass(activeView === 'home' && activeCategory === 'todo')}
        >
          <Home className="w-5 h-5 shrink-0" />
          <span className="truncate">Inicio</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onNavigate('trending');
            onCloseMobile();
          }}
          className={navBtnClass(activeView === 'trending')}
        >
          <Flame className="w-5 h-5 shrink-0" />
          <span className="truncate">Tendencias</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onNavigate('subscriptions');
            onCloseMobile();
          }}
          className={navBtnClass(activeView === 'subscriptions')}
        >
          <Tv2 className="w-5 h-5 shrink-0" />
          <span className="truncate">Suscripciones</span>
        </button>
      </div>

      <div className="border-t border-black/[0.08] dark:border-white/[0.1]" />

      <div className="space-y-0.5">
        <p className="px-3 pb-1 text-sm font-display font-semibold text-[#0f0f0f] dark:text-[#f1f1f1]">
          Tú
        </p>
        <button
          type="button"
          onClick={() => {
            onNavigate('history');
            onCloseMobile();
          }}
          className={navBtnClass(activeView === 'history')}
        >
          <History className="w-5 h-5 shrink-0" />
          <span className="truncate flex-1 text-left">Historial</span>
          {historyCount > 0 && (
            <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-[#999999]">
              {historyCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            onNavigate('watchLater');
            onCloseMobile();
          }}
          className={navBtnClass(activeView === 'watchLater')}
        >
          <Clock className="w-5 h-5 shrink-0" />
          <span className="truncate flex-1 text-left">Ver más tarde</span>
          {watchLaterCount > 0 && (
            <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-[#999999]">
              {watchLaterCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            onNavigate('liked');
            onCloseMobile();
          }}
          className={navBtnClass(activeView === 'liked')}
        >
          <ThumbsUp className="w-5 h-5 shrink-0" />
          <span className="truncate flex-1 text-left">Me gusta</span>
          {likedCount > 0 && (
            <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-[#999999]">
              {likedCount}
            </span>
          )}
        </button>
      </div>

      <div className="border-t border-black/[0.08] dark:border-white/[0.1]" />

      <div className="space-y-0.5">
        <div className="flex items-center justify-between px-3 pb-1">
          <p className="text-sm font-display font-semibold text-[#0f0f0f] dark:text-[#f1f1f1]">
            Mis listas
          </p>
          <button
            type="button"
            onClick={onCreatePlaylist}
            aria-label="Crear nueva lista"
            className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#272727] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onCreatePlaylist();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-4 px-3 py-2 rounded-xl text-sm font-medium text-neutral-700 dark:text-[#e5e5e5] bg-neutral-100/80 dark:bg-[#1f1f1f] hover:bg-neutral-200/80 dark:hover:bg-[#2b2b2b] transition-colors cursor-pointer whitespace-nowrap mb-1"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span className="truncate">Crear lista</span>
        </button>

        {playlists.length === 0 ? (
          <p className="px-3 py-1 text-xs text-neutral-500 dark:text-[#888888]">
            Guarda aquí tus listas de videos para ver más tarde.
          </p>
        ) : (
          playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => {
                onNavigate('playlist', { playlistId: pl.id });
                onCloseMobile();
              }}
              className={navBtnClass(activeView === 'playlist' && activePlaylistId === pl.id)}
            >
              <ListVideo className="w-5 h-5 shrink-0" />
              <span className="truncate flex-1 text-left">{pl.name}</span>
              <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-[#888888]">
                {pl.videos.length}
              </span>
            </button>
          ))
        )}
      </div>

      {subscriptions.length > 0 && (
        <>
          <div className="border-t border-black/[0.08] dark:border-white/[0.1]" />
          <div className="space-y-0.5">
            <p className="px-3 pb-1 text-sm font-display font-semibold text-[#0f0f0f] dark:text-[#f1f1f1]">
              Canales
            </p>
            {subscriptions.slice(0, 12).map((sub) => (
              <button
                key={sub.channelId}
                type="button"
                onClick={() => {
                  onSearchChannel(sub.channelName);
                  onCloseMobile();
                }}
                className={navBtnClass(false)}
              >
                <ChannelAvatar name={sub.channelName} src={sub.channelAvatar} size="sm" />
                <span className="truncate text-left">{sub.channelName}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="border-t border-black/[0.08] dark:border-white/[0.1]" />

      <div className="space-y-0.5">
        <p className="px-3 pb-1 text-sm font-display font-semibold text-[#0f0f0f] dark:text-[#f1f1f1]">
          Explorar
        </p>
        {EXPLORE_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              onNavigate('home', { category: id });
              onCloseMobile();
            }}
            className={navBtnClass(activeView === 'home' && activeCategory === id)}
          >
            <Icon className="w-5 h-5 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <div className="border-t border-black/[0.08] dark:border-white/[0.1]" />

      <div className="space-y-0.5 pb-4">
        <button
          type="button"
          onClick={() => {
            onOpenChat();
            onCloseMobile();
          }}
          className={navBtnClass(false)}
        >
          <MessageSquare className="w-5 h-5 shrink-0" />
          <span className="truncate">Chat comunitario</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenShareApp();
            onCloseMobile();
          }}
          className={navBtnClass(false)}
        >
          <Share2 className="w-5 h-5 shrink-0" />
          <span className="truncate">Compartir aplicación</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenDonations();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-4 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#ff0033] hover:bg-[#ff0033]/10 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Heart className="w-5 h-5 shrink-0 fill-current" />
          <span className="truncate">Donaciones al creador</span>
        </button>
        <PWAInstallButton />
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className={navBtnClass(false)}
        >
          <Settings className="w-5 h-5 shrink-0" />
          <span className="truncate">Ajustes</span>
        </button>
        <p className="px-3 pt-2 text-[11px] leading-relaxed text-neutral-500 dark:text-[#777777]">
          Reproducción mediante modo de privacidad mejorada. Tus perfiles, listas e historial se guardan en este navegador.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] bg-white dark:bg-[#0f0f0f] transition-[width] duration-200 ${
          expanded ? 'w-[240px]' : 'w-[74px]'
        }`}
      >
        {expanded ? (
          renderExpandedContent()
        ) : (
          <div className="flex flex-col items-center gap-1 px-1.5 py-3">
            <button
              type="button"
              onClick={() => onNavigate('home', { category: 'todo' })}
              className={railBtnClass(activeView === 'home')}
            >
              <Home className="w-5 h-5" />
              <span>Inicio</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('trending')}
              className={railBtnClass(activeView === 'trending')}
            >
              <Flame className="w-5 h-5" />
              <span>Tendencias</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className={railBtnClass(activeView === 'subscriptions')}
            >
              <Tv2 className="w-5 h-5" />
              <span>Canales</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className={railBtnClass(activeView === 'history')}
            >
              <History className="w-5 h-5" />
              <span>Historial</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('watchLater')}
              className={railBtnClass(activeView === 'watchLater')}
            >
              <Clock className="w-5 h-5" />
              <span>Tarde</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('liked')}
              className={railBtnClass(activeView === 'liked')}
            >
              <ThumbsUp className="w-5 h-5" />
              <span>Favoritos</span>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile / Overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[260px] max-w-[82vw] h-full bg-white dark:bg-[#0f0f0f] flex flex-col border-r border-black/[0.08] dark:border-white/[0.1]">
            <div className="h-14 px-4 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08]">
              <span className="flex items-center gap-1.5">
                <svg width="24" height="18" viewBox="0 0 28 20" fill="none" aria-hidden="true">
                  <rect width="28" height="20" rx="5.5" fill="#ff0033" />
                  <path d="M11.5 6L18.5 10L11.5 14V6Z" fill="#ffffff" />
                </svg>
                <span className="font-display text-lg font-bold tracking-[-0.03em]">PSMTube</span>
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Cerrar menú"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#272727] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{renderExpandedContent()}</div>
          </aside>
        </div>
      )}
    </>
  );
}
