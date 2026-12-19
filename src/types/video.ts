export interface VideoItem {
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

export interface VideoDetails extends VideoItem {
  subscriberCount: string;
  likes: string;
  publishDate: string;
  relatedVideos: VideoItem[];
}

export interface ChannelSubscription {
  channelId: string;
  channelName: string;
  channelAvatar: string;
  subscribedAt: number;
}

export interface UserPlaylist {
  id: string;
  name: string;
  createdAt: number;
  videos: VideoItem[];
}

export interface VideoNote {
  id: string;
  videoId: string;
  seconds: number;
  text: string;
  createdAt: number;
}

export interface PlayerSettings {
  theme: 'dark' | 'light';
  autoplayNext: boolean;
  hideLiveBadges: boolean;
  hideRelated: boolean;
  disableAnnotations: boolean;
  useNoCookie: boolean;
}

export type AppView =
  | 'home'
  | 'trending'
  | 'search'
  | 'watch'
  | 'subscriptions'
  | 'history'
  | 'watchLater'
  | 'liked'
  | 'playlist';

export interface CategoryOption {
  id: string;
  label: string;
}

export const CATEGORIES: CategoryOption[] = [
  { id: 'todo', label: 'Todo' },
  { id: 'musica', label: 'Música' },
  { id: 'tecnologia', label: 'Tecnología' },
  { id: 'juegos', label: 'Videojuegos' },
  { id: 'ciencia', label: 'Ciencia' },
  { id: 'documentales', label: 'Documentales' },
  { id: 'noticias', label: 'Noticias' },
  { id: 'deportes', label: 'Deportes' },
  { id: 'cine', label: 'Cine' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'cocina', label: 'Cocina' },
  { id: 'programacion', label: 'Programación' },
];
