import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  ExternalLink,
  EyeOff,
  ListPlus,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Share2,
  SkipBack,
  SkipForward,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlayerSettings, VideoDetails, VideoItem, VideoNote } from '../types/video';
import { ChannelAvatar } from './ChannelAvatar';
import { VideoCard } from './VideoCard';
import {
  formatTimestamp,
  getYouTubeWatchUrl,
  parseTimestampInput,
  safeExternalUrl,
} from '../utils/youtube';

interface YTPlayerInstance {
  loadVideoById: (arg: string | { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  getIframe?: () => HTMLIFrameElement;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (vol: number) => void;
  getVolume: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement | HTMLIFrameElement | string,
    opts: {
      host?: string;
      videoId?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeAPI(): Promise<YTGlobal> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') prevCallback();
      if (window.YT) resolve(window.YT);
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

interface WatchViewProps {
  videoId: string;
  initialVideo?: VideoItem | null;
  startSeconds: number;
  queue: VideoItem[];
  history: VideoItem[];
  settings: PlayerSettings;
  notes: VideoNote[];
  isLiked: boolean;
  isWatchLater: boolean;
  isSubscribed: boolean;
  checkWatchLater: (id: string) => boolean;
  checkLiked: (id: string) => boolean;
  fallbackRelated: VideoItem[];
  onPlayVideo: (video: VideoItem, opts?: { queue?: VideoItem[]; startSeconds?: number }) => void;
  onToggleLiked: (video: VideoItem) => void;
  onToggleWatchLater: (video: VideoItem) => void;
  onToggleSubscribe: (video: VideoItem) => void;
  onOpenPlaylistPicker: (video: VideoItem) => void;
  onSearchChannel: (channelName: string) => void;
  onMinimize: (video: VideoItem) => void;
  onAddNote: (videoId: string, seconds: number, text: string) => void;
  onDeleteNote: (noteId: string) => void;
  onUpdateQueue: (nextQueue: VideoItem[]) => void;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
  onVideoMetaLoaded: (details: VideoDetails) => void;
}

function linkifyText(text: string): ReactNode[] {
  const urlRegex = /(https?:\/\/[^\s<]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, i) => {
    if (/^https?:\/\//i.test(part)) {
      const safe = safeExternalUrl(part);
      if (safe) {
        return (
          <a
            key={i}
            href={safe}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-[#3ea6ff] hover:underline break-all"
          >
            {part}
          </a>
        );
      }
    }
    return <span key={i}>{part}</span>;
  });
}

export function WatchView({
  videoId,
  initialVideo,
  startSeconds,
  queue,
  history,
  settings,
  notes,
  isLiked,
  isWatchLater,
  isSubscribed,
  checkWatchLater,
  checkLiked,
  fallbackRelated,
  onPlayVideo,
  onToggleLiked,
  onToggleWatchLater,
  onToggleSubscribe,
  onOpenPlaylistPicker,
  onSearchChannel,
  onMinimize,
  onAddNote,
  onDeleteNote,
  onUpdateQueue,
  onUpdateSettings,
  onVideoMetaLoaded,
}: WatchViewProps) {
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);

  const [details, setDetails] = useState<VideoDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [theater, setTheater] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [loop, setLoop] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [noteTimeInput, setNoteTimeInput] = useState('');
  const [noteTextInput, setNoteTextInput] = useState('');

  // Live player state
  const [playerReady, setPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(startSeconds);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const [upNextCountdown, setUpNextCountdown] = useState<number | null>(null);

  // Refs for latest callbacks and keeping the iframe unlocked on iOS / Android
  const loopRef = useRef(loop);
  const autoplayRef = useRef(settings.autoplayNext);
  const nextVideoRef = useRef<VideoItem | null>(null);
  const queueRef = useRef(queue);
  const onPlayVideoRef = useRef(onPlayVideo);
  const ytGlobalRef = useRef<YTGlobal | null>(null);
  const playerReadyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const loadedStartRef = useRef<number>(Math.floor(startSeconds));
  const latestVideoIdRef = useRef(videoId);
  const latestStartRef = useRef(Math.floor(startSeconds));
  const shouldAutoplayRef = useRef(true);
  const userMutedRef = useRef(false);
  const retryPlayTimerRef = useRef<number | null>(null);

  loopRef.current = loop;
  autoplayRef.current = settings.autoplayNext;
  queueRef.current = queue;
  onPlayVideoRef.current = onPlayVideo;
  latestVideoIdRef.current = videoId;
  latestStartRef.current = Math.floor(startSeconds);

  const clearRetryTimer = useCallback(() => {
    if (retryPlayTimerRef.current !== null) {
      window.clearTimeout(retryPlayTimerRef.current);
      retryPlayTimerRef.current = null;
    }
  }, []);

  const isStuckNotPlaying = (st: number, YT: YTGlobal) =>
    st === YT.PlayerState.CUED ||
    st === YT.PlayerState.UNSTARTED ||
    st === YT.PlayerState.PAUSED;

  const scheduleAutoplayNudge = useCallback(() => {
    clearRetryTimer();

    // Retry playVideo with sound ON (never mute automatically)
    retryPlayTimerRef.current = window.setTimeout(() => {
      retryPlayTimerRef.current = null;
      if (!shouldAutoplayRef.current) return;
      const p = playerRef.current;
      const YT = ytGlobalRef.current;
      if (!p || !YT) return;
      try {
        if (!userMutedRef.current) {
          p.unMute?.();
        }
        if (isStuckNotPlaying(p.getPlayerState?.(), YT)) {
          p.playVideo?.();
        }
      } catch {
        // Ignore transient iframe state
      }
    }, 850);
  }, [clearRetryTimer]);

  useEffect(() => {
    setDescExpanded(false);
    setUpNextCountdown(null);
    setCurrentTime(startSeconds);
    setDuration(0);
  }, [videoId, startSeconds]);

  // Fetch live video metadata + related videos
  useEffect(() => {
    let active = true;
    setLoading(true);
    setDetails(null);

    fetch(`/api/video?id=${encodeURIComponent(videoId)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((data) => {
        if (!active || !data?.video) return;
        setDetails(data.video as VideoDetails);
        onVideoMetaLoaded(data.video as VideoDetails);
      })
      .catch(() => {
        // Keep initial metadata cleanly
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [videoId, onVideoMetaLoaded]);

  const activeVideo: VideoItem = useMemo(
    () => ({
      id: videoId,
      title: details?.title || initialVideo?.title || `Video ${videoId}`,
      channelName: details?.channelName || initialVideo?.channelName || 'Canal de YouTube',
      channelId: details?.channelId || initialVideo?.channelId || '',
      channelAvatar: details?.channelAvatar || initialVideo?.channelAvatar || '',
      thumbnail:
        details?.thumbnail ||
        initialVideo?.thumbnail ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: details?.duration || initialVideo?.duration || '',
      views: details?.views || initialVideo?.views || '',
      published: details?.published || initialVideo?.published || '',
      description: details?.description || initialVideo?.description || '',
      isLive: details?.isLive ?? initialVideo?.isLive ?? false,
    }),
    [videoId, details, initialVideo]
  );

  const relatedVideos = useMemo(() => {
    const live = details?.relatedVideos?.filter((v) => v.id !== videoId) || [];
    if (live.length > 0) return live;
    return fallbackRelated.filter((v) => v.id !== videoId).slice(0, 14);
  }, [details, fallbackRelated, videoId]);

  const currentQueueIdx = queue.findIndex((item) => item.id === videoId);
  const prevInQueue = currentQueueIdx > 0 ? queue[currentQueueIdx - 1] : null;
  const nextInQueue =
    currentQueueIdx !== -1 && currentQueueIdx < queue.length - 1
      ? queue[currentQueueIdx + 1]
      : null;

  const previousVideo = useMemo(() => {
    if (prevInQueue) return prevInQueue;
    return history.find((item) => item.id !== videoId) || null;
  }, [prevInQueue, history, videoId]);

  const nextVideo = useMemo(() => {
    if (nextInQueue) return nextInQueue;
    return relatedVideos[0] || null;
  }, [nextInQueue, relatedVideos]);

  nextVideoRef.current = nextVideo;

  // Create the iframe directly with allow="autoplay" BEFORE loading the YouTube document so iOS WebKit
  // receives Permissions Policy from byte zero, and reuse that single iframe via loadVideoById on every switch.
  useEffect(() => {
    let cancelled = false;
    setPlayerReady(false);
    playerReadyRef.current = false;
    setIsPlaying(false);
    clearRetryTimer();

    const container = playerContainerRef.current;
    if (!container) return;

    const initialId = latestVideoIdRef.current;
    const initialStart = latestStartRef.current;
    loadedVideoIdRef.current = initialId;
    loadedStartRef.current = initialStart;
    shouldAutoplayRef.current = true;

    const host = settings.useNoCookie
      ? 'https://www.youtube-nocookie.com'
      : 'https://www.youtube.com';

    const params = new URLSearchParams({
      enablejsapi: '1',
      autoplay: '1',
      mute: '0',
      controls: '1',
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      iv_load_policy: settings.disableAnnotations ? '3' : '1',
      cc_load_policy: '0',
      origin: window.location.origin,
    });
    if (initialStart > 0) {
      params.set('start', String(initialStart));
    }

    container.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.id = 'psmtube-yt-player';
    iframe.className = 'w-full h-full border-0';
    iframe.setAttribute(
      'allow',
      'autoplay; encrypted-media; picture-in-picture; fullscreen; accelerometer; gyroscope'
    );
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('playsinline', '1');
    iframe.setAttribute('title', 'Reproductor de video PSMTube');
    iframe.src = `${host}/embed/${encodeURIComponent(initialId)}?${params.toString()}`;
    container.appendChild(iframe);

    loadYouTubeIframeAPI().then((YT) => {
      if (cancelled) return;
      ytGlobalRef.current = YT;

      const instance = new YT.Player(iframe, {
        events: {
          onReady: (e) => {
            if (cancelled) return;
            playerReadyRef.current = true;
            setPlayerReady(true);
            const dur = e.target.getDuration?.() || 0;
            if (dur > 0) setDuration(dur);

            // Always start with sound ON unless the user explicitly muted it
            if (!userMutedRef.current) {
              try {
                e.target.unMute?.();
              } catch {
                // Ignore
              }
              setMuted(false);
            } else {
              setMuted(e.target.isMuted?.() ?? true);
            }
            const vol = e.target.getVolume?.();
            if (typeof vol === 'number' && vol > 0) {
              setVolume(vol);
            } else if (!userMutedRef.current) {
              try {
                e.target.setVolume?.(100);
              } catch {
                // Ignore
              }
              setVolume(100);
            }

            // If the user switched videos before the API finished loading, jump straight to the latest
            const targetId = latestVideoIdRef.current;
            const targetStart = latestStartRef.current;
            if (targetId !== loadedVideoIdRef.current) {
              loadedVideoIdRef.current = targetId;
              loadedStartRef.current = targetStart;
              e.target.loadVideoById(
                targetStart > 0 ? { videoId: targetId, startSeconds: targetStart } : targetId
              );
            } else {
              e.target.playVideo?.();
            }
            scheduleAutoplayNudge();
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const st = e.data;
            if (st === YT.PlayerState.PLAYING) {
              clearRetryTimer();
              setIsPlaying(true);
              setUpNextCountdown(null);
              const dur = e.target.getDuration?.() || 0;
              if (dur > 0) setDuration(dur);
              if (!userMutedRef.current && e.target.isMuted?.()) {
                try {
                  e.target.unMute?.();
                } catch {
                  // Ignore
                }
                setMuted(false);
              } else {
                setMuted(e.target.isMuted?.() ?? false);
              }
            } else if (st === YT.PlayerState.BUFFERING) {
              setUpNextCountdown(null);
            } else if (st === YT.PlayerState.CUED) {
              setIsPlaying(false);
              if (shouldAutoplayRef.current) {
                e.target.playVideo?.();
                scheduleAutoplayNudge();
              }
            } else if (st === YT.PlayerState.PAUSED) {
              setIsPlaying(false);
            } else if (st === YT.PlayerState.ENDED) {
              clearRetryTimer();
              setIsPlaying(false);
              if (loopRef.current) {
                shouldAutoplayRef.current = true;
                e.target.seekTo(0, true);
                e.target.playVideo();
              } else if (autoplayRef.current && nextVideoRef.current) {
                setUpNextCountdown(2);
              }
            }
          },
        },
      });
      playerRef.current = instance;
    });

    return () => {
      cancelled = true;
      playerReadyRef.current = false;
      clearRetryTimer();
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
    };
  }, [settings.useNoCookie, settings.disableAnnotations, clearRetryTimer, scheduleAutoplayNudge]);

  // Synchronously switch videos inside the user's tap gesture when possible so iOS/Android keep autoplay unlocked
  const handleSwitchVideo = useCallback(
    (target: VideoItem, opts?: { queue?: VideoItem[]; startSeconds?: number }) => {
      const startSec = Math.floor(opts?.startSeconds ?? 0);
      shouldAutoplayRef.current = true;
      setUpNextCountdown(null);
      setCurrentTime(startSec);

      const p = playerRef.current;
      if (p && playerReadyRef.current && target.id !== loadedVideoIdRef.current) {
        try {
          loadedVideoIdRef.current = target.id;
          loadedStartRef.current = startSec;
          // loadVideoById auto-plays; avoid immediate playVideo() race on mobile YouTube player
          p.loadVideoById(startSec > 0 ? { videoId: target.id, startSeconds: startSec } : target.id);
          scheduleAutoplayNudge();
        } catch {
          // Effect below will retry if needed
        }
      }

      onPlayVideoRef.current(target, opts);
    },
    [scheduleAutoplayNudge]
  );

  // Sync external videoId changes (e.g. pasting a new URL from the header while already in WatchView)
  useEffect(() => {
    const startSec = Math.floor(startSeconds);
    if (!playerReadyRef.current || !playerRef.current) return;
    if (loadedVideoIdRef.current === videoId && loadedStartRef.current === startSec) return;

    shouldAutoplayRef.current = true;
    loadedVideoIdRef.current = videoId;
    loadedStartRef.current = startSec;
    try {
      playerRef.current.loadVideoById(
        startSec > 0 ? { videoId, startSeconds: startSec } : videoId
      );
      scheduleAutoplayNudge();
    } catch {
      // Ignore if player is transitioning
    }
  }, [videoId, startSeconds, scheduleAutoplayNudge]);

  // Poll current playback time gently while ready
  useEffect(() => {
    if (!playerReady) return;
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      try {
        const t = p.getCurrentTime?.();
        const d = p.getDuration?.();
        if (typeof t === 'number' && Number.isFinite(t)) setCurrentTime(t);
        if (typeof d === 'number' && Number.isFinite(d) && d > 0) setDuration(d);
      } catch {
        // Ignore if iframe is transitioning
      }
    }, 450);
    return () => window.clearInterval(id);
  }, [playerReady]);

  // Countdown for autoplay next video
  useEffect(() => {
    if (upNextCountdown === null) return;
    if (upNextCountdown <= 0) {
      const target = nextVideoRef.current;
      setUpNextCountdown(null);
      if (target) {
        handleSwitchVideo(
          target,
          nextInQueue ? { queue: queueRef.current } : undefined
        );
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setUpNextCountdown((c) => (c !== null ? c - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [upNextCountdown, nextInQueue, handleSwitchVideo]);

  // Control handlers
  const handleTogglePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    try {
      if (isPlaying) {
        shouldAutoplayRef.current = false;
        clearRetryTimer();
        p.pauseVideo();
      } else {
        shouldAutoplayRef.current = true;
        p.playVideo();
      }
    } catch {
      // Ignore
    }
  }, [isPlaying, clearRetryTimer]);

  const handleSeekBy = useCallback((delta: number) => {
    const p = playerRef.current;
    if (!p) return;
    try {
      const now = p.getCurrentTime?.() || 0;
      const total = p.getDuration?.() || duration || 0;
      const target = Math.max(0, total > 0 ? Math.min(total - 0.5, now + delta) : now + delta);
      p.seekTo(target, true);
      setCurrentTime(target);
      setUpNextCountdown(null);
    } catch {
      // Ignore
    }
  }, [duration]);

  const handleSeekTo = useCallback((seconds: number) => {
    const p = playerRef.current;
    if (!p) return;
    try {
      p.seekTo(Math.max(0, seconds), true);
      setCurrentTime(Math.max(0, seconds));
      p.playVideo?.();
      setUpNextCountdown(null);
    } catch {
      // Ignore
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    try {
      if (muted) {
        userMutedRef.current = false;
        p.unMute();
        setMuted(false);
        if (volume === 0) {
          p.setVolume(100);
          setVolume(100);
        }
      } else {
        userMutedRef.current = true;
        p.mute();
        setMuted(true);
      }
    } catch {
      // Ignore
    }
  }, [muted, volume]);

  const handleVolumeChange = useCallback((val: number) => {
    const p = playerRef.current;
    setVolume(val);
    if (!p) return;
    try {
      p.setVolume(val);
      if (val === 0) {
        userMutedRef.current = true;
        p.mute();
        setMuted(true);
      } else if (muted) {
        userMutedRef.current = false;
        p.unMute();
        setMuted(false);
      }
    } catch {
      // Ignore
    }
  }, [muted]);

  // Keyboard shortcuts when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key.toLowerCase() === 'j' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeekBy(-10);
      } else if (e.key.toLowerCase() === 'l' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeekBy(10);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleSeekBy, handleToggleMute]);

  const videoNotes = useMemo(
    () => notes.filter((n) => n.videoId === videoId),
    [notes, videoId]
  );

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(getYouTubeWatchUrl(videoId, Math.floor(currentTime)));
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      setCopiedShare(false);
    }
  };

  const handleNoteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!noteTextInput.trim()) return;
    const parsed = noteTimeInput.trim()
      ? parseTimestampInput(noteTimeInput)
      : Math.floor(currentTime);
    onAddNote(videoId, parsed ?? Math.floor(currentTime), noteTextInput.trim());
    setNoteTextInput('');
    setNoteTimeInput('');
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const playerBlock = (
    <div className="space-y-2.5">
      <div
        className={`relative w-full aspect-video bg-black overflow-hidden ${
          theater ? 'rounded-none sm:rounded-2xl max-h-[74vh]' : 'rounded-xl sm:rounded-2xl'
        }`}
      >
        <div ref={playerContainerRef} className="absolute inset-0 w-full h-full" />

        {/* Autoplay Next Overlay */}
        {upNextCountdown !== null && nextVideo && (
          <div className="absolute inset-0 z-20 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md text-white space-y-4 text-center">
              <p className="text-xs text-neutral-300 font-medium tabular-nums">
                Siguiente video en {upNextCountdown}…
              </p>
              <div className="flex items-center gap-3 text-left bg-white/10 rounded-xl p-2.5">
                <img
                  src={nextVideo.thumbnail || `https://i.ytimg.com/vi/${nextVideo.id}/hqdefault.jpg`}
                  alt={nextVideo.title}
                  referrerPolicy="no-referrer"
                  className="w-28 aspect-video rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold line-clamp-2">{nextVideo.title}</p>
                  <p className="text-xs text-neutral-300 truncate mt-0.5">
                    {nextVideo.channelName}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setUpNextCountdown(null)}
                  className="h-9 px-4 rounded-full text-sm font-medium bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUpNextCountdown(null);
                    handleSwitchVideo(nextVideo, nextInQueue ? { queue } : undefined);
                  }}
                  className="h-9 px-5 rounded-full text-sm font-semibold bg-[#ff0033] hover:bg-[#e6002e] text-white cursor-pointer"
                >
                  Reproducir ahora
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Custom Playback Control Bar (Play/Pause, -10s, +10s, Prev, Next, Progress, Volume, Autoplay) */}
      <div className="rounded-2xl bg-neutral-100 dark:bg-[#191919] px-3.5 py-2.5 space-y-2 border border-black/[0.06] dark:border-white/[0.08]">
        {/* Progress bar */}
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-mono tabular-nums text-neutral-600 dark:text-[#bbbbbb] w-11 text-right shrink-0">
            {formatTimestamp(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration > 0 ? duration : 100}
            step={0.5}
            value={duration > 0 ? Math.min(currentTime, duration) : 0}
            disabled={!playerReady || duration <= 0}
            onChange={(e) => handleSeekTo(Number(e.target.value))}
            aria-label="Barra de progreso del video"
            style={{
              background: `linear-gradient(to right, #ff0033 ${progressPct}%, rgba(128,128,128,0.3) ${progressPct}%)`,
            }}
            className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer accent-[#ff0033] disabled:opacity-40"
          />
          <span className="text-[11px] font-mono tabular-nums text-neutral-600 dark:text-[#bbbbbb] w-11 shrink-0">
            {duration > 0 ? formatTimestamp(duration) : activeVideo.isLive ? 'VIVO' : '--:--'}
          </span>
        </div>

        {/* Transport buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              disabled={!previousVideo}
              onClick={() => previousVideo && handleSwitchVideo(previousVideo, prevInQueue ? { queue } : undefined)}
              aria-label="Video anterior"
              title="Video anterior"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] disabled:opacity-35 transition-colors cursor-pointer"
            >
              <SkipBack className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              disabled={!playerReady}
              onClick={() => handleSeekBy(-10)}
              aria-label="Retroceder 10 segundos"
              title="Retroceder 10 s (J / ←)"
              className="h-9 px-2.5 rounded-full flex items-center gap-1 text-xs font-mono font-medium text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>10s</span>
            </button>

            <button
              type="button"
              disabled={!playerReady}
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              title={isPlaying ? 'Pausar (Espacio / K)' : 'Reproducir (Espacio / K)'}
              className="w-11 h-11 rounded-full flex items-center justify-center bg-[#ff0033] text-white hover:bg-[#e6002e] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              disabled={!playerReady}
              onClick={() => handleSeekBy(10)}
              aria-label="Adelantar 10 segundos"
              title="Adelantar 10 s (L / →)"
              className="h-9 px-2.5 rounded-full flex items-center gap-1 text-xs font-mono font-medium text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <span>10s</span>
              <RotateCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!nextVideo}
              onClick={() => nextVideo && handleSwitchVideo(nextVideo, nextInQueue ? { queue } : undefined)}
              aria-label="Siguiente video"
              title="Siguiente video"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] disabled:opacity-35 transition-colors cursor-pointer"
            >
              <SkipForward className="w-4.5 h-4.5" />
            </button>

            {/* Volume */}
            <div className="hidden sm:flex items-center gap-1.5 ml-2 pl-2 border-l border-black/[0.08] dark:border-white/[0.1]">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Activar sonido' : 'Silenciar'}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/[0.08] dark:hover:bg-white/[0.1] cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={muted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Volumen"
                className="w-20 h-1 rounded-full accent-[#0f0f0f] dark:accent-[#f1f1f1] cursor-pointer"
              />
            </div>
          </div>

          {/* Right controls: Autoplay + Loop + Modes */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => onUpdateSettings({ autoplayNext: !settings.autoplayNext })}
              title="Pasar automáticamente al siguiente video al terminar"
              className={`h-8 px-2.5 rounded-lg flex items-center gap-1.5 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                settings.autoplayNext
                  ? 'bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f]'
                  : 'bg-neutral-200/80 dark:bg-[#2a2a2a] text-neutral-700 dark:text-[#cfcfcf]'
              }`}
            >
              <span>Autoplay</span>
              <span className="text-[10px] font-mono opacity-80">
                {settings.autoplayNext ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLoop((prev) => !prev)}
              className={`h-8 px-2.5 rounded-lg flex items-center gap-1 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                loop
                  ? 'bg-[#ff0033] text-white'
                  : 'bg-neutral-200/80 dark:bg-[#2a2a2a] text-neutral-700 dark:text-[#cfcfcf] hover:bg-neutral-300 dark:hover:bg-[#363636]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Bucle</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFocusMode(false);
                setTheater((prev) => !prev);
              }}
              aria-label={theater ? 'Vista normal' : 'Modo cine'}
              className={`h-8 px-2.5 rounded-lg flex items-center gap-1 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                theater
                  ? 'bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f]'
                  : 'bg-neutral-200/80 dark:bg-[#2a2a2a] text-neutral-700 dark:text-[#cfcfcf] hover:bg-neutral-300 dark:hover:bg-[#363636]'
              }`}
            >
              {theater ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{theater ? 'Normal' : 'Cine'}</span>
            </button>

            <button
              type="button"
              onClick={() => setFocusMode((prev) => !prev)}
              aria-label={focusMode ? 'Mostrar sidebar' : 'Enfoque'}
              className={`h-8 px-2.5 rounded-lg flex items-center gap-1 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                focusMode
                  ? 'bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f]'
                  : 'bg-neutral-200/80 dark:bg-[#2a2a2a] text-neutral-700 dark:text-[#cfcfcf] hover:bg-neutral-300 dark:hover:bg-[#363636]'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{focusMode ? 'Sidebar' : 'Enfoque'}</span>
            </button>

            <button
              type="button"
              onClick={() => onMinimize(activeVideo)}
              aria-label="Mini-reproductor"
              className="hidden sm:flex h-8 px-2.5 rounded-lg items-center gap-1 font-medium bg-neutral-200/80 dark:bg-[#2a2a2a] text-neutral-700 dark:text-[#cfcfcf] hover:bg-neutral-300 dark:hover:bg-[#363636] transition-colors cursor-pointer whitespace-nowrap"
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Mini</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const metaAndDescription = (
    <div className="space-y-4">
      <h1 className="font-display text-xl sm:text-[22px] leading-snug font-bold text-[#0f0f0f] dark:text-[#f1f1f1] [text-wrap:balance]">
        {activeVideo.title}
      </h1>

      {/* Channel + Actions row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onSearchChannel(activeVideo.channelName)}
              className="shrink-0 cursor-pointer"
            >
              <ChannelAvatar
                name={activeVideo.channelName}
                src={activeVideo.channelAvatar}
                size="lg"
              />
            </button>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onSearchChannel(activeVideo.channelName)}
                className="font-display font-semibold text-[15px] text-[#0f0f0f] dark:text-[#f1f1f1] hover:underline truncate block max-w-[200px] sm:max-w-[280px] cursor-pointer"
              >
                {activeVideo.channelName}
              </button>
              {details?.subscriberCount && (
                <p className="text-xs text-neutral-500 dark:text-[#aaaaaa] tabular-nums">
                  {details.subscriberCount}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleSubscribe(activeVideo)}
            className={`h-9 px-4 rounded-full text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isSubscribed
                ? 'bg-neutral-200 text-[#0f0f0f] dark:bg-[#272727] dark:text-[#f1f1f1] hover:bg-neutral-300 dark:hover:bg-[#383838]'
                : 'bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] hover:opacity-90'
            }`}
          >
            {isSubscribed ? 'Suscrito' : 'Suscribirse'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleLiked(activeVideo)}
            className={`h-9 px-3.5 rounded-full text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              isLiked
                ? 'bg-[#ff0033]/15 text-[#ff0033]'
                : 'bg-neutral-100 dark:bg-[#272727] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#383838]'
            }`}
          >
            <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
            <span className="tabular-nums">{details?.likes || 'Me gusta'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleWatchLater(activeVideo)}
            className={`h-9 px-3.5 rounded-full text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              isWatchLater
                ? 'bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f]'
                : 'bg-neutral-100 dark:bg-[#272727] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#383838]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{isWatchLater ? 'Guardado' : 'Más tarde'}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPlaylistPicker(activeVideo)}
            className="h-9 px-3.5 rounded-full text-sm font-medium flex items-center gap-2 bg-neutral-100 dark:bg-[#272727] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#383838] transition-colors whitespace-nowrap cursor-pointer"
          >
            <ListPlus className="w-4 h-4" />
            <span>Lista</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="h-9 px-3.5 rounded-full text-sm font-medium flex items-center gap-2 bg-neutral-100 dark:bg-[#272727] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#383838] transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedShare ? <Check className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4" />}
            <span>{copiedShare ? 'Copiado' : 'Compartir'}</span>
          </button>

          <a
            href={getYouTubeWatchUrl(videoId, Math.floor(currentTime))}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Abrir en YouTube"
            className="h-9 px-3 rounded-full text-sm font-medium flex items-center gap-1.5 bg-neutral-100 dark:bg-[#272727] text-[#0f0f0f] dark:text-[#f1f1f1] hover:bg-neutral-200 dark:hover:bg-[#383838] transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4" />
            <span className="hidden xl:inline">YouTube</span>
          </a>
        </div>
      </div>

      {/* Expandable description box */}
      <div className="rounded-xl bg-neutral-100 dark:bg-[#212121] p-4 space-y-2">
        <div className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-[#0f0f0f] dark:text-[#f1f1f1] tabular-nums">
          {activeVideo.views && <span>{activeVideo.views}</span>}
          {activeVideo.views && activeVideo.published && <span aria-hidden="true">·</span>}
          {activeVideo.published && <span>{activeVideo.published}</span>}
          {loading && !activeVideo.views && (
            <span className="text-neutral-500 font-normal">Cargando información...</span>
          )}
        </div>

        {activeVideo.description ? (
          <div>
            <p
              className={`text-sm leading-relaxed whitespace-pre-wrap text-neutral-800 dark:text-[#e5e5e5] max-w-[75ch] ${
                descExpanded ? '' : 'line-clamp-3'
              }`}
            >
              {linkifyText(activeVideo.description)}
            </p>
            {activeVideo.description.length > 180 && (
              <button
                type="button"
                onClick={() => setDescExpanded((prev) => !prev)}
                className="mt-2 text-sm font-semibold text-[#0f0f0f] dark:text-[#f1f1f1] hover:underline cursor-pointer"
              >
                {descExpanded ? 'Mostrar menos' : '...más'}
              </button>
            )}
          </div>
        ) : (
          !loading && (
            <p className="text-sm text-neutral-500 dark:text-[#999999]">
              Reproducción mediante {settings.useNoCookie ? 'youtube-nocookie.com' : 'YouTube'} sin banners ni seguimiento de página.
            </p>
          )
        )}
      </div>

      {/* Local timestamped notes */}
      <section className="pt-2 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#0f0f0f] dark:text-[#f1f1f1]">
            Notas personales{' '}
            <span className="text-sm font-normal text-neutral-500 dark:text-[#888888] tabular-nums">
              ({videoNotes.length})
            </span>
          </h2>
          <p className="text-xs text-neutral-500 dark:text-[#888888] tabular-nums">
            Actual: {formatTimestamp(currentTime)}
          </p>
        </div>

        <form onSubmit={handleNoteSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={noteTimeInput}
            onChange={(e) => setNoteTimeInput(e.target.value)}
            placeholder={formatTimestamp(currentTime)}
            aria-label="Minuto y segundo"
            className="sm:w-24 px-3 py-2 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] border border-transparent focus:border-[#3ea6ff] text-sm font-mono tabular-nums focus:outline-none"
          />
          <input
            type="text"
            value={noteTextInput}
            onChange={(e) => setNoteTextInput(e.target.value)}
            placeholder="Añadir marcador o nota en este momento..."
            className="flex-1 px-3 py-2 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] border border-transparent focus:border-[#3ea6ff] text-sm focus:outline-none"
          />
          <button
            type="submit"
            disabled={!noteTextInput.trim()}
            className="px-4 py-2 rounded-full bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f] text-sm font-semibold hover:opacity-90 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            Guardar
          </button>
        </form>

        {videoNotes.length > 0 && (
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {videoNotes.map((note) => (
              <div key={note.id} className="py-2.5 flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => handleSeekTo(note.seconds)}
                  className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-[#3ea6ff] font-mono text-xs tabular-nums shrink-0 hover:bg-blue-500/20 cursor-pointer"
                >
                  {formatTimestamp(note.seconds)}
                </button>
                <p className="flex-1 text-sm text-[#0f0f0f] dark:text-[#e5e5e5] break-words">
                  {note.text}
                </p>
                <button
                  type="button"
                  onClick={() => onDeleteNote(note.id)}
                  aria-label="Eliminar nota"
                  className="p-1 text-neutral-400 hover:text-red-500 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );

  const sidebarContent = !focusMode && !settings.hideRelated && (
    <aside className="space-y-6">
      {queue.length > 1 && (
        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-neutral-50/70 dark:bg-[#171717] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold">
              Cola de reproducción{' '}
              <span className="font-mono font-normal text-xs text-neutral-500 tabular-nums">
                {currentQueueIdx >= 0 ? `${currentQueueIdx + 1}/${queue.length}` : queue.length}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => onUpdateQueue([])}
              className="text-xs text-neutral-500 hover:text-[#0f0f0f] dark:hover:text-white cursor-pointer"
            >
              Limpiar
            </button>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {queue.map((item) => (
              <div
                key={item.id}
                className={`rounded-lg p-1 ${
                  item.id === videoId ? 'bg-neutral-200/80 dark:bg-[#2a2a2a]' : ''
                }`}
              >
                <VideoCard
                  video={item}
                  layout="compact"
                  isWatchLater={checkWatchLater(item.id)}
                  isLiked={checkLiked(item.id)}
                  onPlay={(v) => handleSwitchVideo(v, { queue })}
                  onToggleWatchLater={onToggleWatchLater}
                  onToggleLiked={onToggleLiked}
                  onOpenPlaylistPicker={onOpenPlaylistPicker}
                  onRemove={(id) => onUpdateQueue(queue.filter((q) => q.id !== id))}
                  removeLabel="Quitar de la cola"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {relatedVideos.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-sm font-bold text-[#0f0f0f] dark:text-[#f1f1f1]">
            A continuación
          </h2>
          <div className="space-y-3">
            {relatedVideos.map((rel) => (
              <VideoCard
                key={rel.id}
                video={rel}
                layout="compact"
                isWatchLater={checkWatchLater(rel.id)}
                isLiked={checkLiked(rel.id)}
                onPlay={(v) => handleSwitchVideo(v)}
                onToggleWatchLater={onToggleWatchLater}
                onToggleLiked={onToggleLiked}
                onOpenPlaylistPicker={onOpenPlaylistPicker}
              />
            ))}
          </div>
        </div>
      )}
    </aside>
  );

  const hideSidebar = focusMode || settings.hideRelated;

  return (
    <div
      className={`max-w-[1600px] mx-auto pt-2 pb-12 grid gap-6 ${
        hideSidebar
          ? 'max-w-4xl'
          : 'lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_400px]'
      }`}
    >
      <div className={theater && !hideSidebar ? 'min-w-0 lg:col-span-2' : 'min-w-0 space-y-4'}>
        {playerBlock}
        {!theater && metaAndDescription}
      </div>
      {theater && (
        <div className={`min-w-0 ${hideSidebar ? 'max-w-4xl mx-auto w-full' : ''}`}>
          {metaAndDescription}
        </div>
      )}
      {sidebarContent}
    </div>
  );
}
