import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ListPlus,
  MoreVertical,
  Play,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { VideoItem } from '../types/video';
import { ChannelAvatar } from './ChannelAvatar';
import { getYouTubeWatchUrl } from '../utils/youtube';

interface VideoCardProps {
  video: VideoItem;
  layout?: 'grid' | 'row' | 'compact';
  isWatchLater: boolean;
  isLiked: boolean;
  onPlay: (video: VideoItem) => void;
  onToggleWatchLater: (video: VideoItem) => void;
  onToggleLiked: (video: VideoItem) => void;
  onOpenPlaylistPicker: (video: VideoItem) => void;
  onSearchChannel?: (channelName: string) => void;
  onRemove?: (videoId: string) => void;
  removeLabel?: string;
}

export function VideoCard({
  video,
  layout = 'grid',
  isWatchLater,
  isLiked,
  onPlay,
  onToggleWatchLater,
  onToggleLiked,
  onOpenPlaylistPicker,
  onSearchChannel,
  onRemove,
  removeLabel = 'Quitar',
}: VideoCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(getYouTubeWatchUrl(video.id));
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setMenuOpen(false);
      }, 900);
    } catch {
      setMenuOpen(false);
    }
  };

  const thumb = (sizeClass: string) => (
    <div
      className={`relative aspect-video overflow-hidden bg-neutral-200 dark:bg-[#1e1e1e] shrink-0 ${sizeClass}`}
    >
      {!imgFailed ? (
        <img
          src={video.thumbnail || `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
          alt={video.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-neutral-800 to-neutral-900 text-neutral-400">
          <Play className="w-7 h-7" />
          <span className="text-[11px] font-medium px-3 text-center line-clamp-1">
            {video.channelName}
          </span>
        </div>
      )}

      {video.duration && (
        <span
          className={`absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-[5px] text-[11px] leading-none font-mono font-medium tabular-nums tracking-tight ${
            video.isLive
              ? 'bg-[#ff0033] text-white'
              : 'bg-black/80 text-white'
          }`}
        >
          {video.duration}
        </span>
      )}

      {layout !== 'compact' && (
        <div
          className={`absolute top-2 right-2 flex flex-col gap-1.5 transition-opacity duration-150 ${
            isWatchLater || isLiked ? 'opacity-100' : 'opacity-90 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchLater(video);
            }}
            aria-label={isWatchLater ? 'Quitar de Ver más tarde' : 'Guardar en Ver más tarde'}
            title={isWatchLater ? 'Guardado en Ver más tarde' : 'Ver más tarde'}
            className={`w-8 h-8 rounded-lg flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer ${
              isWatchLater
                ? 'bg-[#ff0033] text-white'
                : 'bg-black/75 text-white hover:bg-black/90'
            }`}
          >
            {isWatchLater ? <Check className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLiked(video);
            }}
            aria-label={isLiked ? 'Quitar Me gusta' : 'Me gusta'}
            title={isLiked ? 'En Me gusta' : 'Me gusta'}
            className={`w-8 h-8 rounded-lg flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer ${
              isLiked
                ? 'bg-[#ff0033] text-white'
                : 'bg-black/75 text-white hover:bg-black/90'
            }`}
          >
            <ThumbsUp className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
          </button>
        </div>
      )}
    </div>
  );

  const actionMenu = (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((prev) => !prev);
        }}
        aria-label="Más opciones"
        className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500 hover:text-[#0f0f0f] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.1] opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {menuOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-9 z-30 w-52 rounded-xl bg-white dark:bg-[#282828] border border-black/[0.08] dark:border-white/[0.1] py-1.5 shadow-xl text-sm text-[#0f0f0f] dark:text-[#f1f1f1]"
        >
          <button
            type="button"
            onClick={() => {
              onToggleWatchLater(video);
              setMenuOpen(false);
            }}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-neutral-100 dark:hover:bg-[#383838] cursor-pointer text-left"
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {isWatchLater ? 'Quitar de más tarde' : 'Ver más tarde'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleLiked(video);
              setMenuOpen(false);
            }}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-neutral-100 dark:hover:bg-[#383838] cursor-pointer text-left"
          >
            <ThumbsUp className="w-4 h-4 shrink-0" />
            <span className="truncate">{isLiked ? 'Quitar Me gusta' : 'Me gusta'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenPlaylistPicker(video);
              setMenuOpen(false);
            }}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-neutral-100 dark:hover:bg-[#383838] cursor-pointer text-left"
          >
            <ListPlus className="w-4 h-4 shrink-0" />
            <span className="truncate">Guardar en lista</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-neutral-100 dark:hover:bg-[#383838] cursor-pointer text-left"
          >
            {copied ? (
              <Check className="w-4 h-4 shrink-0 text-emerald-500" />
            ) : (
              <Copy className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate">{copied ? 'Enlace copiado' : 'Copiar enlace'}</span>
          </button>
          {onRemove && (
            <>
              <div className="my-1 border-t border-black/[0.08] dark:border-white/[0.08]" />
              <button
                type="button"
                onClick={() => {
                  onRemove(video.id);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 flex items-center gap-3 text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer text-left"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span className="truncate">{removeLabel}</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  const metaLine = [video.views, video.published].filter(Boolean).join(' · ');

  if (layout === 'compact') {
    return (
      <article
        onClick={() => onPlay(video)}
        className="group flex gap-2.5 cursor-pointer rounded-lg p-1 -m-1 hover:bg-neutral-100/70 dark:hover:bg-white/[0.04] transition-colors"
      >
        {thumb('w-[168px] rounded-lg')}
        <div className="flex-1 min-w-0 flex flex-col justify-start py-0.5">
          <h3 className="text-[13px] leading-[1.35] font-semibold text-[#0f0f0f] dark:text-[#f1f1f1] line-clamp-2 mb-1">
            {video.title}
          </h3>
          <p className="text-[12px] text-neutral-600 dark:text-[#aaaaaa] truncate">
            {video.channelName}
          </p>
          {metaLine && (
            <p className="text-[12px] text-neutral-500 dark:text-[#999999] truncate tabular-nums">
              {metaLine}
            </p>
          )}
        </div>
        {actionMenu}
      </article>
    );
  }

  if (layout === 'row') {
    return (
      <article
        onClick={() => onPlay(video)}
        className="group flex flex-col sm:flex-row gap-3 sm:gap-4 cursor-pointer rounded-xl p-1.5 -m-1.5 hover:bg-neutral-100/60 dark:hover:bg-white/[0.03] transition-colors"
      >
        {thumb('w-full sm:w-[300px] md:w-[360px] rounded-xl')}
        <div className="flex-1 min-w-0 flex justify-between gap-2 py-0.5">
          <div className="min-w-0 space-y-1.5">
            <h3 className="font-display text-[17px] leading-[1.35] font-semibold text-[#0f0f0f] dark:text-[#f1f1f1] line-clamp-2">
              {video.title}
            </h3>
            {metaLine && (
              <p className="text-[13px] text-neutral-600 dark:text-[#aaaaaa] tabular-nums">
                {metaLine}
              </p>
            )}
            <div className="flex items-center gap-2 py-1">
              <ChannelAvatar name={video.channelName} src={video.channelAvatar} size="sm" />
              <button
                type="button"
                onClick={(e) => {
                  if (onSearchChannel) {
                    e.stopPropagation();
                    onSearchChannel(video.channelName);
                  }
                }}
                className="text-[13px] text-neutral-700 dark:text-[#bcbcbc] hover:text-[#0f0f0f] dark:hover:text-white truncate cursor-pointer"
              >
                {video.channelName}
              </button>
            </div>
            {video.description && (
              <p className="text-[13px] leading-relaxed text-neutral-600 dark:text-[#999999] line-clamp-2">
                {video.description}
              </p>
            )}
          </div>
          {actionMenu}
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={() => onPlay(video)}
      className="group flex flex-col cursor-pointer"
    >
      {thumb('w-full rounded-xl')}
      <div className="flex items-start gap-3 pt-3">
        <button
          type="button"
          onClick={(e) => {
            if (onSearchChannel) {
              e.stopPropagation();
              onSearchChannel(video.channelName);
            }
          }}
          className="shrink-0 mt-0.5 cursor-pointer"
          aria-label={`Ver videos de ${video.channelName}`}
        >
          <ChannelAvatar name={video.channelName} src={video.channelAvatar} size="md" />
        </button>

        <div className="flex-1 min-w-0">
          <h3 className="font-display text-[15px] leading-[1.35] font-semibold text-[#0f0f0f] dark:text-[#f1f1f1] line-clamp-2 mb-1">
            {video.title}
          </h3>
          <button
            type="button"
            onClick={(e) => {
              if (onSearchChannel) {
                e.stopPropagation();
                onSearchChannel(video.channelName);
              }
            }}
            className="text-[13px] text-neutral-600 dark:text-[#aaaaaa] hover:text-[#0f0f0f] dark:hover:text-white truncate block max-w-full cursor-pointer text-left"
          >
            {video.channelName}
          </button>
          {metaLine && (
            <p className="text-[13px] text-neutral-500 dark:text-[#999999] truncate tabular-nums">
              {metaLine}
            </p>
          )}
        </div>

        {actionMenu}
      </div>
    </article>
  );
}
