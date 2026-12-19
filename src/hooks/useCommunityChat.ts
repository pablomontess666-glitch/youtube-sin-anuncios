import { useCallback, useEffect, useRef, useState } from 'react';

export interface ChatUser {
  id: string;
  name: string;
  color: string;
  joinedAt: number;
  lastSeenAt: number;
  isOwner?: boolean;
}

export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userColor: string;
  text: string;
  createdAt: number;
}

function mergeUsers(prev: ChatUser[], incoming: ChatUser): ChatUser[] {
  if (prev.some((u) => u.id === incoming.id)) {
    return prev.map((u) => (u.id === incoming.id ? incoming : u));
  }
  return [...prev, incoming];
}

function mergeMessage(prev: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  if (prev.some((m) => m.id === incoming.id)) return prev;
  return [...prev, incoming];
}

export function useCommunityChat(activeEmail: string | null, chatOpen: boolean) {
  const [currentUser, setCurrentUser] = useState<ChatUser | null>(null);
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  // Admin moderation state (Bearer token kept strictly in JS memory, never in web storage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [isOwnerAccount, setIsOwnerAccount] = useState(false);
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [adminFromEnv, setAdminFromEnv] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState('');

  const chatOpenRef = useRef(chatOpen);
  const currentUserIdRef = useRef<string | null>(null);
  const activeEmailRef = useRef<string | null>(activeEmail);
  const adminTokenRef = useRef<string | null>(adminToken);
  chatOpenRef.current = chatOpen;
  currentUserIdRef.current = currentUser?.id || null;
  activeEmailRef.current = activeEmail;
  adminTokenRef.current = adminToken;

  const clearError = useCallback(() => setError(''), []);
  const clearAdminError = useCallback(() => setAdminError(''), []);

  const checkAdminStatus = useCallback(async (email: string | null, tokenOverride?: string | null) => {
    if (!email) {
      setIsOwnerAccount(false);
      setAdminToken(null);
      setAdminError('');
      return;
    }
    const token = tokenOverride !== undefined ? tokenOverride : adminTokenRef.current;
    try {
      const res = await fetch('/api/chat/admin/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setIsOwnerAccount(Boolean(data.isOwner));
      setAdminConfigured(Boolean(data.configured));
      setAdminFromEnv(Boolean(data.fromEnv));
      if (!data.isOwner || (token && !data.authenticated)) {
        setAdminToken(null);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const registerEmail = useCallback(
    async (email: string, name?: string): Promise<ChatUser | null> => {
      const clean = email.trim().toLowerCase();
      if (!clean) return null;
      const cleanName = typeof name === 'string' ? name.trim() : '';
      try {
        const res = await fetch('/api/chat/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cleanName ? { email: clean, name: cleanName } : { email: clean }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data.user) {
          setCurrentUser(data.user);
          setUsers((prev) => mergeUsers(prev, data.user));
        }
        if (Array.isArray(data.users)) setUsers(data.users);
        if (Array.isArray(data.messages)) setMessages(data.messages);
        if (Array.isArray(data.onlineUserIds)) setOnlineUserIds(data.onlineUserIds);
        setError('');
        return data.user || null;
      } catch {
        return null;
      }
    },
    []
  );

  const updateDisplayName = useCallback(
    async (name: string): Promise<boolean> => {
      const email = activeEmailRef.current;
      const cleanName = name.trim();
      if (!email || !cleanName) return false;
      const updated = await registerEmail(email, cleanName);
      return Boolean(updated);
    },
    [registerEmail]
  );

  // Register active email whenever signed in OR retry when drawer opens
  useEffect(() => {
    if (!activeEmail) {
      setCurrentUser(null);
      setIsOwnerAccount(false);
      setAdminToken(null);
      setAdminError('');
      return;
    }
    if (!currentUser || chatOpen) {
      registerEmail(activeEmail);
    }
    checkAdminStatus(activeEmail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEmail, chatOpen, registerEmail, checkAdminStatus]);

  const fetchChatState = useCallback(async () => {
    try {
      const uid = currentUserIdRef.current;
      const url = uid
        ? `/api/chat/state?userId=${encodeURIComponent(uid)}`
        : '/api/chat/state';
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.users)) setUsers(data.users);
      if (Array.isArray(data.messages)) setMessages(data.messages);
      if (Array.isArray(data.onlineUserIds)) setOnlineUserIds(data.onlineUserIds);
    } catch {
      // Ignore transient network errors
    }
  }, []);

  // Connect real-time SSE stream with auto-reconnect and idempotent updates
  useEffect(() => {
    const userId = currentUser?.id || '';
    const url = userId
      ? `/api/chat/stream?userId=${encodeURIComponent(userId)}`
      : '/api/chat/stream';

    let es: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      es = new EventSource(url);

      es.addEventListener('init', (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data);
          if (Array.isArray(payload.users)) setUsers(payload.users);
          if (Array.isArray(payload.messages)) setMessages(payload.messages);
          if (Array.isArray(payload.onlineUserIds)) setOnlineUserIds(payload.onlineUserIds);
        } catch {
          // Ignore malformed event
        }
      });

      es.addEventListener('message:created', (ev) => {
        try {
          const { message } = JSON.parse((ev as MessageEvent).data);
          if (!message?.id) return;
          setMessages((prev) => mergeMessage(prev, message));
          if (!chatOpenRef.current && message.userId !== currentUserIdRef.current) {
            setUnreadCount((c) => c + 1);
          }
        } catch {
          // Ignore
        }
      });

      es.addEventListener('message:deleted', (ev) => {
        try {
          const { id } = JSON.parse((ev as MessageEvent).data);
          if (typeof id !== 'string') return;
          setMessages((prev) => prev.filter((m) => m.id !== id));
        } catch {
          // Ignore
        }
      });

      es.addEventListener('messages:cleared', () => {
        setMessages([]);
      });

      es.addEventListener('user:joined', (ev) => {
        try {
          const { user } = JSON.parse((ev as MessageEvent).data);
          if (!user?.id) return;
          setUsers((prev) => mergeUsers(prev, user));
        } catch {
          // Ignore
        }
      });

      es.addEventListener('user:updated', (ev) => {
        try {
          const { user } = JSON.parse((ev as MessageEvent).data);
          if (!user?.id) return;
          setUsers((prev) => mergeUsers(prev, user));
          setMessages((prev) =>
            prev.map((m) => (m.userId === user.id ? { ...m, userName: user.name } : m))
          );
          if (currentUserIdRef.current === user.id) {
            setCurrentUser(user);
          }
        } catch {
          // Ignore
        }
      });

      es.addEventListener('presence:update', (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data);
          if (Array.isArray(payload.onlineUserIds)) {
            setOnlineUserIds(payload.onlineUserIds);
          }
        } catch {
          // Ignore
        }
      });

      es.onerror = () => {
        es?.close();
        if (closed) return;
        if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
        reconnectTimer = window.setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      es?.close();
    };
  }, [currentUser?.id]);

  // Fallback refresh while chat drawer is open (keeps mobile/iOS proxy users synced & online)
  useEffect(() => {
    if (!chatOpen) return;
    setUnreadCount(0);
    fetchChatState();
    const interval = window.setInterval(fetchChatState, 4000);
    return () => window.clearInterval(interval);
  }, [chatOpen, fetchChatState]);

  const sendMessage = useCallback(
    async (text: string): Promise<boolean> => {
      const trimmed = text.trim();
      if (!trimmed) return false;

      const email = activeEmailRef.current;
      let user = currentUser;

      if (!user && email) {
        user = await registerEmail(email);
      }

      if (!user && !email) {
        setError('Escribe tu correo en el chat para poder enviar mensajes.');
        return false;
      }

      setSending(true);
      setError('');

      try {
        const res = await fetch('/api/chat/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user?.id || '',
            email: email || '',
            text: trimmed,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'No se pudo enviar el mensaje.');
          return false;
        }
        if (data.user) {
          setCurrentUser(data.user);
          setUsers((prev) => mergeUsers(prev, data.user));
        }
        if (data.message) {
          setMessages((prev) => mergeMessage(prev, data.message));
        }
        return true;
      } catch {
        setError('Error de conexión al enviar el mensaje. Intenta de nuevo.');
        return false;
      } finally {
        setSending(false);
      }
    },
    [currentUser, registerEmail]
  );

  const claimAdminPassword = useCallback(async (password: string): Promise<boolean> => {
    const email = activeEmailRef.current;
    if (!email) return false;
    setAdminBusy(true);
    setAdminError('');
    try {
      const res = await fetch('/api/chat/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminError(data.error || 'No se pudo configurar la clave de administrador.');
        return false;
      }
      setAdminConfigured(true);
      setAdminToken(data.token || null);
      return true;
    } catch {
      setAdminError('Error de conexión al configurar la clave.');
      return false;
    } finally {
      setAdminBusy(false);
    }
  }, []);

  const loginAdmin = useCallback(async (password: string): Promise<boolean> => {
    const email = activeEmailRef.current;
    if (!email) return false;
    setAdminBusy(true);
    setAdminError('');
    try {
      const res = await fetch('/api/chat/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminError(data.error || 'Clave incorrecta.');
        return false;
      }
      setAdminConfigured(true);
      setAdminToken(data.token || null);
      return true;
    } catch {
      setAdminError('Error de conexión al verificar la clave.');
      return false;
    } finally {
      setAdminBusy(false);
    }
  }, []);

  const logoutAdmin = useCallback(async () => {
    const token = adminTokenRef.current;
    setAdminToken(null);
    setAdminError('');
    if (!token) return;
    try {
      await fetch('/api/chat/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Ignore
    }
  }, []);

  const deleteMessage = useCallback(async (messageId: string): Promise<boolean> => {
    const token = adminTokenRef.current;
    if (!token) {
      setAdminError('Desbloquea el modo administrador para borrar mensajes.');
      return false;
    }
    setAdminBusy(true);
    setAdminError('');
    try {
      const res = await fetch(`/api/chat/messages/${encodeURIComponent(messageId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403) setAdminToken(null);
        setAdminError(data.error || 'No se pudo borrar el mensaje.');
        return false;
      }
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      return true;
    } catch {
      setAdminError('Error de conexión al borrar el mensaje.');
      return false;
    } finally {
      setAdminBusy(false);
    }
  }, []);

  const clearAllMessages = useCallback(async (): Promise<boolean> => {
    const token = adminTokenRef.current;
    if (!token) {
      setAdminError('Desbloquea el modo administrador para vaciar el chat.');
      return false;
    }
    setAdminBusy(true);
    setAdminError('');
    try {
      const res = await fetch('/api/chat/messages', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403) setAdminToken(null);
        setAdminError(data.error || 'No se pudo vaciar el chat.');
        return false;
      }
      setMessages([]);
      return true;
    } catch {
      setAdminError('Error de conexión al vaciar el chat.');
      return false;
    } finally {
      setAdminBusy(false);
    }
  }, []);

  return {
    currentUser,
    users,
    messages,
    onlineUserIds,
    unreadCount,
    error,
    sending,
    isOwnerAccount,
    adminConfigured,
    adminFromEnv,
    isAdminAuthenticated: Boolean(adminToken),
    adminBusy,
    adminError,
    sendMessage,
    clearError,
    clearAdminError,
    registerEmail,
    updateDisplayName,
    claimAdminPassword,
    loginAdmin,
    logoutAdmin,
    deleteMessage,
    clearAllMessages,
  };
}
