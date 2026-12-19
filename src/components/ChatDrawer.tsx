import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Heart,
  Lock,
  MessageSquare,
  PartyPopper,
  Pencil,
  Send,
  ShieldCheck,
  Smile,
  Sparkles,
  ThumbsUp,
  Trash2,
  Unlock,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { ChatMessage, ChatUser } from '../hooks/useCommunityChat';
import { getChannelInitials } from '../utils/youtube';

const RECENT_EMOJIS_KEY = 'psmtube_recent_emojis_v1';

interface EmojiCategory {
  id: string;
  label: string;
  icon: typeof Smile;
  emojis: string[];
}

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'caras',
    label: 'Caras',
    icon: Smile,
    emojis: [
      '😀', '😄', '😁', '😂', '🤣', '😊', '😉', '😍',
      '😘', '🥰', '😎', '🤩', '🤔', '😅', '😭', '😢',
      '😡', '🤯', '😱', '🥳', '😴', '🤗', '🫡', '😇',
      '🤪', '😜', '😏', '😬', '🥺', '😤', '🤧', '🤠',
      '😌', '😋', '🙃', '😶‍🌫️', '🫠', '🤭', '🤫', '🤓',
    ],
  },
  {
    id: 'gestos',
    label: 'Gestos',
    icon: ThumbsUp,
    emojis: [
      '👍', '👎', '👋', '🙏', '👏', '🙌', '🤝', '💪',
      '✌️', '🤞', '🤟', '🤘', '👌', '🤏', '☝️', '👆',
      '👇', '👉', '👈', '🫶', '🤙', '✊', '👊', '🤜',
      '🤛', '🖐️', '✋', '💅', '🤦', '🤷', '🙋', '💃',
    ],
  },
  {
    id: 'corazones',
    label: 'Corazones',
    icon: Heart,
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍',
      '🩷', '💖', '💗', '💓', '💘', '💝', '❤️‍🔥', '💔',
      '💕', '💞', '✨', '⭐', '🌟', '💫', '⚡', '🔥',
    ],
  },
  {
    id: 'fiesta',
    label: 'Ocio',
    icon: PartyPopper,
    emojis: [
      '🎉', '🎊', '🎈', '🎁', '🎵', '🎶', '🎧', '🎤',
      '🎸', '🎬', '📺', '🎮', '🏆', '🥇', '⚽', '🏀',
      '🍕', '🍔', '🍟', '🌮', '☕', '🍺', '🍿', '🎂',
    ],
  },
  {
    id: 'simbolos',
    label: 'Más',
    icon: Sparkles,
    emojis: [
      '✅', '❌', '⚠️', '💯', '🚀', '💎', '📱', '💻',
      '🔔', '📌', '💬', '🕒', '☀️', '🌙', '🌈', '🐶',
      '🐱', '🦁', '🌹', '🍀', '🎯', '👀', '💀', '👑',
    ],
  },
];

function loadRecentEmojis(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_EMOJIS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, 24)
      : [];
  } catch {
    return [];
  }
}

