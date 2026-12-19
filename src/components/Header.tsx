import { FormEvent, useRef, useState } from 'react';
import {
  Heart,
  Link2,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Settings,
  Share2,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { extractYouTubeVideoId, getAvatarColor, getChannelInitials } from '../utils/youtube';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  searchQuery: string;
  theme: 'dark' | 'light';
  activeEmail: string | null;
  chatUnreadCount: number;
  onSearchChange: (val: string) => void;
  onSearchSubmit: (query: string) => void;
  onMenuClick: () => void;
  onLogoClick: () => void;
  onToggleTheme: () => void;
  onOpenPasteModal: () => void;
  onOpenSettings: () => void;
  onOpenAccount: () => void;
  onOpenDonations: () => void;
  onOpenChat: () => void;
  onOpenShareApp: () => void;
}

export function Header({
  searchQuery,
  theme,
  activeEmail,
  chatUnreadCount,
  onSearchChange,
  onSearchSubmit,
  onMenuClick,
  onLogoClick,
  onToggleTheme,
  onOpenPasteModal,
  onOpenSettings,
  onOpenAccount,
  onOpenDonations,
  onOpenChat,
  onOpenShareApp,
}: HeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const isUrlInInput = Boolean(extractYouTubeVideoId(searchQuery));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    onSearchSubmit(trimmed);
    setMobileSearchOpen(false);
    inputRef.current?.blur();
  };

  return (
    <header className="sticky top-0 z-40 h-14 px-1.5 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-4 bg-white/95 dark:bg-[#0f0f0f]/95 backdrop-blur-md border-b border-black/[0.06] dark:border-white/[0.08]">
      {/* Left: Menu + PSMTube Brand + Donar button right beside it (visible on iOS, Android, and PC) */}
      <div
        className={`flex items-center gap-1 sm:gap-2.5 flex-1 sm:flex-initial min-w-0 ${
          mobileSearchOpen ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Alternar menú lateral"
          className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff0033] rounded-md px-0.5 py-1"
          aria-label="PSMTube inicio"
        >
          <svg
            viewBox="0 0 28 20"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-[22px] h-[16px] sm:w-[26px] sm:h-[19px] shrink-0"
            aria-hidden="true"
          >
            <rect width="28" height="20" rx="5.5" fill="#ff0033" />
            <path d="M11.5 6L18.5 10L11.5 14V6Z" fill="#ffffff" />
          </svg>
          <span className="font-display text-[13px] sm:text-[18px] font-bold tracking-[-0.03em] text-[#0f0f0f] dark:text-[#f1f1f1]">
            PSMTube
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenDonations}
          aria-label="Donar al creador"
          className="donate-highlight flex-1 sm:flex-initial justify-center items-center h-9 sm:h-10 px-2 sm:px-6 rounded-full flex gap-1 sm:gap-2 text-[12px] sm:text-sm font-extrabold tracking-normal sm:tracking-wide whitespace-nowrap overflow-hidden cursor-pointer ml-0.5 sm:ml-1 hover:brightness-110 transition-transform active:scale-95 min-w-0"
        >
          <Heart className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5 shrink-0 fill-current" />
          <span className="leading-none">Donar</span>
        </button>
      </div>

      {/* Center: Search bar */}
      <form
        onSubmit={handleSubmit}
        className={`${
          mobileSearchOpen ? 'flex w-full' : 'hidden sm:flex'
        } items-center flex-1 max-w-[540px] mx-auto`}
      >
        {mobileSearchOpen && (
          <button
            type="button"
            onClick={() => setMobileSearchOpen(false)}
            aria-label="Cerrar búsqueda"
            className="sm:hidden w-9 h-9 mr-1 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.1] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="flex items-center w-full h-10 rounded-full border border-neutral-300 dark:border-[#303030] bg-neutral-50 dark:bg-[#121212] focus-within:border-blue-500 dark:focus-within:border-[#3ea6ff] overflow-hidden transition-colors">
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar videos o pegar enlace..."
            className="flex-1 min-w-0 h-full pl-4 pr-2 bg-transparent text-[14px] sm:text-[15px] text-[#0f0f0f] dark:text-[#f1f1f1] placeholder:text-neutral-500 dark:placeholder:text-[#888888] focus:outline-none"
          />

          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                inputRef.current?.focus();
              }}
              aria-label="Limpiar búsqueda"
              className="w-8 h-8 mr-0.5 rounded-full flex items-center justify-center text-neutral-500 hover:text-[#0f0f0f] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="submit"
            aria-label={isUrlInInput ? 'Reproducir enlace' : 'Buscar'}
            className={`h-full px-4 border-l border-neutral-300 dark:border-[#303030] flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer ${
              isUrlInInput
                ? 'bg-[#ff0033] text-white hover:bg-[#e6002e]'
                : 'bg-neutral-100 dark:bg-[#222222] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#2f2f2f]'
            }`}
          >
            {isUrlInInput ? (
              <span className="text-xs font-semibold whitespace-nowrap">Ver</span>
            ) : (
              <Search className="w-4.5 h-4.5" />
            )}
          </button>
        </div>
      </form>

      {/* Right: Search (mobile), Chat, Share App, Paste Link, Install, Theme, Settings, Account */}
      <div
        className={`flex items-center gap-0.5 sm:gap-1.5 shrink-0 ${
          mobileSearchOpen ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setMobileSearchOpen(true);
            setTimeout(() => inputRef.current?.focus(), 60);
          }}
          aria-label="Abrir búsqueda"
          className="sm:hidden w-8 h-8 rounded-full flex items-center justify-center text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] cursor-pointer shrink-0"
        >
          <Search className="w-4.5 h-4.5" />
        </button>

        {/* Community Chat button (always visible on iOS, Android, and PC) */}
        <button
          type="button"
          onClick={onOpenChat}
          aria-label="Abrir chat comunitario"
          className="relative w-8 h-8 md:w-auto md:h-9 md:px-3 rounded-full flex items-center justify-center gap-1.5 text-xs font-semibold bg-neutral-100 dark:bg-[#222222] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#303030] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline">Chat</span>
          {chatUnreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ff0033] text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
              {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
            </span>
          )}
        </button>

        {/* Share App button right beside Chat */}
        <button
          type="button"
          onClick={onOpenShareApp}
          aria-label="Compartir aplicación"
          title="Compartir aplicación"
          className="w-8 h-8 md:w-auto md:h-9 md:px-3 rounded-full flex items-center justify-center gap-1.5 text-xs font-semibold bg-[#ff0033]/12 text-[#ff0033] hover:bg-[#ff0033]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Share2 className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline xl:hidden">Compartir</span>
          <span className="hidden xl:inline">Compartir app</span>
        </button>

        <button
          type="button"
          onClick={onOpenPasteModal}
          aria-label="Pegar enlace de YouTube"
          className="hidden lg:flex h-9 px-3 rounded-full items-center gap-1.5 text-xs font-medium bg-neutral-100 dark:bg-[#222222] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#303030] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">Enlace</span>
        </button>

        <div className="hidden md:flex">
          <PWAInstallButton compact />
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Ajustes de reproducción"
          className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
        >
          <Settings className="w-4.5 h-4.5" />
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          aria-label={activeEmail ? `Cuenta ${activeEmail}` : 'Acceder con correo'}
          title={activeEmail || 'Acceder con correo'}
          className={
            activeEmail
              ? 'w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-white font-display font-bold text-xs shrink-0 cursor-pointer hover:opacity-90 transition-opacity'
              : 'w-8 h-8 sm:w-auto sm:h-9 sm:px-3 rounded-full flex items-center justify-center gap-1.5 text-xs font-semibold border border-neutral-300 dark:border-[#383838] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-100 dark:hover:bg-[#222222] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
          }
          style={activeEmail ? { backgroundColor: getAvatarColor(activeEmail) } : undefined}
        >
          {activeEmail ? (
            getChannelInitials(activeEmail.split('@')[0])
          ) : (
            <>
              <UserRound className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Acceder</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
