import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

interface VideoItem {
  id: string;
  title: string;
  channelName: string;
  channelId: string;
  channelAvatar: string;
  thumbnail: string;
  duration: string;
  views: string;
  published: string;
  description: string;
  isLive: boolean;
}

interface VideoDetails extends VideoItem {
  subscriberCount: string;
  likes: string;
  publishDate: string;
  relatedVideos: VideoItem[];
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const searchCache = new Map<string, CacheEntry<VideoItem[]>>();
const videoCache = new Map<string, CacheEntry<VideoDetails>>();
const inFlightSearches = new Map<string, Promise<VideoItem[]>>();
const MAX_CACHE_ENTRIES = 150;

function setCache<T>(map: Map<string, CacheEntry<T>>, key: string, data: T, ttlMs: number) {
  if (map.has(key)) map.delete(key);
  if (map.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  map.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function getCache<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    return null;
  }
  return entry.data;
}

function getStaleCache<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  return map.get(key)?.data ?? null;
}

function sanitizeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  if (raw.startsWith('//')) raw = `https:${raw}`;
  try {
    const parsed = new URL(raw as string);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function extractText(node: any): string {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (typeof node.simpleText === 'string') return node.simpleText;
  if (Array.isArray(node.runs)) {
    return node.runs.map((r: any) => (typeof r?.text === 'string' ? r.text : '')).join('');
  }
  return '';
}

function formatDurationSeconds(secStr: string | number | undefined): string {
  const total = Number(secStr);
  if (!Number.isFinite(total) || total <= 0) return '';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatViewCount(raw: string | number | undefined): string {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B vistas`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M vistas`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K vistas`;
  return `${num} vistas`;
}

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (VIDEO_ID_RE.test(trimmed)) return trimmed;

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProtocol);
    const host = url.hostname.replace(/^www\./i, '').replace(/^m\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0] || '';
      return VIDEO_ID_RE.test(seg) ? seg : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const v = url.searchParams.get('v');
      if (v && VIDEO_ID_RE.test(v)) return v;

      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) =>
        ['embed', 'shorts', 'live', 'v'].includes(p.toLowerCase())
      );
      if (markerIdx !== -1 && parts[markerIdx + 1] && VIDEO_ID_RE.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

function extractJsonObject(html: string, marker: string): any | null {
  const startIdx = html.indexOf(marker);
  if (startIdx === -1) return null;
  const braceStart = html.indexOf('{', startIdx + marker.length);
  if (braceStart === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = braceStart; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
    } else {
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          const jsonStr = html.slice(braceStart, i + 1);
          try {
            return JSON.parse(jsonStr);
          } catch {
            return null;
          }
        }
      }
    }
  }
  return null;
}

function parseVideoRenderer(r: any): VideoItem | null {
  const id = r?.videoId;
  if (typeof id !== 'string' || !VIDEO_ID_RE.test(id)) return null;

  const title = extractText(r.title);
  if (!title) return null;

  const ownerRuns = r.ownerText?.runs || r.longBylineText?.runs || r.shortBylineText?.runs || [];
  const channelName = ownerRuns[0]?.text || 'Canal de YouTube';
  const channelId = ownerRuns[0]?.navigationEndpoint?.browseEndpoint?.browseId || '';

  const avatarThumbs =
    r.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer?.thumbnail?.thumbnails ||
    r.channelThumbnail?.thumbnails ||
    [];
  const channelAvatar = sanitizeImageUrl(avatarThumbs[avatarThumbs.length - 1]?.url);

  const thumbs = r.thumbnail?.thumbnails || [];
  const bestThumb =
    sanitizeImageUrl(thumbs[thumbs.length - 1]?.url) ||
    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

  const badges = Array.isArray(r.badges) ? r.badges : [];
  const overlays = Array.isArray(r.thumbnailOverlays) ? r.thumbnailOverlays : [];
  const isLive =
    badges.some(
      (b: any) =>
        b?.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW' ||
        /en vivo|directo|live/i.test(b?.metadataBadgeRenderer?.label || '')
    ) ||
    overlays.some(
      (o: any) => o?.thumbnailOverlayTimeStatusRenderer?.style === 'LIVE'
    );

  const duration = isLive
    ? 'EN VIVO'
    : extractText(r.lengthText) ||
      extractText(
        overlays.find((o: any) => o?.thumbnailOverlayTimeStatusRenderer)?.thumbnailOverlayTimeStatusRenderer?.text
      );

  const views = extractText(r.shortViewCountText) || extractText(r.viewCountText);
  const published = extractText(r.publishedTimeText);
  const descSnippets = r.detailedMetadataSnippets?.[0]?.snippetText;
  const description = extractText(descSnippets) || extractText(r.descriptionSnippet);

  return {
    id,
    title,
    channelName,
    channelId,
    channelAvatar,
    thumbnail: bestThumb,
    duration,
    views,
    published,
    description,
    isLive,
  };
}

function collectSearchVideos(ytData: any): VideoItem[] {
  const results: VideoItem[] = [];
  const seen = new Set<string>();

  const sections =
    ytData?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;

  if (Array.isArray(sections)) {
    for (const sec of sections) {
      const items = sec?.itemSectionRenderer?.contents;
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        if (item?.videoRenderer) {
          const parsed = parseVideoRenderer(item.videoRenderer);
          if (parsed && !seen.has(parsed.id)) {
            seen.add(parsed.id);
            results.push(parsed);
          }
        }
      }
    }
  }

  return results;
}

const YT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
  'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  Cookie: 'CONSENT=YES+cb.20210328-17-p0.es+FX+999;',
};

async function fetchYouTubeSearch(query: string, opts: { recent?: boolean; sp?: string } = {}): Promise<VideoItem[]> {
  const sp = opts.sp ?? (opts.recent ? 'EgQIAhAB' : '');
  const cacheKey = `${query.trim().toLowerCase()}::${sp}`;
  const cached = getCache(searchCache, cacheKey);
  if (cached) return cached;

  const existing = inFlightSearches.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const spParam = sp ? `&sp=${encodeURIComponent(sp)}` : '';
      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=es&gl=ES${spParam}`;
      const res = await fetch(url, { headers: YT_HEADERS, signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      const ytData =
        extractJsonObject(html, 'var ytInitialData = ') ||
        extractJsonObject(html, 'window["ytInitialData"] = ');
      if (!ytData) throw new Error('ytInitialData not found');
      const videos = collectSearchVideos(ytData);
      if (videos.length > 0) {
        setCache(searchCache, cacheKey, videos, opts.recent ? 5 * 60 * 1000 : 10 * 60 * 1000);
      }
      return videos;
    } catch (err) {
      const stale = getStaleCache(searchCache, cacheKey);
      if (stale && stale.length > 0) return stale;
      throw err;
    } finally {
      clearTimeout(timeout);
      inFlightSearches.delete(cacheKey);
    }
  })();

  inFlightSearches.set(cacheKey, promise);
  return promise;
}

async function fetchRecentCategoryVideos(query: string): Promise<VideoItem[]> {
  const baseKey = query.trim().toLowerCase();
  let lastErr: unknown = null;

  // Prefer today's uploads (EgQIAhAB), fall back to this week (EgIIAw==), then standard, then stale cache
  const today = await fetchYouTubeSearch(query, { recent: true, sp: 'EgQIAhAB' }).catch((err) => {
    lastErr = err;
    return [] as VideoItem[];
  });
  if (today.length >= 8) return today;

  const thisWeek = await fetchYouTubeSearch(query, { recent: true, sp: 'EgIIAw==' }).catch((err) => {
    lastErr = err;
    return [] as VideoItem[];
  });
  const seen = new Set(today.map((v) => v.id));
  const merged = [...today, ...thisWeek.filter((v) => !seen.has(v.id))];
  if (merged.length >= 8) return merged;

  const fallback = await fetchYouTubeSearch(query, { recent: false, sp: '' }).catch((err) => {
    lastErr = err;
    return [] as VideoItem[];
  });
  const seenAll = new Set(merged.map((v) => v.id));
  const combined = [...merged, ...fallback.filter((v) => !seenAll.has(v.id))];
  if (combined.length > 0) return combined;

  // Return any stale cached results before bubbling up an error
  for (const sp of ['EgQIAhAB', 'EgIIAw==', '']) {
    const stale = getStaleCache(searchCache, `${baseKey}::${sp}`);
    if (stale && stale.length > 0) return stale;
  }

  if (lastErr) throw lastErr;
  return [];
}

async function fetchYouTubeOEmbed(id: string): Promise<Partial<VideoDetails> | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${id}`
    )}&format=json`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data: any = await res.json();
    return {
      id,
      title: typeof data.title === 'string' ? data.title : '',
      channelName: typeof data.author_name === 'string' ? data.author_name : 'Canal de YouTube',
      thumbnail: sanitizeImageUrl(data.thumbnail_url) || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchYouTubeVideoDetails(id: string): Promise<VideoDetails> {
  const cached = getCache(videoCache, id);
  if (cached) return cached;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const url = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}&hl=es&gl=ES`;
    const res = await fetch(url, { headers: YT_HEADERS, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();

    const playerResp =
      extractJsonObject(html, 'var ytInitialPlayerResponse = ') ||
      extractJsonObject(html, 'window["ytInitialPlayerResponse"] = ');
    const ytData =
      extractJsonObject(html, 'var ytInitialData = ') ||
      extractJsonObject(html, 'window["ytInitialData"] = ');

    const vd = playerResp?.videoDetails;
    const micro = playerResp?.microformat?.playerMicroformatRenderer;

    const primaryResults =
      ytData?.contents?.twoColumnWatchNextResults?.results?.results?.contents || [];
    const primaryInfo = primaryResults.find((c: any) => c?.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
    const secondaryInfo = primaryResults.find((c: any) => c?.videoSecondaryInfoRenderer)?.videoSecondaryInfoRenderer;

    const ownerRenderer = secondaryInfo?.owner?.videoOwnerRenderer;
    const avatarThumbs = ownerRenderer?.thumbnail?.thumbnails || [];
    const channelAvatar = sanitizeImageUrl(avatarThumbs[avatarThumbs.length - 1]?.url);
    const subscriberCount = extractText(ownerRenderer?.subscriberCountText);

    const likes =
      primaryInfo?.videoActions?.menuRenderer?.topLevelButtons
        ?.map((b: any) =>
          b?.segmentedLikeDislikeButtonViewModel?.likeButtonViewModel?.likeButtonViewModel
            ?.toggleButtonViewModel?.toggleButtonViewModel?.defaultButtonViewModel?.buttonViewModel
            ?.title ||
          extractText(b?.segmentedLikeDislikeButtonRenderer?.likeButton?.toggleButtonRenderer?.defaultText)
        )
        .find((val: string) => Boolean(val)) || '';

    const relatedRawTop =
      ytData?.contents?.twoColumnWatchNextResults?.secondaryResults?.secondaryResults?.results || [];
    const relatedEntries = relatedRawTop.flatMap((entry: any) =>
      Array.isArray(entry?.itemSectionRenderer?.contents)
        ? entry.itemSectionRenderer.contents
        : [entry]
    );
    const relatedVideos: VideoItem[] = [];
    const seen = new Set<string>([id]);
    for (const entry of relatedEntries) {
      if (entry?.compactVideoRenderer) {
        const r = entry.compactVideoRenderer;
        if (!r.videoId || !VIDEO_ID_RE.test(r.videoId) || seen.has(r.videoId)) continue;
        seen.add(r.videoId);
        const isLive = Array.isArray(r.badges)
          ? r.badges.some(
              (b: any) =>
                b?.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW' ||
                /en vivo|directo|live/i.test(b?.metadataBadgeRenderer?.label || '')
            )
          : false;
        const thumbs = r.thumbnail?.thumbnails || [];
        const ownerRuns = r.longBylineText?.runs || r.shortBylineText?.runs || [];
        relatedVideos.push({
          id: r.videoId,
          title: extractText(r.title) || 'Video recomendado',
          channelName: ownerRuns[0]?.text || 'Canal de YouTube',
          channelId: ownerRuns[0]?.navigationEndpoint?.browseEndpoint?.browseId || '',
          channelAvatar: sanitizeImageUrl(r.channelThumbnail?.thumbnails?.[0]?.url),
          thumbnail:
            sanitizeImageUrl(thumbs[thumbs.length - 1]?.url) ||
            `https://i.ytimg.com/vi/${r.videoId}/hqdefault.jpg`,
          duration: isLive ? 'EN VIVO' : extractText(r.lengthText),
          views: extractText(r.shortViewCountText) || extractText(r.viewCountText),
          published: extractText(r.publishedTimeText),
          description: '',
          isLive,
        });
      } else if (entry?.lockupViewModel) {
        const l = entry.lockupViewModel;
        const vid = l.contentId;
        if (typeof vid !== 'string' || !VIDEO_ID_RE.test(vid) || seen.has(vid)) continue;
        const title = l?.metadata?.lockupMetadataViewModel?.title?.content || '';
        if (!title) continue;
        seen.add(vid);
        const rows =
          l?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows ||
          [];
        const channelName = rows[0]?.metadataParts?.[0]?.text?.content || 'Canal de YouTube';
        const statsParts = rows[1]?.metadataParts || [];
        const views = statsParts[0]?.text?.content || '';
        const published =
          statsParts[1]?.accessibilityLabel || statsParts[1]?.text?.content || '';
        const thumbs = l?.contentImage?.thumbnailViewModel?.image?.sources || [];
        const overlays = l?.contentImage?.thumbnailViewModel?.overlays || [];
        const badgeText =
          overlays
            .flatMap((o: any) => o?.thumbnailBottomOverlayViewModel?.badges || [])
            .map((b: any) => b?.thumbnailBadgeViewModel?.text || '')
            .find((t: string) => Boolean(t)) || '';
        const isLive = /en vivo|directo|live/i.test(badgeText);
        const avatarSources =
          l?.metadata?.lockupMetadataViewModel?.image?.decoratedAvatarViewModel?.avatar
            ?.avatarViewModel?.image?.sources || [];
        relatedVideos.push({
          id: vid,
          title,
          channelName,
          channelId: '',
          channelAvatar: sanitizeImageUrl(avatarSources[avatarSources.length - 1]?.url),
          thumbnail:
            sanitizeImageUrl(thumbs[thumbs.length - 1]?.url) ||
            `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          duration: badgeText,
          views,
          published,
          description: '',
          isLive,
        });
      }
      if (relatedVideos.length >= 16) break;
    }

    const details: VideoDetails = {
      id,
      title: vd?.title || extractText(primaryInfo?.title) || `Video ${id}`,
      channelName: vd?.author || extractText(ownerRenderer?.title) || 'Canal de YouTube',
      channelId: vd?.channelId || ownerRenderer?.navigationEndpoint?.browseEndpoint?.browseId || '',
      channelAvatar,
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      duration: vd?.isLiveContent ? 'EN VIVO' : formatDurationSeconds(vd?.lengthSeconds),
      views: formatViewCount(vd?.viewCount) || extractText(primaryInfo?.viewCount?.videoViewCountRenderer?.shortViewCount),
      published: extractText(primaryInfo?.relativeDateText) || micro?.publishDate || '',
      publishDate: micro?.publishDate || '',
      description: vd?.shortDescription || extractText(secondaryInfo?.attributedDescription?.content) || '',
      isLive: Boolean(vd?.isLiveContent),
      subscriberCount,
      likes,
      relatedVideos,
    };

    if (!vd?.title) {
      const oembed = await fetchYouTubeOEmbed(id);
      if (oembed?.title) {
        details.title = oembed.title;
        details.channelName = oembed.channelName || details.channelName;
      }
    }

    setCache(videoCache, id, details, 15 * 60 * 1000);
    return details;
  } finally {
    clearTimeout(timeout);
  }
}

const CATEGORY_QUERIES: Record<string, string> = {
  todo: 'documentales tecnologia ciencia musica popular',
  tendencias: 'tendencias virales 2026 español',
  musica: 'musica pop rock indie en vivo oficiales',
  tecnologia: 'tecnologia hardware reviews español',
  juegos: 'videojuegos gameplay analisis español',
  ciencia: 'ciencia divulgacion fisica astronomia español',
  documentales: 'documental completo naturaleza historia español',
  noticias: 'noticias actualidad mundo español hoy',
  deportes: 'resumen futbol deportes mejores jugadas',
  cine: 'trailers peliculas cine analisis español',
  podcast: 'podcast entrevistas completas español',
  cocina: 'recetas cocina facil gourmet español',
  programacion: 'programacion desarrollo web tutorial español',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATA_DIR = path.resolve(__dirname, '.data');
const CHAT_FILE = path.resolve(DATA_DIR, 'chat.json');
const ADMIN_EMAIL = (process.env.CHAT_ADMIN_EMAIL || 'pablomontess666@gmail.com').trim().toLowerCase();
const ONLINE_TTL_MS = 15000;
const ADMIN_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const ADMIN_RATE_WINDOW_MS = 10 * 60 * 1000;
const ADMIN_MAX_ATTEMPTS = 8;

interface ChatUser {
  id: string;
  name: string;
  color: string;
  joinedAt: number;
  lastSeenAt: number;
  isOwner?: boolean;
}

interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userColor: string;
  text: string;
  createdAt: number;
}

interface AdminAuthRecord {
  salt: string;
  hash: string;
  claimedAt: number;
}

interface ChatStore {
  users: ChatUser[];
  messages: ChatMessage[];
  adminAuth?: AdminAuthRecord | null;
}

const AVATAR_PALETTE = [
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

function pickColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function hashEmailToId(email: string): string {
  return crypto.createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 16);
}

const ADMIN_USER_ID = hashEmailToId(ADMIN_EMAIL);

function sanitizeDisplayName(raw: string): string {
  const withoutEmail = raw.includes('@') ? raw.split('@')[0] : raw;
  const collapsed = withoutEmail.replace(/\s+/g, ' ').trim();
  return collapsed.slice(0, 32) || 'Usuario';
}

function formatPublicUser(user: ChatUser): ChatUser {
  return {
    id: user.id,
    name: sanitizeDisplayName(user.name),
    color: user.color,
    joinedAt: user.joinedAt,
    lastSeenAt: user.lastSeenAt,
    ...(user.id === ADMIN_USER_ID ? { isOwner: true } : {}),
  };
}

function formatPublicMessage(msg: ChatMessage): ChatMessage {
  return {
    ...msg,
    userName: sanitizeDisplayName(msg.userName),
  };
}

function getEnvAdminPassword(): string {
  return (process.env.CHAT_ADMIN_PASSWORD || '').trim();
}

function hashPasswordScrypt(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordTimingSafe(candidate: string, expectedPlain: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expectedPlain).digest();
  return crypto.timingSafeEqual(a, b);
}

function verifyAdminPassword(candidate: string, store: ChatStore): boolean {
  const envPass = getEnvAdminPassword();
  if (envPass) {
    return verifyPasswordTimingSafe(candidate, envPass);
  }
  if (!store.adminAuth?.salt || !store.adminAuth?.hash) return false;
  const computed = hashPasswordScrypt(candidate, store.adminAuth.salt).hash;
  const a = Buffer.from(computed, 'hex');
  const b = Buffer.from(store.adminAuth.hash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function loadChatStore(): ChatStore {
  try {
    if (fs.existsSync(CHAT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CHAT_FILE, 'utf8'));
      const rawAdmin = parsed.adminAuth;
      const adminAuth: AdminAuthRecord | null =
        rawAdmin &&
        typeof rawAdmin.salt === 'string' &&
        typeof rawAdmin.hash === 'string' &&
        typeof rawAdmin.claimedAt === 'number'
          ? { salt: rawAdmin.salt, hash: rawAdmin.hash, claimedAt: rawAdmin.claimedAt }
          : null;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        adminAuth,
      };
    }
  } catch {
    // Start fresh if store is unreadable
  }
  return { users: [], messages: [], adminAuth: null };
}

function saveChatStore(store: ChatStore) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${CHAT_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpFile, CHAT_FILE);
  } catch {
    // Continue operating in-memory if disk write fails
  }
}

const chatStore: ChatStore = loadChatStore();
const lastMsgTimeByUser = new Map<string, number>();
const lastActiveByUser = new Map<string, number>();
const adminSessions = new Map<string, number>(); // tokenHash -> expiresAt
const adminAttemptsByIp = new Map<string, number[]>();

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function extractBearerToken(req: express.Request): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

function isValidAdminSession(token: string): boolean {
  if (!token || token.length < 32) return false;
  const key = hashToken(token);
  const expiresAt = adminSessions.get(key);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    adminSessions.delete(key);
    return false;
  }
  return true;
}

function createAdminSession(): { token: string; expiresAt: number } {
  const now = Date.now();
  for (const [k, exp] of adminSessions) {
    if (now > exp) adminSessions.delete(k);
  }
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = now + ADMIN_SESSION_TTL_MS;
  adminSessions.set(hashToken(token), expiresAt);
  return { token, expiresAt };
}

function checkAdminRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = (adminAttemptsByIp.get(ip) || []).filter((t) => now - t < ADMIN_RATE_WINDOW_MS);
  if (prev.length >= ADMIN_MAX_ATTEMPTS) {
    adminAttemptsByIp.set(ip, prev);
    return false;
  }
  prev.push(now);
  adminAttemptsByIp.set(ip, prev);
  return true;
}

interface SseClient {
  id: string;
  userId: string | null;
  res: express.Response;
}

const sseClients = new Set<SseClient>();

function getOnlineUserIds(): string[] {
  const now = Date.now();
  const set = new Set<string>();
  for (const c of sseClients) {
    if (c.userId) set.add(c.userId);
  }
  for (const [userId, lastAt] of lastActiveByUser) {
    if (now - lastAt <= ONLINE_TTL_MS) {
      set.add(userId);
    } else {
      lastActiveByUser.delete(userId);
    }
  }
  return Array.from(set).sort();
}

function broadcastEvent(event: string, payload: unknown) {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.res.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

let lastOnlineSignature = '';
function broadcastPresenceIfChanged(force = false) {
  const ids = getOnlineUserIds();
  const sig = ids.join(',');
  if (force || sig !== lastOnlineSignature) {
    lastOnlineSignature = sig;
    broadcastEvent('presence:update', { onlineUserIds: ids });
  }
}

setInterval(() => {
  if (sseClients.size > 0 || lastActiveByUser.size > 0) {
    broadcastPresenceIfChanged(false);
  }
}, 10000).unref();

function markUserActive(userId: string | null) {
  if (!userId || !/^[a-f0-9]{16}$/.test(userId)) return;
  const now = Date.now();
  lastActiveByUser.set(userId, now);
  const existing = chatStore.users.find((u) => u.id === userId);
  if (existing) {
    existing.lastSeenAt = now;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Real-time community chat endpoints
  app.get('/api/chat/state', (req, res) => {
    const rawUserId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
    if (/^[a-f0-9]{16}$/.test(rawUserId) && chatStore.users.some((u) => u.id === rawUserId)) {
      markUserActive(rawUserId);
      broadcastPresenceIfChanged(false);
    }
    res.json({
      users: chatStore.users.map(formatPublicUser),
      messages: chatStore.messages.map(formatPublicMessage),
      onlineUserIds: getOnlineUserIds(),
    });
  });

  app.get('/api/chat/stream', (req, res) => {
    const rawUserId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
    const validUserId = /^[a-f0-9]{16}$/.test(rawUserId) ? rawUserId : null;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const client: SseClient = {
      id: crypto.randomUUID(),
      userId: validUserId,
      res,
    };
    sseClients.add(client);

    if (validUserId) {
      markUserActive(validUserId);
    }

    // Send initial authoritative state (all registered users + all saved messages)
    res.write(
      `event: init\ndata: ${JSON.stringify({
        users: chatStore.users.map(formatPublicUser),
        messages: chatStore.messages.map(formatPublicMessage),
        onlineUserIds: getOnlineUserIds(),
      })}\n\n`
    );

    if (validUserId) {
      broadcastPresenceIfChanged(true);
    }

    const heartbeat = setInterval(() => {
      try {
        if (validUserId) markUserActive(validUserId);
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(client);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(client);
      if (validUserId) {
        // Clear polling TTL only if user has no remaining SSE sockets
        const stillOpen = Array.from(sseClients).some((c) => c.userId === validUserId);
        if (!stillOpen) {
          lastActiveByUser.delete(validUserId);
        }
        broadcastPresenceIfChanged(true);
      }
    });
  });

  function upsertChatUser(rawEmail: string, rawName = ''): { user: ChatUser; isNew: boolean } {
    const cleanedInput = rawName ? sanitizeDisplayName(rawName) : '';
    const fallbackName = sanitizeDisplayName(rawEmail);
    const id = hashEmailToId(rawEmail);
    const now = Date.now();

    let user = chatStore.users.find((u) => u.id === id);
    const isNew = !user;
    let nameChanged = false;
    if (user) {
      user.lastSeenAt = now;
      if (cleanedInput && cleanedInput !== user.name) {
        user.name = cleanedInput;
        nameChanged = true;
        for (const msg of chatStore.messages) {
          if (msg.userId === user.id) {
            msg.userName = cleanedInput;
          }
        }
      }
    } else {
      user = {
        id,
        name: cleanedInput || fallbackName,
        color: pickColor(rawEmail),
        joinedAt: now,
        lastSeenAt: now,
      };
      chatStore.users.push(user);
    }

    markUserActive(user.id);
    saveChatStore(chatStore);
    const publicUser = formatPublicUser(user);
    if (isNew) {
      broadcastEvent('user:joined', { user: publicUser });
    } else if (nameChanged) {
      broadcastEvent('user:updated', { user: publicUser });
    }
    broadcastPresenceIfChanged(false);
    return { user: publicUser, isNew };
  }

  app.post('/api/chat/register', (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!EMAIL_RE.test(rawEmail) || rawEmail.length > 160) {
      return res.status(400).json({ error: 'Correo electrónico inválido.' });
    }

    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const { user } = upsertChatUser(rawEmail, rawName);

    return res.json({
      user,
      users: chatStore.users.map(formatPublicUser),
      messages: chatStore.messages.map(formatPublicMessage),
      onlineUserIds: getOnlineUserIds(),
    });
  });

  // Admin moderation status & authentication (only ADMIN_EMAIL account is eligible)
  app.post('/api/chat/admin/status', (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const isOwner = Boolean(EMAIL_RE.test(rawEmail) && hashEmailToId(rawEmail) === ADMIN_USER_ID);
    const fromEnv = Boolean(getEnvAdminPassword());
    const configured = fromEnv || Boolean(chatStore.adminAuth?.hash);
    const token = extractBearerToken(req);
    const authenticated = isOwner && isValidAdminSession(token);
    return res.json({ isOwner, configured, fromEnv, authenticated });
  });

  app.post('/api/chat/admin/claim', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAdminRateLimit(ip)) {
      return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
    }

    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!EMAIL_RE.test(rawEmail) || hashEmailToId(rawEmail) !== ADMIN_USER_ID) {
      return res.status(403).json({ error: 'Esta cuenta no tiene permisos de administrador.' });
    }

    if (getEnvAdminPassword() || chatStore.adminAuth?.hash) {
      return res.status(409).json({ error: 'La clave de administrador ya fue configurada.' });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ error: 'La clave debe tener al menos 6 caracteres.' });
    }

    const { salt, hash } = hashPasswordScrypt(password);
    chatStore.adminAuth = { salt, hash, claimedAt: Date.now() };
    saveChatStore(chatStore);

    const session = createAdminSession();
    return res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      configured: true,
      authenticated: true,
    });
  });

  app.post('/api/chat/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAdminRateLimit(ip)) {
      return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
    }

    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!EMAIL_RE.test(rawEmail) || hashEmailToId(rawEmail) !== ADMIN_USER_ID) {
      return res.status(403).json({ error: 'Esta cuenta no tiene permisos de administrador.' });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 128 || !verifyAdminPassword(password, chatStore)) {
      return res.status(401).json({ error: 'Clave de administrador incorrecta.' });
    }

    const session = createAdminSession();
    return res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      configured: true,
      authenticated: true,
    });
  });

  app.post('/api/chat/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      adminSessions.delete(hashToken(token));
    }
    return res.json({ ok: true });
  });

  app.post('/api/chat/messages', (req, res) => {
    const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';

    let user = /^[a-f0-9]{16}$/.test(userId)
      ? chatStore.users.find((u) => u.id === userId)
      : undefined;

    // Self-heal cleanly if the server restarted and the user sent their active email
    if (!user && EMAIL_RE.test(rawEmail) && rawEmail.length <= 160) {
      const upserted = upsertChatUser(rawEmail).user;
      user = chatStore.users.find((u) => u.id === upserted.id);
    }

    if (!user) {
      return res.status(401).json({ error: 'Ingresa tu correo en el chat para enviar mensajes.' });
    }

    const codePointCount = Array.from(rawText).length;
    if (codePointCount === 0 || codePointCount > 500 || rawText.length > 2000) {
      return res.status(400).json({ error: 'El mensaje debe tener entre 1 y 500 caracteres.' });
    }

    const now = Date.now();
    const last = lastMsgTimeByUser.get(user.id) || 0;
    if (now - last < 150) {
      return res.status(429).json({ error: 'Espera un momento antes de enviar otro mensaje.' });
    }
    lastMsgTimeByUser.set(user.id, now);

    user.lastSeenAt = now;
    markUserActive(user.id);
    const message: ChatMessage = {
      id: `m_${now}_${crypto.randomBytes(4).toString('hex')}`,
      userId: user.id,
      userName: user.name,
      userColor: user.color,
      text: rawText,
      createdAt: now,
    };

    // Keep all messages indefinitely until deleted by the authorized admin account
    chatStore.messages.push(message);
    saveChatStore(chatStore);

    broadcastEvent('message:created', { message });
    broadcastPresenceIfChanged(false);
    return res.status(201).json({ message, user: formatPublicUser(user) });
  });

  // Admin-only: delete a single message
  app.delete('/api/chat/messages/:id', (req, res) => {
    const token = extractBearerToken(req);
    if (!isValidAdminSession(token)) {
      return res.status(403).json({
        error: 'Solo la cuenta administradora autorizada puede borrar mensajes.',
      });
    }

    const messageId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!/^m_\d+_[a-f0-9]{8}$/.test(messageId)) {
      return res.status(400).json({ error: 'Identificador de mensaje inválido.' });
    }

    const idx = chatStore.messages.findIndex((m) => m.id === messageId);
    if (idx === -1) {
      return res.status(404).json({ error: 'Mensaje no encontrado.' });
    }

    chatStore.messages.splice(idx, 1);
    saveChatStore(chatStore);
    broadcastEvent('message:deleted', { id: messageId });
    return res.json({ ok: true, id: messageId });
  });

  // Admin-only: clear all messages (registered users are always preserved)
  app.delete('/api/chat/messages', (req, res) => {
    const token = extractBearerToken(req);
    if (!isValidAdminSession(token)) {
      return res.status(403).json({
        error: 'Solo la cuenta administradora autorizada puede borrar el chat.',
      });
    }

    chatStore.messages = [];
    saveChatStore(chatStore);
    broadcastEvent('messages:cleared', {});
    return res.json({ ok: true });
  });

  app.get('/api/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQ || rawQ.length > 200) {
      return res.status(400).json({ error: 'Consulta inválida.' });
    }

    const directId = extractYouTubeId(rawQ);
    if (directId) {
      return res.json({ directVideoId: directId, videos: [] });
    }

    const sortRecent = req.query.sort === 'recent';

    try {
      const videos = sortRecent
        ? await fetchRecentCategoryVideos(rawQ)
        : await fetchYouTubeSearch(rawQ);
      return res.json({ videos, source: 'live', sort: sortRecent ? 'recent' : 'relevance' });
    } catch (err) {
      console.error('[search error]', err instanceof Error ? err.message : String(err));
      return res.status(502).json({
        error: 'No se pudo consultar el catálogo en este momento.',
        videos: [],
        source: 'unavailable',
      });
    }
  });

  app.get('/api/category', async (req, res) => {
    const rawCat = typeof req.query.name === 'string' ? req.query.name.trim().toLowerCase() : 'todo';
    const query = CATEGORY_QUERIES[rawCat] || CATEGORY_QUERIES.todo;
    const sortRecent = req.query.sort !== 'relevance';

    try {
      const videos = sortRecent
        ? await fetchRecentCategoryVideos(query)
        : await fetchYouTubeSearch(query);
      return res.json({
        category: rawCat,
        sort: sortRecent ? 'recent' : 'relevance',
        videos,
        source: 'live',
      });
    } catch (err) {
      console.error('[category error]', err instanceof Error ? err.message : String(err));
      return res.status(502).json({
        error: 'No se pudo cargar la categoría en este momento.',
        category: rawCat,
        videos: [],
        source: 'unavailable',
      });
    }
  });

  app.get('/api/video', async (req, res) => {
    const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    if (!VIDEO_ID_RE.test(id)) {
      return res.status(400).json({ error: 'Identificador de video inválido.' });
    }

    try {
      const details = await fetchYouTubeVideoDetails(id);
      return res.json({ video: details, source: 'live' });
    } catch (err) {
      console.error('[video error]', err instanceof Error ? err.message : String(err));
      const oembed = await fetchYouTubeOEmbed(id);
      if (oembed) {
        return res.json({
          video: {
            id,
            title: oembed.title || `Video ${id}`,
            channelName: oembed.channelName || 'Canal de YouTube',
            channelId: '',
            channelAvatar: '',
            thumbnail: oembed.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            duration: '',
            views: '',
            published: '',
            publishDate: '',
            description: '',
            isLive: false,
            subscriberCount: '',
            likes: '',
            relatedVideos: [],
          },
          source: 'oembed',
        });
      }
      return res.status(502).json({
        error: 'No se pudieron obtener los detalles del video.',
        source: 'unavailable',
      });
    }
  });

  app.get('/api/resolve', async (req, res) => {
    const raw = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const id = extractYouTubeId(raw);
    if (!id) {
      return res.status(400).json({ error: 'El enlace no parece ser un video válido de YouTube.' });
    }
    const oembed = await fetchYouTubeOEmbed(id);
    return res.json({
      id,
      title: oembed?.title || '',
      channelName: oembed?.channelName || '',
      thumbnail: oembed?.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    });
  });

  if (!isProduction) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // Prevent Vite's dev client from attempting a failing HMR WebSocket in preview proxies
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PSMTube server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
