import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import api, { API_ORIGIN } from '../services/api';
import { getAuthItem } from '../services/authStorage';
import messagingService, { previewText } from '../services/messagingService';
import { useAuth } from './AuthContext';
import { useFamilyTree } from './FamilyTreeContext';
import { MessagingContext } from './messagingContextValue';

// Giữ một kết nối SignalR cho cả ứng dụng (theo dòng họ đang chọn), danh sách hội thoại và tổng số tin chưa đọc.
// Trang /messages đăng ký nhận sự kiện qua subscribe().


const parseJwt = (token) => {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); }
  catch { return null; }
};

const currentUserIdFromToken = () => {
  const payload = parseJwt(getAuthItem('accessToken') || '');
  return payload?.sub || payload?.['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] || null;
};

// Token hết hạn thì gọi một API nhẹ để interceptor của axios tự refresh, rồi mới lấy token cho SignalR
async function freshAccessToken() {
  const token = getAuthItem('accessToken');
  const payload = token ? parseJwt(token) : null;
  if (!payload?.exp || payload.exp * 1000 - Date.now() < 10_000) {
    try { await api.get('/notifications', { params: { limit: 1 } }); } catch { /* interceptor xử lý */ }
  }
  return getAuthItem('accessToken') || '';
}

// Thử lại mãi (máy tính ngủ / mất mạng lâu), giãn dần tối đa 30 giây
const retryPolicy = {
  nextRetryDelayInMilliseconds: ({ previousRetryCount }) =>
    [0, 2000, 5000, 10000, 20000][previousRetryCount] ?? 30000,
};

const EMPTY_LIST = [];

const sortConversations = (list) => [...list].sort((a, b) => new Date(b.sortAt) - new Date(a.sortAt));

export function MessagingProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const { currentTreeId, hasPermission } = useFamilyTree();
  const enabled = Boolean(isAuthenticated && currentTreeId && hasPermission('messaging.use'));

  // Danh sách gắn với dòng họ đã tải nó: đổi dòng họ thì danh sách cũ tự bị bỏ qua
  const [store, setStore] = useState({ treeId: null, list: [], loaded: false });
  const [connectionState, setConnectionState] = useState('disconnected');
  const treeIdRef = useRef(currentTreeId);
  useEffect(() => { treeIdRef.current = currentTreeId; }, [currentTreeId]);
  const current = enabled && store.treeId === currentTreeId;
  const conversations = current ? store.list : EMPTY_LIST;
  const loaded = current && store.loaded;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- token đổi khi đổi dòng họ / đăng nhập lại
  const myUserId = useMemo(() => currentUserIdFromToken(), [currentTreeId, isAuthenticated]);
  const setConversations = useCallback((update) => setStore(state => ({ ...state, list: update(state.list) })), []);
  const connectionRef = useRef(null);
  const listenersRef = useRef(new Set());
  const activeConversationRef = useRef(null);
  const refreshTimerRef = useRef(null);
  const conversationsRef = useRef([]);
  useEffect(() => { conversationsRef.current = conversations; }, [conversations]);

  const emit = useCallback((type, payload) => {
    listenersRef.current.forEach(listener => {
      try { listener(type, payload); } catch (error) { console.error(error); }
    });
  }, []);

  const subscribe = useCallback((listener) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  const refreshConversations = useCallback(async () => {
    const treeId = treeIdRef.current;
    try {
      const list = await messagingService.getConversations();
      if (treeIdRef.current === treeId) setStore({ treeId, list: sortConversations(list), loaded: true });
      return list;
    } catch {
      if (treeIdRef.current === treeId) setStore(state => ({ treeId, list: state.treeId === treeId ? state.list : [], loaded: true }));
      return null;
    }
  }, []);

  // Gộp nhiều sự kiện "ConversationChanged" liên tiếp thành một lần tải lại
  const scheduleRefresh = useCallback(() => {
    clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(refreshConversations, 300);
  }, [refreshConversations]);

  const updateConversation = useCallback((id, patch) => {
    setConversations(list => sortConversations(list.map(c => (c.id === id ? { ...c, ...(typeof patch === 'function' ? patch(c) : patch) } : c))));
  }, [setConversations]);

  useEffect(() => {
    if (!enabled) return undefined;
    let disposed = false;
    let startTimer = null;

    const connection = new HubConnectionBuilder()
      .withUrl(`${API_ORIGIN}/hubs/messaging`, { accessTokenFactory: freshAccessToken })
      .withAutomaticReconnect(retryPolicy)
      .configureLogging(LogLevel.Warning)
      .build();
    connectionRef.current = connection;

    connection.on('MessageCreated', ({ conversationId, message }) => {
      if (!conversationsRef.current.some(c => c.id === conversationId)) scheduleRefresh();
      const mine = message.sender?.userId === currentUserIdFromToken();
      const isActive = activeConversationRef.current === conversationId && document.visibilityState === 'visible';
      setConversations(list => sortConversations(list.map(c => {
        // seq không lớn hơn LastSeq đã biết = tin trùng / cũ, bỏ qua
        if (c.id !== conversationId || message.seq <= c.lastSeq) return c;
        const lastSeq = message.seq;
        const lastReadSeq = mine || isActive ? lastSeq : c.lastReadSeq;
        return {
          ...c,
          lastSeq,
          lastReadSeq,
          unreadCount: Math.max(0, lastSeq - lastReadSeq),
          sortAt: message.createdAt,
          lastMessage: {
            id: message.id,
            text: previewText(message),
            senderName: message.type === 'system' ? null : message.sender?.fullName,
            senderUserId: message.sender?.userId,
            createdAt: message.createdAt,
          },
        };
      })));
      emit('MessageCreated', { conversationId, message });
    });

    connection.on('MessageUpdated', ({ conversationId, message }) => {
      setConversations(list => list.map(c => (c.id === conversationId && c.lastMessage?.id === message.id
        ? { ...c, lastMessage: { ...c.lastMessage, text: previewText(message) } }
        : c)));
      emit('MessageUpdated', { conversationId, message });
    });

    connection.on('ReadUpdated', ({ conversationId, lastReadSeq, unreadCount }) => {
      setConversations(list => list.map(c => (c.id === conversationId ? { ...c, lastReadSeq, unreadCount } : c)));
      emit('ReadUpdated', { conversationId, lastReadSeq });
    });

    connection.on('ConversationChanged', (payload) => {
      scheduleRefresh();
      emit('ConversationChanged', payload);
    });
    connection.on('MessageHidden', (payload) => emit('MessageHidden', payload));
    connection.on('Typing', (payload) => emit('Typing', payload));
    connection.on('NotificationCreated', (payload) => emit('NotificationCreated', payload));
    connection.on('MembershipRevoked', () => {
      disposed = true;
      connection.stop();
      setConversations(() => []);
    });

    connection.onreconnecting(() => setConnectionState('reconnecting'));
    connection.onreconnected(() => {
      setConnectionState('connected');
      // Tải bù những gì đã lỡ trong lúc mất kết nối
      refreshConversations();
      emit('Resync', {});
    });
    connection.onclose(() => {
      setConnectionState('disconnected');
      if (!disposed) startTimer = setTimeout(start, 10000);
    });

    async function start() {
      if (disposed || connection.state !== HubConnectionState.Disconnected) return;
      setConnectionState('connecting');
      try {
        await connection.start();
        if (disposed) { connection.stop(); return; }
        setConnectionState('connected');
        refreshConversations();
        emit('Resync', {});
      } catch {
        setConnectionState('disconnected');
        if (!disposed) startTimer = setTimeout(start, 10000);
      }
    }

    refreshConversations();
    start();

    return () => {
      disposed = true;
      clearTimeout(startTimer);
      clearTimeout(refreshTimerRef.current);
      connection.stop();
      connectionRef.current = null;
      setConnectionState('disconnected');
    };
  }, [enabled, currentTreeId, emit, refreshConversations, scheduleRefresh, setConversations]);

  const sendTyping = useCallback((conversationId) => {
    const connection = connectionRef.current;
    if (connection?.state === HubConnectionState.Connected) connection.invoke('Typing', conversationId).catch(() => {});
  }, []);

  const setActiveConversation = useCallback((id) => { activeConversationRef.current = id; }, []);

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.isMuted ? 0 : c.unreadCount || 0), 0),
    [conversations],
  );

  const value = useMemo(() => ({
    enabled,
    conversations,
    loaded,
    connectionState,
    myUserId,
    totalUnread,
    refreshConversations,
    updateConversation,
    subscribe,
    sendTyping,
    setActiveConversation,
  }), [enabled, conversations, loaded, connectionState, myUserId, totalUnread, refreshConversations, updateConversation, subscribe, sendTyping, setActiveConversation]);

  return <MessagingContext.Provider value={value}>{children}</MessagingContext.Provider>;
}

