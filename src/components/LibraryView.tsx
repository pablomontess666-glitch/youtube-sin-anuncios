import { useState } from 'react';
import { ListPlus, Play, Trash2, Pencil, Check, X } from 'lucide-react';
import { ChannelSubscription, UserPlaylist, VideoItem } from '../types/video';
import { VideoCard } from './VideoCard';
import { ChannelAvatar } from './ChannelAvatar';

interface LibraryViewProps {
  title: string;
  subtitle: string;
  videos: VideoItem[];
  emptyMessage: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  playlist?: UserPlaylist;
  isWatchLater: (id: string) => boolean;
  isLiked: (id: string) => boolean;
  onPlay: (video: VideoItem, queue?: VideoItem[]) => void;
  onToggleWatchLater: (video: VideoItem) => void;
  onToggleLiked: (video: VideoItem) => void;
  onOpenPlaylistPicker: (video: VideoItem) => void;
  onSearchChannel: (name: string) => void;
  onRemoveVideo?: (videoId: string) => void;
  removeLabel?: string;
  onClearAll?: () => void;
  onSaveAsPlaylist?: () => void;
  onRenamePlaylist?: (playlistId: string, name: string) => void;
  onDeletePlaylist?: (playlistId: string) => void;
}

export function LibraryView({
  title,
  subtitle,
  videos,
  emptyMessage,
  emptyActionLabel = 'Explorar videos',
  onEmptyAction,
  playlist,
  isWatchLater,
  isLiked,
  onPlay,
  onToggleWatchLater,
  onToggleLiked,
  onOpenPlaylistPicker,
  onSearchChannel,
  onRemoveVideo,
  removeLabel,
  onClearAll,
  onSaveAsPlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
}: LibraryViewProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(playlist?.name || '');

  const handleSaveRename = () => {
    if (playlist && onRenamePlaylist && draftName.trim()) {
      onRenamePlaylist(playlist.id, draftName.trim());
    }
    setEditing(false);
  };

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-black/[0.08] dark:border-white/[0.08]">
        <div className="space-y-1 min-w-0">
          {editing && playlist ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveRename();
                  if (e.key === 'Escape') setEditing(false);
                }}
                className="font-display text-2xl font-bold bg-transparent border-b-2 border-[#ff0033] focus:outline-none px-1"
              />
              <button
                type="button"
                onClick={handleSaveRename}
                aria-label="Guardar nombre"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-neutral-200 dark:hover:bg-[#272727] cursor-pointer"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label="Cancelar"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-neutral-200 dark:hover:bg-[#272727] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0f0f0f] dark:text-[#f1f1f1] truncate">
              {title}
            </h1>
          )}
          <p className="text-sm text-neutral-600 dark:text-[#aaaaaa] tabular-nums">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {videos.length > 0 && (
            <button
              type="button"
              onClick={() => onPlay(videos[0], videos)}
              className="h-9 px-4 rounded-full bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] text-sm font-semibold flex items-center gap-2 hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Reproducir todo
            </button>
          )}
          {videos.length > 0 && onSaveAsPlaylist && (
            <button
              type="button"
              onClick={onSaveAsPlaylist}
              className="h-9 px-3.5 rounded-full bg-neutral-100 dark:bg-[#272727] hover:bg-neutral-200 dark:hover:bg-[#383838] text-sm font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ListPlus className="w-4 h-4" />
              Guardar en lista
            </button>
          )}
          {playlist && onRenamePlaylist && !editing && (
            <button
              type="button"
              onClick={() => {
                setDraftName(playlist.name);
                setEditing(true);
              }}
              className="h-9 px-3.5 rounded-full bg-neutral-100 dark:bg-[#272727] hover:bg-neutral-200 dark:hover:bg-[#383838] text-sm font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              Renombrar
            </button>
          )}
          {playlist && onDeletePlaylist && (
            <button
              type="button"
              onClick={() => onDeletePlaylist(playlist.id)}
              className="h-9 px-3.5 rounded-full text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/20 text-sm font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Eliminar
            </button>
          )}
          {!playlist && onClearAll && videos.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="h-9 px-3.5 rounded-full bg-neutral-100 dark:bg-[#272727] hover:bg-neutral-200 dark:hover:bg-[#383838] text-sm font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpiar todo
            </button>
          )}
        </div>
      </div>

      {videos.length === 0 ? (
        <div className="py-16 text-center space-y-4">
          <p className="text-base text-neutral-600 dark:text-[#aaaaaa] max-w-md mx-auto">
            {emptyMessage}
          </p>
          {onEmptyAction && (
            <button
              type="button"
              onClick={onEmptyAction}
              className="px-5 py-2.5 rounded-full bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] text-sm font-semibold hover:opacity-90 cursor-pointer"
            >
              {emptyActionLabel}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {videos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              layout="row"
              isWatchLater={isWatchLater(video.id)}
              isLiked={isLiked(video.id)}
              onPlay={(v) => onPlay(v, videos)}
              onToggleWatchLater={onToggleWatchLater}
              onToggleLiked={onToggleLiked}
              onOpenPlaylistPicker={onOpenPlaylistPicker}
              onSearchChannel={onSearchChannel}
              onRemove={onRemoveVideo}
              removeLabel={removeLabel}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface SubscriptionsViewProps {
  subscriptions: ChannelSubscription[];
  onSearchChannel: (name: string) => void;
  onUnsubscribe: (sub: ChannelSubscription) => void;
  onExplore: () => void;
}

export function SubscriptionsView({
  subscriptions,
  onSearchChannel,
  onUnsubscribe,
  onExplore,
}: SubscriptionsViewProps) {
  return (
    <div className="max-w-5xl mx-auto py-4 space-y-6">
      <div className="pb-4 border-b border-black/[0.08] dark:border-white/[0.08]">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          Suscripciones
        </h1>
        <p className="text-sm text-neutral-600 dark:text-[#aaaaaa] mt-1 tabular-nums">
          {subscriptions.length}{' '}
          {subscriptions.length === 1 ? 'canal guardado' : 'canales guardados'} en este navegador
        </p>
      </div>

      {subscriptions.length === 0 ? (
        <div className="py-16 text-center space-y-4">
          <p className="text-base text-neutral-600 dark:text-[#aaaaaa] max-w-md mx-auto">
            Aún no te has suscrito a ningún canal. Abre cualquier video y pulsa Suscribirse para tenerlo siempre a mano.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="px-5 py-2.5 rounded-full bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] text-sm font-semibold hover:opacity-90 cursor-pointer"
          >
            Explorar videos
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {subscriptions.map((sub) => (
            <div
              key={sub.channelId}
              className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-neutral-100/80 dark:bg-[#1a1a1a]"
            >
              <button
                type="button"
                onClick={() => onSearchChannel(sub.channelName)}
                className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
              >
                <ChannelAvatar name={sub.channelName} src={sub.channelAvatar} size="lg" />
                <div className="min-w-0">
                  <p className="font-display font-semibold text-sm truncate group-hover:underline">
                    {sub.channelName}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-[#999999]">Ver videos</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onUnsubscribe(sub)}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-neutral-200 dark:bg-[#2c2c2c] hover:bg-neutral-300 dark:hover:bg-[#3a3a3a] shrink-0 cursor-pointer"
              >
                Suscrito
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
