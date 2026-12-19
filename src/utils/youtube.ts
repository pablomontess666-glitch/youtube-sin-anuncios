export const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (VIDEO_ID_RE.test(trimmed)) return trimmed;

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProtocol);
    const host = url.hostname.replace(/^www\./i, '').replace(/^m\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const first = url.pathname.split('/').filter(Boolean)[0] || '';
      return VIDEO_ID_RE.test(first) ? first : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const v = url.searchParams.get('v');
      if (v && VIDEO_ID_RE.test(v)) return v;

      const segments = url.pathname.split('/').filter(Boolean);
      const markerIdx = segments.findIndex((s) =>
        ['embed', 'shorts', 'live', 'v'].includes(s.toLowerCase())
      );
      if (markerIdx !== -1 && segments[markerIdx + 1] && VIDEO_ID_RE.test(segments[markerIdx + 1])) {
        return segments[markerIdx + 1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function extractStartSeconds(input: string): number {
  const trimmed = input.trim();
  if (!trimmed) return 0;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProtocol);
    const t = url.searchParams.get('t') || url.searchParams.get('start');
    if (!t) return 0;
    if (/^\d+$/.test(t)) return Number(t);
    const match = /(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i.exec(t);
    if (!match) return 0;
    const h = Number(match[1] || 0);
    const m = Number(match[2] || 0);
    const s = Number(match[3] || 0);
    return h * 3600 + m * 60 + s;
  } catch {
    return 0;
  }
}

export function buildEmbedUrl(
  videoId: string,
  options: {
    autoplay?: boolean;
    loop?: boolean;
    startSeconds?: number;
    useNoCookie?: boolean;
    disableAnnotations?: boolean;
  } = {}
): string {
  const {
    autoplay = true,
    loop = false,
    startSeconds = 0,
    useNoCookie = true,
    disableAnnotations = true,
  } = options;

  const domain = useNoCookie ? 'https://www.youtube-nocookie.com' : 'https://www.youtube.com';
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    autoplay: autoplay ? '1' : '0',
    mute: '0',
    iv_load_policy: disableAnnotations ? '3' : '1',
    cc_load_policy: '0',
    color: 'white',
  });

  if (loop) {
    params.set('loop', '1');
    params.set('playlist', videoId);
  }
  if (startSeconds > 0) {
    params.set('start', String(Math.floor(startSeconds)));
  }

  return `${domain}/embed/${encodeURIComponent(videoId)}?${params.toString()}`;
}

export function formatTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function parseTimestampInput(value: string): number | null {
  const clean = value.trim();
  if (!clean) return 0;
  if (/^\d+$/.test(clean)) return Number(clean);
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export function getChannelInitials(name: string): string {
  const clean = (name || 'YT').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function getAvatarColor(seed: string): string {
  const palette = [
    '#b91c1c',
    '#1d4ed8',
    '#0f766e',
    '#4338ca',
    '#a16207',
    '#be123c',
    '#0369a1',
    '#3f6212',
    '#7c2d12',
    '#334155',
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}

export function safeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getCleanWatchUrl(videoId: string, startSeconds = 0): string {
  const base = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;
  return startSeconds > 0 ? `${base}?start=${Math.floor(startSeconds)}` : base;
}

export function getYouTubeWatchUrl(videoId: string, startSeconds = 0): string {
  const base = `https://youtu.be/${encodeURIComponent(videoId)}`;
  return startSeconds > 0 ? `${base}?t=${Math.floor(startSeconds)}` : base;
}
