import { useCallback, useEffect, useState } from 'react';
import {
  ChannelSubscription,
  PlayerSettings,
  UserPlaylist,
  VideoItem,
  VideoNote,
} from '../types/video';

const ACTIVE_EMAIL_KEY = 'purotube_active_email_v1';
const PROFILES_KEY = 'purotube_profiles_v1';
const SETTINGS_KEY = 'purotube_settings_v1';

interface ProfileLibraryData {
  history: VideoItem[];
  watchLater: VideoItem[];
  liked: VideoItem[];
  subscriptions: ChannelSubscription[];
  playlists: UserPlaylist[];
  notes: VideoNote[];
}

const EMPTY_LIBRARY: ProfileLibraryData = {
  history: [],
  watchLater: [],
  liked: [],
  subscriptions: [],
  playlists: [],
  notes: [],
};

const DEFAULT_SETTINGS: PlayerSettings = {
  theme: 'dark',
  autoplayNext: true,
  hideLiveBadges: false,
  hideRelated: false,
  disableAnnotations: true,
  useNoCookie: true,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function profileStorageKey(email: string | null): string {
  return email ? `purotube_profile_${email}` : 'purotube_guest_library_v1';
}

function loadProfileData(email: string | null): ProfileLibraryData {
  if (!email) {
    const existing = readStorage<Partial<ProfileLibraryData> | null>(
      profileStorageKey(null),
      null
    );
    if (existing) {
      return {
        history: Array.isArray(existing.history) ? existing.history : [],
        watchLater: Array.isArray(existing.watchLater) ? existing.watchLater : [],
        liked: Array.isArray(existing.liked) ? existing.liked : [],
        subscriptions: Array.isArray(existing.subscriptions) ? existing.subscriptions : [],
        playlists: Array.isArray(existing.playlists) ? existing.playlists : [],
        notes: Array.isArray(existing.notes) ? existing.notes : [],
      };
    }
    // Migrate previous v1 keys if present
    return {
      history: readStorage('purotube_history_v1', []),
      watchLater: readStorage('purotube_watch_later_v1', []),
      liked: readStorage('purotube_liked_v1', []),
      subscriptions: readStorage('purotube_subscriptions_v1', []),
      playlists: readStorage('purotube_playlists_v1', []),
      notes: readStorage('purotube_notes_v1', []),
    };
  }

  const saved = readStorage<Partial<ProfileLibraryData> | null>(profileStorageKey(email), null);
  if (!saved) return { ...EMPTY_LIBRARY };
  return {
    history: Array.isArray(saved.history) ? saved.history : [],
    watchLater: Array.isArray(saved.watchLater) ? saved.watchLater : [],
    liked: Array.isArray(saved.liked) ? saved.liked : [],
    subscriptions: Array.isArray(saved.subscriptions) ? saved.subscriptions : [],
    playlists: Array.isArray(saved.playlists) ? saved.playlists : [],
    notes: Array.isArray(saved.notes) ? saved.notes : [],
  };
}

export function useLibrary() {
  const [activeEmail, setActiveEmail] = useState<string | null>(() =>
    readStorage<string | null>(ACTIVE_EMAIL_KEY, null)
  );
  const [profiles, setProfiles] = useState<string[]>(() =>
    readStorage<string[]>(PROFILES_KEY, [])
  );
  const [data, setData] = useState<ProfileLibraryData>(() => loadProfileData(activeEmail));
  const [settings, setSettings] = useState<PlayerSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readStorage<Partial<PlayerSettings>>(SETTINGS_KEY, {}),
  }));

  useEffect(() => {
    writeStorage(ACTIVE_EMAIL_KEY, activeEmail);
  }, [activeEmail]);

  useEffect(() => {
    writeStorage(PROFILES_KEY, profiles);
  }, [profiles]);

  useEffect(() => {
    writeStorage(profileStorageKey(activeEmail), data);
  }, [activeEmail, data]);

  useEffect(() => {
    writeStorage(SETTINGS_KEY, settings);
  }, [settings]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const signInWithEmail = useCallback((rawEmail: string): boolean => {
    const normalized = rawEmail.trim().toLowerCase();
    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return false;
    setProfiles((prev) => (prev.includes(normalized) ? prev : [normalized, ...prev]));
    setActiveEmail(normalized);
    setData(loadProfileData(normalized));
    return true;
  }, []);

  const signOut = useCallback(() => {
    setActiveEmail(null);
    setData(loadProfileData(null));
  }, []);

  const addToHistory = useCallback((video: VideoItem) => {
    setData((prev) => ({
      ...prev,
      history: [video, ...prev.history.filter((item) => item.id !== video.id)].slice(0, 150),
    }));
  }, []);

  const removeFromHistory = useCallback((videoId: string) => {
    setData((prev) => ({
      ...prev,
      history: prev.history.filter((item) => item.id !== videoId),
    }));
  }, []);

  const clearHistory = useCallback(() => {
    setData((prev) => ({ ...prev, history: [] }));
  }, []);

  const toggleWatchLater = useCallback((video: VideoItem): boolean => {
    let added = false;
    setData((prev) => {
      if (prev.watchLater.some((v) => v.id === video.id)) {
        added = false;
        return { ...prev, watchLater: prev.watchLater.filter((v) => v.id !== video.id) };
      }
      added = true;
      return { ...prev, watchLater: [video, ...prev.watchLater] };
    });
    return added;
  }, []);

  const isInWatchLater = useCallback(
    (videoId: string) => data.watchLater.some((v) => v.id === videoId),
    [data.watchLater]
  );

  const toggleLiked = useCallback((video: VideoItem): boolean => {
    let added = false;
    setData((prev) => {
      if (prev.liked.some((v) => v.id === video.id)) {
        added = false;
        return { ...prev, liked: prev.liked.filter((v) => v.id !== video.id) };
      }
      added = true;
      return { ...prev, liked: [video, ...prev.liked] };
    });
    return added;
  }, []);

  const isLiked = useCallback(
    (videoId: string) => data.liked.some((v) => v.id === videoId),
    [data.liked]
  );

  const toggleSubscription = useCallback(
    (channel: { channelId?: string; channelName: string; channelAvatar?: string }): boolean => {
      const key = channel.channelId || channel.channelName.toLowerCase();
      let subscribed = false;
      setData((prev) => {
        if (
          prev.subscriptions.some(
            (s) => s.channelId === key || s.channelName === channel.channelName
          )
        ) {
          subscribed = false;
          return {
            ...prev,
            subscriptions: prev.subscriptions.filter(
              (s) => s.channelId !== key && s.channelName !== channel.channelName
            ),
          };
        }
        subscribed = true;
        return {
          ...prev,
          subscriptions: [
            {
              channelId: key,
              channelName: channel.channelName,
              channelAvatar: channel.channelAvatar || '',
              subscribedAt: Date.now(),
            },
            ...prev.subscriptions,
          ],
        };
      });
      return subscribed;
    },
    []
  );

  const isSubscribed = useCallback(
    (channelId: string, channelName: string) =>
      data.subscriptions.some(
        (s) => (channelId && s.channelId === channelId) || s.channelName === channelName
      ),
    [data.subscriptions]
  );

  const createPlaylist = useCallback((name: string, initialVideos: VideoItem[] = []): UserPlaylist | null => {
    const clean = name.trim();
    if (!clean) return null;
    const seen = new Set<string>();
    const uniqueVideos = initialVideos.filter((v) => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      return true;
    });
    const pl: UserPlaylist = {
      id: `pl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: clean,
      createdAt: Date.now(),
      videos: uniqueVideos,
    };
    setData((prev) => ({ ...prev, playlists: [pl, ...prev.playlists] }));
    return pl;
  }, []);

  const renamePlaylist = useCallback((playlistId: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setData((prev) => ({
      ...prev,
      playlists: prev.playlists.map((p) => (p.id === playlistId ? { ...p, name: clean } : p)),
    }));
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    setData((prev) => ({
      ...prev,
      playlists: prev.playlists.filter((p) => p.id !== playlistId),
    }));
  }, []);

  const toggleVideoInPlaylist = useCallback((playlistId: string, video: VideoItem): boolean => {
    let added = false;
    setData((prev) => ({
      ...prev,
      playlists: prev.playlists.map((p) => {
        if (p.id !== playlistId) return p;
        if (p.videos.some((v) => v.id === video.id)) {
          added = false;
          return { ...p, videos: p.videos.filter((v) => v.id !== video.id) };
        }
        added = true;
        return { ...p, videos: [video, ...p.videos] };
      }),
    }));
    return added;
  }, []);

  const addNote = useCallback((videoId: string, seconds: number, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const note: VideoNote = {
      id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      videoId,
      seconds: Math.max(0, Math.floor(seconds)),
      text: clean,
      createdAt: Date.now(),
    };
    setData((prev) => ({
      ...prev,
      notes: [...prev.notes, note].sort((a, b) => a.seconds - b.seconds),
    }));
  }, []);

  const deleteNote = useCallback((noteId: string) => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== noteId),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<PlayerSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const exportLibraryJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        email: activeEmail,
        ...data,
        settings,
      },
      null,
      2
    );
  }, [activeEmail, data, settings]);

  const importLibraryJson = useCallback((raw: string): boolean => {
    try {
      const parsed = JSON.parse(raw);
      setData((prev) => ({
        history: Array.isArray(parsed.history) ? parsed.history : prev.history,
        watchLater: Array.isArray(parsed.watchLater) ? parsed.watchLater : prev.watchLater,
        liked: Array.isArray(parsed.liked) ? parsed.liked : prev.liked,
        subscriptions: Array.isArray(parsed.subscriptions)
          ? parsed.subscriptions
          : prev.subscriptions,
        playlists: Array.isArray(parsed.playlists) ? parsed.playlists : prev.playlists,
        notes: Array.isArray(parsed.notes) ? parsed.notes : prev.notes,
      }));
      if (parsed.settings && typeof parsed.settings === 'object') {
        setSettings((prev) => ({ ...prev, ...parsed.settings }));
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    activeEmail,
    profiles,
    signInWithEmail,
    signOut,
    history: data.history,
    watchLater: data.watchLater,
    liked: data.liked,
    subscriptions: data.subscriptions,
    playlists: data.playlists,
    notes: data.notes,
    settings,
    addToHistory,
    removeFromHistory,
    clearHistory,
    toggleWatchLater,
    isInWatchLater,
    toggleLiked,
    isLiked,
    toggleSubscription,
    isSubscribed,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    toggleVideoInPlaylist,
    addNote,
    deleteNote,
    updateSettings,
    exportLibraryJson,
    importLibraryJson,
  };
}