function saveRecentEmoji(emoji: string, prev: string[]): string[] {
  const next = [emoji, ...prev.filter((item) => item !== emoji)].slice(0, 24);
  try {
    window.localStorage.setItem(RECENT_EMOJIS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

interface ChatDrawerProps {
  open: boolean;
  activeEmail: string | null;
  currentUser: ChatUser | null;
  users: ChatUser[];
  messages: ChatMessage[];
  onlineUserIds: string[];
  error: string;
  sending: boolean;
  isOwnerAccount: boolean;
  adminConfigured: boolean;
  isAdminAuthenticated: boolean;
  adminBusy: boolean;
  adminError: string;
  onClose: () => void;
  onSendMessage: (text: string) => Promise<boolean>;
  onSignIn: (email: string) => boolean;
  onRegisterEmail: (email: string, name?: string) => Promise<ChatUser | null>;
  onUpdateName: (name: string) => Promise<boolean>;
  onClearError: () => void;
  onClearAdminError: () => void;
  onClaimAdminPassword: (password: string) => Promise<boolean>;
  onLoginAdmin: (password: string) => Promise<boolean>;
  onLogoutAdmin: () => void;
  onDeleteMessage: (messageId: string) => Promise<boolean>;
  onClearAllMessages: () => Promise<boolean>;
}

function formatClock(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function ChatDrawer({
  open,
  activeEmail,
  currentUser,
  users,
  messages,
  onlineUserIds,
  error,
  sending,
  isOwnerAccount,
  adminConfigured,
  isAdminAuthenticated,
  adminBusy,
  adminError,
  onClose,
  onSendMessage,
  onSignIn,
  onRegisterEmail,
  onUpdateName,
  onClearError,
  onClearAdminError,
  onClaimAdminPassword,
  onLoginAdmin,
  onLogoutAdmin,
  onDeleteMessage,
  onClearAllMessages,
}: ChatDrawerProps) {
  const [tab, setTab] = useState<'messages' | 'users'>('messages');
  const [draft, setDraft] = useState('');
  const [quickName, setQuickName] = useState('');
  const [quickEmail, setQuickEmail] = useState('');
  const [quickJoinError, setQuickJoinError] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiCat, setEmojiCat] = useState<string>('caras');
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() =>
    typeof window !== 'undefined' ? loadRecentEmojis() : []
  );

  // Admin inline UI states
  const [showAdminForm, setShowAdminForm] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && tab === 'messages') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    if (!open || tab !== 'messages') {
      setEmojiOpen(false);
      setConfirmClearAll(false);
      setConfirmDeleteId(null);
    }
  }, [open, tab, messages.length]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      setShowAdminForm(false);
      setAdminPassword('');
    }
  }, [isAdminAuthenticated]);

  if (!open) return null;

  const canCompose = Boolean(currentUser || activeEmail);

  const handleInsertEmoji = (emoji: string) => {
    onClearError();
    setRecentEmojis((prev) => saveRecentEmoji(emoji, prev));

    const input = inputRef.current;
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    if (input && typeof input.selectionStart === 'number' && typeof input.selectionEnd === 'number') {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
      if (Array.from(next).length <= 500) {
        setDraft(next);
        if (!isCoarsePointer) {
          window.requestAnimationFrame(() => {
            input.focus();
            const caret = start + emoji.length;
            input.setSelectionRange(caret, caret);
          });
        }
      }
      return;
    }

    setDraft((prev) => (Array.from(prev + emoji).length <= 500 ? prev + emoji : prev));
  };

  const activeEmojis =
    emojiCat === 'recientes'
      ? recentEmojis
      : EMOJI_CATEGORIES.find((c) => c.id === emojiCat)?.emojis || EMOJI_CATEGORIES[0].emojis;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    const ok = await onSendMessage(draft);
    if (ok) {
      setDraft('');
      setEmojiOpen(false);
    }
  };

  const handleQuickJoin = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = quickName.trim();
    const cleanEmail = quickEmail.trim().toLowerCase();
    if (!cleanName) {
      setQuickJoinError('Escribe tu nombre para aparecer en el chat.');
      return;
    }
    if (cleanName.includes('@')) {
      setQuickJoinError('Escribe tu nombre (no tu correo).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setQuickJoinError('Escribe un correo válido (no se mostrará en el chat).');
      return;
    }
    setQuickJoinError('');
    const ok = onSignIn(cleanEmail);
    if (!ok) {
      setQuickJoinError('Correo inválido.');
      return;
    }
    await onRegisterEmail(cleanEmail, cleanName);
    setQuickName('');
    setQuickEmail('');
  };

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nameDraft.trim();
    if (!cleanName || cleanName.includes('@') || savingName) return;
    setSavingName(true);
    const ok = await onUpdateName(cleanName);
    setSavingName(false);
    if (ok) {
      setEditingName(false);
      setNameDraft('');
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminPassword || adminBusy) return;
    const ok = adminConfigured
      ? await onLoginAdmin(adminPassword)
      : await onClaimAdminPassword(adminPassword);
    if (ok) {
      setAdminPassword('');
      setShowAdminForm(false);
    }
  };

  const handleConfirmDeleteMsg = async (id: string) => {
    const ok = await onDeleteMessage(id);
    if (ok) setConfirmDeleteId(null);
  };

  const handleConfirmClear = async () => {
    const ok = await onClearAllMessages();
    if (ok) setConfirmClearAll(false);
  };

  const onlineSet = new Set(onlineUserIds);
  const userById = new Map(users.map((u) => [u.id, u]));
  const onlineUsers = [...users]
    .filter((u) => onlineSet.has(u.id))
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  const offlineUsers = [...users]
    .filter((u) => !onlineSet.has(u.id))
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt);

  const renderUserCard = (u: ChatUser, online: boolean) => (
    <div
      key={u.id}
      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-neutral-100/75 dark:bg-[#202020]"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative shrink-0">
          <div
            style={{ backgroundColor: u.color }}
            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-display font-bold text-white"
          >
            {getChannelInitials(u.name)}
          </div>
          <span
            aria-hidden="true"
            className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#202020] ${
              online ? 'bg-emerald-500' : 'bg-neutral-400 dark:bg-neutral-500'
            }`}
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-sm font-semibold truncate">
              {u.name}
              {currentUser?.id === u.id ? ' (tú)' : ''}
            </p>
            {u.isOwner && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold shrink-0">
                <ShieldCheck className="w-3 h-3" />
                Admin
              </span>
            )}
          </div>
          <p
            className={`text-[11px] font-medium ${
              online
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-neutral-500 dark:text-[#999999]'
            }`}
          >
            {online ? 'En línea' : 'Desconectado'}
          </p>
        </div>
      </div>
      {currentUser?.id === u.id && (
        <button
          type="button"
          onClick={() => {
            setNameDraft(currentUser.name);
            setEditingName(true);
          }}
          aria-label="Cambiar tu nombre"
          title="Cambiar tu nombre"
          className="h-7 px-2 rounded-lg text-[11px] font-semibold text-neutral-600 dark:text-[#bbbbbb] hover:bg-neutral-200 dark:hover:bg-[#2e2e2e] inline-flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Pencil className="w-3 h-3" />
          Editar
        </button>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Chat de la comunidad"
        className="relative z-10 w-full max-w-[400px] h-full bg-white dark:bg-[#161616] text-[#0f0f0f] dark:text-[#f1f1f1] border-l border-black/[0.08] dark:border-white/[0.1] flex flex-col"
      >
        {/* Header */}
        <div className="px-4 h-14 flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-5 h-5 text-[#ff0033] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold leading-tight">Chat de PSMTube</h2>
              <p className="text-[11px] text-neutral-500 dark:text-[#999999] tabular-nums">
                {onlineUsers.length} en línea · {users.length}{' '}
                {users.length === 1 ? 'registrado' : 'registrados'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  setNameDraft(currentUser.name);
                  setEditingName((prev) => !prev);
                }}
                aria-label="Cambiar tu nombre"
                title="Cambiar tu nombre"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#2a2a2a] cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar chat"
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-[#2a2a2a] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Inline display-name editor */}
        {currentUser && editingName && (
          <form
            onSubmit={handleSaveName}
            className="px-3 py-2 border-b border-black/[0.06] dark:border-white/[0.08] bg-neutral-50 dark:bg-[#1e1e1e] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={32}
              placeholder="Tu nombre visible..."
              className="flex-1 min-w-0 h-8 px-3 rounded-lg bg-white dark:bg-[#161616] border border-black/15 dark:border-white/15 text-xs focus:outline-none focus:ring-2 focus:ring-[#ff0033]/50"
            />
            <button
              type="submit"
              disabled={!nameDraft.trim() || nameDraft.includes('@') || savingName}
              className="h-8 px-3 rounded-lg bg-[#ff0033] text-white text-xs font-semibold hover:bg-[#e6002e] disabled:opacity-50 cursor-pointer shrink-0"
            >
              Guardar
            </button>
            <button
              type="button"
              onClick={() => setEditingName(false)}
              className="h-8 px-2 rounded-lg text-xs text-neutral-500 hover:bg-neutral-200 dark:hover:bg-[#2a2a2a] cursor-pointer shrink-0"
            >
              Cancelar
            </button>
          </form>
        )}

        {/* Owner Moderation Bar (shown ONLY for the authorized admin account) */}
        {isOwnerAccount && (
          <div className="px-3 py-2 border-b border-black/[0.06] dark:border-white/[0.08] bg-amber-50/70 dark:bg-amber-950/20 shrink-0 space-y-2">
            {isAdminAuthenticated ? (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Control de admin activo
                </span>
                <div className="flex items-center gap-1.5">
                  {messages.length > 0 && !confirmClearAll && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      disabled={adminBusy}
                      className="h-7 px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Vaciar chat
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onLogoutAdmin}
                    className="h-7 px-2.5 rounded-lg bg-neutral-200 dark:bg-[#2e2e2e] text-[11px] font-semibold hover:bg-neutral-300 dark:hover:bg-[#3a3a3a] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    Bloquear
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {adminConfigured ? 'Cuenta administradora' : 'Configura tu clave para borrar'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAdminError();
                    setShowAdminForm((prev) => !prev);
                  }}
                  className="h-7 px-2.5 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Unlock className="w-3 h-3" />
                  {adminConfigured ? 'Desbloquear' : 'Crear clave'}
                </button>
              </div>
            )}

            {isAdminAuthenticated && confirmClearAll && (
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-red-500/10 border border-red-500/25">
                <span className="text-[11px] font-semibold text-red-700 dark:text-red-300">
                  ¿Borrar todos los mensajes?
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="h-6 px-2 rounded bg-neutral-200 dark:bg-[#333] text-[11px] font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmClear}
                    disabled={adminBusy}
                    className="h-6 px-2 rounded bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                  >
                    Borrar
                  </button>
                </div>
              </div>
            )}

            {!isAdminAuthenticated && showAdminForm && (
              <form onSubmit={handleAdminSubmit} className="flex items-center gap-1.5">
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => {
                    setAdminPassword(e.target.value);
                    if (adminError) onClearAdminError();
                  }}
                  minLength={adminConfigured ? 1 : 6}
                  placeholder={
                    adminConfigured
                      ? 'Tu clave de admin...'
                      : 'Crea una clave (mín. 6)...'
                  }
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-white dark:bg-[#1f1f1f] border border-black/15 dark:border-white/15 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
                <button
                  type="submit"
                  disabled={!adminPassword || adminBusy}
                  className="h-8 px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {adminConfigured ? 'Entrar' : 'Guardar'}
                </button>
              </form>
            )}

            {adminError && (
              <p className="text-[11px] text-red-600 dark:text-red-400">{adminError}</p>
            )}
          </div>
        )}

        {/* Tabs */}
        <div className="px-3 py-2 flex items-center gap-1 border-b border-black/[0.06] dark:border-white/[0.06] shrink-0">
          <button
            type="button"
            onClick={() => setTab('messages')}
            className={`flex-1 h-8 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'messages'
                ? 'bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f]'
                : 'text-neutral-600 dark:text-[#aaaaaa] hover:bg-neutral-100 dark:hover:bg-[#242424]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Mensajes ({messages.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`flex-1 h-8 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
              tab === 'users'
                ? 'bg-[#0f0f0f] text-white dark:bg-[#f1f1f1] dark:text-[#0f0f0f]'
                : 'text-neutral-600 dark:text-[#aaaaaa] hover:bg-neutral-100 dark:hover:bg-[#242424]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Usuarios ({users.length})</span>
          </button>
        </div>

        {/* Body */}
        {tab === 'messages' ? (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {messages.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="text-sm font-medium text-neutral-700 dark:text-[#cccccc]">
                    Todavía no hay mensajes.
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-[#888888]">
                    Saluda y sé el primero en escribir en el chat de la comunidad.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const mine = currentUser?.id === msg.userId;
                  const authorIsOwner = Boolean(userById.get(msg.userId)?.isOwner);
                  const confirming = confirmDeleteId === msg.id;

                  return (
                    <div
                      key={msg.id}
                      className={`flex items-start gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}
                    >
                      <div
                        style={{ backgroundColor: msg.userColor }}
                        className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[10px] font-display font-bold text-white"
                      >
                        {getChannelInitials(msg.userName)}
                      </div>
                      <div className={`max-w-[78%] flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`rounded-2xl px-3.5 py-2 ${
                            mine
                              ? 'bg-[#ff0033] text-white rounded-tr-sm'
                              : 'bg-neutral-100 dark:bg-[#242424] text-[#0f0f0f] dark:text-[#f1f1f1] rounded-tl-sm'
                          }`}
                        >
                          <div
                            className={`flex items-center gap-1.5 mb-0.5 ${
                              mine ? 'justify-end' : ''
                            }`}
                          >
                            <span
                              className={`text-[11px] font-semibold truncate max-w-[130px] inline-flex items-center gap-1 ${
                                mine ? 'text-white/90' : 'text-neutral-600 dark:text-[#bbbbbb]'
                              }`}
                            >
                              {mine ? 'Tú' : msg.userName}
                              {authorIsOwner && (
                                <ShieldCheck
                                  aria-label="Administrador"
                                  className={`w-3 h-3 shrink-0 ${
                                    mine ? 'text-amber-200' : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                />
                              )}
                            </span>
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                mine ? 'text-white/75' : 'text-neutral-400 dark:text-[#777777]'
                              }`}
                            >
                              {formatClock(msg.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm leading-snug whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                        </div>

                        {isAdminAuthenticated && (
                          confirming ? (
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <span className="text-red-600 dark:text-red-400 font-semibold">
                                ¿Borrar?
                              </span>
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteMsg(msg.id)}
                                disabled={adminBusy}
                                className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                              >
                                Sí
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded bg-neutral-200 dark:bg-[#2e2e2e] font-semibold cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(msg.id)}
                              aria-label="Borrar mensaje"
                              title="Borrar mensaje"
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-500 hover:text-red-600 dark:text-[#888888] dark:hover:text-red-400 px-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Borrar
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer + WhatsApp-style Emoji Picker */}
            <div className="p-3 border-t border-black/[0.08] dark:border-white/[0.08] shrink-0 space-y-2.5">
              {error && <p className="text-xs text-red-600 dark:text-red-400 px-1">{error}</p>}

              {canCompose && emojiOpen && (
                <div
                  role="region"
                  aria-label="Selector de emojis"
                  className="rounded-2xl bg-neutral-100 dark:bg-[#202020] border border-black/[0.08] dark:border-white/[0.1] overflow-hidden"
                >
                  <div className="flex items-center gap-0.5 px-1.5 py-1 border-b border-black/[0.06] dark:border-white/[0.08] bg-neutral-200/50 dark:bg-[#1a1a1a]">
                    <button
                      type="button"
                      onClick={() => setEmojiCat('recientes')}
                      aria-label="Emojis recientes"
                      title="Recientes"
                      className={`flex-1 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        emojiCat === 'recientes'
                          ? 'bg-white dark:bg-[#2e2e2e] text-[#ff0033] shadow-sm'
                          : 'text-neutral-500 dark:text-[#999999] hover:text-[#0f0f0f] dark:hover:text-white'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                    </button>
                    {EMOJI_CATEGORIES.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setEmojiCat(id)}
                        aria-label={label}
                        title={label}
                        className={`flex-1 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                          emojiCat === id
                            ? 'bg-white dark:bg-[#2e2e2e] text-[#ff0033] shadow-sm'
                            : 'text-neutral-500 dark:text-[#999999] hover:text-[#0f0f0f] dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    ))}
                  </div>

                  <div className="h-[196px] overflow-y-auto p-2">
                    {activeEmojis.length === 0 ? (
                      <p className="h-full flex items-center justify-center text-xs text-neutral-500 dark:text-[#888888] text-center px-4">
                        Los emojis que uses aparecerán aquí para tenerlos a mano.
                      </p>
                    ) : (
                      <div className="grid grid-cols-8 gap-0.5">
                        {activeEmojis.map((emoji) => (
                          <button
                            key={`${emojiCat}_${emoji}`}
                            type="button"
                            onClick={() => handleInsertEmoji(emoji)}
                            aria-label={`Insertar ${emoji}`}
                            className="h-9 w-full rounded-lg flex items-center justify-center text-[22px] leading-none hover:bg-neutral-200 dark:hover:bg-[#333333] active:scale-95 transition-transform cursor-pointer"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {canCompose ? (
                <form onSubmit={handleSubmit} className="flex items-center gap-2">
                  <div className="flex-1 h-10 rounded-full bg-neutral-100 dark:bg-[#242424] flex items-center pl-1.5 pr-3 focus-within:ring-2 focus-within:ring-[#ff0033]/50">
                    <button
                      type="button"
                      onClick={() => setEmojiOpen((prev) => !prev)}
                      aria-label={emojiOpen ? 'Cerrar emojis' : 'Abrir emojis'}
                      title="Emojis"
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        emojiOpen
                          ? 'text-[#ff0033] bg-[#ff0033]/12'
                          : 'text-neutral-500 dark:text-[#aaaaaa] hover:text-[#0f0f0f] dark:hover:text-white'
                      }`}
                    >
                      <Smile className="w-5 h-5" />
                    </button>
                    <input
                      ref={inputRef}
                      type="text"
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        if (error) onClearError();
                      }}
                      maxLength={1000}
                      placeholder="Escribe un mensaje..."
                      className="flex-1 min-w-0 h-full pl-1.5 bg-transparent text-sm focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    aria-label="Enviar mensaje"
                    className="w-10 h-10 rounded-full bg-[#ff0033] text-white flex items-center justify-center hover:bg-[#e6002e] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleQuickJoin} className="space-y-2">
                  <div className="h-10 rounded-full bg-neutral-100 dark:bg-[#242424] flex items-center pl-3 pr-3 focus-within:ring-2 focus-within:ring-[#ff0033]/50">
                    <UserRound className="w-4 h-4 text-neutral-500 shrink-0 mr-2" />
                    <input
                      type="text"
                      value={quickName}
                      onChange={(e) => {
                        setQuickName(e.target.value);
                        if (quickJoinError) setQuickJoinError('');
                      }}
                      maxLength={32}
                      placeholder="Tu nombre (como te verán en el chat)"
                      className="flex-1 min-w-0 h-full bg-transparent text-sm focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-10 rounded-full bg-neutral-100 dark:bg-[#242424] flex items-center pl-3.5 pr-3 focus-within:ring-2 focus-within:ring-[#ff0033]/50">
                      <input
                        type="email"
                        value={quickEmail}
                        onChange={(e) => {
                          setQuickEmail(e.target.value);
                          if (quickJoinError) setQuickJoinError('');
                        }}
                        placeholder="Tu correo (privado, no se muestra)"
                        className="flex-1 min-w-0 h-full bg-transparent text-sm focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="h-10 px-4 rounded-full bg-[#ff0033] text-white text-xs font-semibold hover:bg-[#e6002e] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Entrar
                    </button>
                  </div>
                  {quickJoinError && (
                    <p className="text-[11px] text-red-600 dark:text-red-400 px-2">
                      {quickJoinError}
                    </p>
                  )}
                </form>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
            {users.length === 0 ? (
              <p className="py-12 text-center text-sm text-neutral-500 dark:text-[#888888]">
                Aún no hay usuarios registrados en el chat.
              </p>
            ) : (
              <>
                <section className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 px-1 tabular-nums">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    En línea ({onlineUsers.length})
                  </h3>
                  {onlineUsers.length === 0 ? (
                    <p className="text-xs text-neutral-500 dark:text-[#888888] px-2 py-1">
                      Nadie en línea en este momento.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {onlineUsers.map((u) => renderUserCard(u, true))}
                    </div>
                  )}
                </section>

                <section className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-neutral-500 dark:text-[#999999] px-1 tabular-nums">
                    <span
                      className="w-2 h-2 rounded-full bg-neutral-400 dark:bg-neutral-500"
                      aria-hidden="true"
                    />
                    Desconectados ({offlineUsers.length})
                  </h3>
                  {offlineUsers.length === 0 ? (
                    <p className="text-xs text-neutral-500 dark:text-[#888888] px-2 py-1">
                      Todos los registrados están en línea ahora.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {offlineUsers.map((u) => renderUserCard(u, false))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
