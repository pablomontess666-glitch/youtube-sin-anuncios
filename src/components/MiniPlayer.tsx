import { Maximize2, X } from 'lucide-react';
import { PlayerSettings, VideoItem } from '../types/video';
import { buildEmbedUrl } from '../utils/youtube';

interface MiniPlayerProps {
  video: VideoItem;
  settings: PlayerSettings;
  onExpand: () => void;
  onClose: () => void;
}

export function MiniPlayer({ video, settings, onExpand, onClose }: MiniPlayerProps) {
  const src = buildEmbedUrl(video.id, {
    autoplay: true,
    useNoCookie: settings.useNoCookie,
    disableAnnotations: settings.disableAnnotations,
  });

  return (
    <div className="hidden sm:block fixed bottom-4 right-4 z-40 w-[340px] rounded-2xl overflow-hidden bg-white dark:bg-[#1a1a1a] border border-black/[0.1] dark:border-white/[0.12] shadow-2xl">
      <div className="relative aspect-video bg-black">
        <iframe
          src={src}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="w-full h-full border-0"
        />
      </div>
      <div className="px-3 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExpand}
          className="min-w-0 text-left cursor-pointer group flex-1"
        >
          <p className="text-xs font-semibold truncate text-[#0f0f0f] dark:text-[#f1f1f1] group-hover:underline">
            {video.title}
          </p>
          <p className="text-[11px] text-neutral-500 dark:text-[#999999] truncate">
            {video.channelName}
          </p>
        </button>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onExpand}
            aria-label="Expandir reproductor"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar mini-reproductor"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#2c2c2c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
