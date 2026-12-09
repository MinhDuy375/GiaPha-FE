import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useMessaging } from '../../contexts/messagingContextValue';
import messagingService, { messageErrorText } from '../../services/messagingService';
import { Button, Icon, Spinner, useFeedback } from '../ui';
import Composer from './Composer';
import ConversationInfo from './ConversationInfo';
import MessageBubble, { SmallIcon } from './MessageBubble';
import { Avatar, Lightbox } from './messagingUi';
import { formatDayDivider, isSameDay, personTags } from './messagingFormat';

const PAGE_SIZE = 30;
const GROUP_GAP_MS = 5 * 60 * 1000;
const NEAR_EDGE_PX = 120;

const newClientId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

const mergeBySeq = (current, incoming) => {
  const map = new Map(current.map(m => [m.id, m]));
  incoming.forEach(m => map.set(m.id, m));
  return [...map.values()].sort((a, b) => a.seq - b.seq);
};

export default function ChatPane({ conversationId, initialSeq, onBack, onLeft }) {
  const { user } = useAuth();
  const { myUserId, subscribe, sendTyping, setActiveConversation, updateConversation, conversations } = useMessaging();
  const { toast, confirm } = useFeedback();

  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);
  const [messages, setMessages] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasOlder, setHasOlder] = useState(false);
  const [hasNewer, setHasNewer] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [highlightSeq, setHighlightSeq] = useState(null);
  const [typing, setTyping] = useState({});
  const [panel, setPanel] = useState(null); // 'info' | 'search' | null
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [newBelow, setNewBelow] = useState(0);
  const [lightbox, setLightbox] = useState(null);
  // Mốc thời gian cho nút "Thu hồi" (chỉ trong 24 giờ), cập nhật mỗi phút
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const listRef = useRef(null);
  const atBottomRef = useRef(true);
  const scrollIntentRef = useRef(null);
  const lastReadSentRef = useRef(0);
  const loadingNewerRef = useRef(false);
  const messagesRef = useRef(messages);
  const hasNewerRef = useRef(hasNewer);
  useEffect(() => { messagesRef.current = messages; hasNewerRef.current = hasNewer; });

  const summary = detail?.summary || conversations.find(c => c.id === conversationId) || null;
  const me = useMemo(() => detail?.participants?.find(p => p.person.userId === myUserId)?.person
    || { userId: myUserId, fullName: user?.fullName || 'Bạn', avatarUrl: user?.avatarUrl }, [detail, myUserId, user]);

  const loadDetail = useCallback(async () => {
    try {
      const data = await messagingService.getDetail(conversationId);
      setDetail(data);
      setError(null);
      return data;
    } catch (err) {
      setError(messageErrorText(err, 'Không tải được cuộc trò chuyện.'));
      return null;
    }
  }, [conversationId]);

  const markRead = useCallback(() => {
    const last = messagesRef.current[messagesRef.current.length - 1];
    if (!last || hasNewerRef.current || !atBottomRef.current || document.visibilityState !== 'visible') return;
    if (last.seq <= lastReadSentRef.current) return;
    lastReadSentRef.current = last.seq;
    updateConversation(conversationId, c => ({ lastReadSeq: Math.max(c.lastReadSeq, last.seq), unreadCount: Math.max(0, c.lastSeq - last.seq) }));
    messagingService.markRead(conversationId, last.seq).catch(() => { lastReadSentRef.current = 0; });
  }, [conversationId, updateConversation]);

  // Tải tin mới hơn tin cuối đang có (bù tin bị lỡ khi mất kết nối, hoặc đang xem đoạn lịch sử cũ)
  const loadNewer = useCallback(async () => {
    if (loadingNewerRef.current) return;
    loadingNewerRef.current = true;
    try {
      let more = true;
      let guard = 0;
      while (more && guard < 10) {
        guard += 1;
        const last = messagesRef.current[messagesRef.current.length - 1];
        const page = await messagingService.getMessages(conversationId, last ? { afterSeq: last.seq, limit: 100 } : { limit: PAGE_SIZE });
        if (atBottomRef.current) scrollIntentRef.current = { type: 'bottom' };
        setMessages(current => mergeBySeq(current, page.items));
        messagesRef.current = mergeBySeq(messagesRef.current, page.items);
        more = page.hasMore;
        if (!last) { setHasOlder(page.hasMore); more = false; }
      }
      setHasNewer(false);
      hasNewerRef.current = false;
    } catch { /* thử lại ở lần sau */ }
    finally { loadingNewerRef.current = false; }
  }, [conversationId]);

  // Mở hội thoại
  useEffect(() => {
    // ChatPane được mount lại (key) mỗi khi đổi hội thoại nên state đã ở giá trị đầu
    let cancelled = false;
    setActiveConversation(conversationId);

    (async () => {
      const data = await loadDetail();
      if (cancelled || !data) { setLoading(false); return; }
      try {
        let page;
        if (initialSeq) {
          page = await messagingService.getMessages(conversationId, { afterSeq: Math.max(0, initialSeq - 15), limit: 40 });
          if (cancelled) return;
          setHasOlder(initialSeq - 15 > 0);
          setHasNewer(page.hasMore);
          scrollIntentRef.current = { type: 'seq', seq: initialSeq };
          setHighlightSeq(initialSeq);
        } else {
          page = await messagingService.getMessages(conversationId, { limit: PAGE_SIZE });
          if (cancelled) return;
          setHasOlder(page.hasMore);
          scrollIntentRef.current = { type: 'bottom' };
        }
        setMessages(page.items);
      } catch (err) {
        if (!cancelled) setError(messageErrorText(err, 'Không tải được tin nhắn.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; setActiveConversation(null); };
  }, [conversationId, initialSeq, loadDetail, setActiveConversation]);

  // Cuộn theo ý định sau mỗi lần danh sách thay đổi
  useLayoutEffect(() => {
    const el = listRef.current;
    const intent = scrollIntentRef.current;
    if (!el || !intent) return;
    scrollIntentRef.current = null;
    if (intent.type === 'bottom') {
      el.scrollTop = el.scrollHeight;
      atBottomRef.current = true;
      setNewBelow(0);
    } else if (intent.type === 'preserve') {
      el.scrollTop = el.scrollHeight - intent.fromBottom;
    } else if (intent.type === 'seq') {
      const target = document.getElementById(`msg-${intent.seq}`);
      if (target) target.scrollIntoView({ block: 'center' });
    }
  }, [messages, pending]);

  useEffect(() => { if (!loading) markRead(); }, [messages, loading, markRead]);

  useEffect(() => {
    if (!highlightSeq) return undefined;
    const timer = setTimeout(() => setHighlightSeq(null), 2500);
    return () => clearTimeout(timer);
  }, [highlightSeq]);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') markRead(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [markRead]);

  // Sự kiện real-time
  useEffect(() => subscribe((type, payload) => {
    if (type === 'Resync') { loadNewer(); loadDetail(); return; }
    if (payload?.conversationId !== conversationId) return;

    if (type === 'MessageCreated') {
      const { message } = payload;
      if (message.clientMessageId && message.sender?.userId === myUserId)
        setPending(current => current.filter(p => p.clientMessageId !== message.clientMessageId));
      if (messagesRef.current.some(m => m.id === message.id)) return;
      if (hasNewerRef.current) { setNewBelow(n => n + 1); return; }
      const last = messagesRef.current[messagesRef.current.length - 1];
      if (last && message.seq > last.seq + 1) { loadNewer(); return; }
      const mine = message.sender?.userId === myUserId;
      if (atBottomRef.current || mine) scrollIntentRef.current = { type: 'bottom' };
      else setNewBelow(n => n + 1);
      setMessages(current => mergeBySeq(current, [message]));
      setTyping(current => {
        if (!message.sender || !current[message.sender.userId]) return current;
        const next = { ...current };
        delete next[message.sender.userId];
        return next;
      });
    } else if (type === 'MessageUpdated') {
      const { message } = payload;
      const before = messagesRef.current.find(m => m.id === message.id);
      setMessages(current => current.map(m => (m.id === message.id ? message : m)));
      if (!before || Boolean(before.pinnedAt) !== Boolean(message.pinnedAt) || message.recalledAt || message.removedAt) loadDetail();
    } else if (type === 'MessageHidden') {
      setMessages(current => current.filter(m => m.id !== payload.messageId));
    } else if (type === 'ConversationChanged') {
      loadDetail().then(data => { if (!data) onLeft?.(); });
    } else if (type === 'Typing' && payload.userId !== myUserId) {
      setTyping(current => ({ ...current, [payload.userId]: { name: payload.name, until: Date.now() + 5000 } }));
    }
  }), [subscribe, conversationId, myUserId, loadNewer, loadDetail, onLeft]);

  // Hết hạn chỉ báo "đang soạn tin"
  useEffect(() => {
    const ids = Object.keys(typing);
    if (ids.length === 0) return undefined;
    const timer = setInterval(() => {
      setTyping(current => {
        const now = Date.now();
        const next = Object.fromEntries(Object.entries(current).filter(([, v]) => v.until > now));
        return Object.keys(next).length === Object.keys(current).length ? current : next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [typing]);

  const loadOlder = useCallback(async () => {
    const first = messagesRef.current[0];
    if (!first || loadingOlder || !hasOlder) return;
    setLoadingOlder(true);
    try {
      const page = await messagingService.getMessages(conversationId, { beforeSeq: first.seq, limit: PAGE_SIZE });
      const el = listRef.current;
      scrollIntentRef.current = { type: 'preserve', fromBottom: el ? el.scrollHeight - el.scrollTop : 0 };
      setMessages(current => mergeBySeq(page.items, current));
      setHasOlder(page.hasMore);
    } catch (err) {
      toast.error(messageErrorText(err, 'Không tải được tin nhắn cũ.'));
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, hasOlder, loadingOlder, toast]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    atBottomRef.current = distanceFromBottom < 40;
    if (atBottomRef.current) { setNewBelow(0); markRead(); }
    if (el.scrollTop < NEAR_EDGE_PX && hasOlder && !loadingOlder) loadOlder();
    if (distanceFromBottom < NEAR_EDGE_PX && hasNewerRef.current) loadNewer();
  };

  const jumpTo = useCallback(async (seq) => {
    if (!seq) return;
    setPanel(current => (current === 'search' ? null : current));
    setPinnedOpen(false);
    if (messagesRef.current.some(m => m.seq === seq)) {
      document.getElementById(`msg-${seq}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setHighlightSeq(seq);
      return;
    }
    try {
      const page = await messagingService.getMessages(conversationId, { afterSeq: Math.max(0, seq - 15), limit: 40 });
      setHasOlder(seq - 15 > 0);
      setHasNewer(page.hasMore);
      hasNewerRef.current = page.hasMore;
      atBottomRef.current = false;
      scrollIntentRef.current = { type: 'seq', seq };
      setMessages(page.items);
      setHighlightSeq(seq);
    } catch (err) {
      toast.error(messageErrorText(err, 'Không mở được tin nhắn.'));
    }
  }, [conversationId, toast]);

  const jumpToLatest = async () => {
    if (hasNewerRef.current) {
      const page = await messagingService.getMessages(conversationId, { limit: PAGE_SIZE });
      setHasOlder(page.hasMore);
      setHasNewer(false);
      hasNewerRef.current = false;
      scrollIntentRef.current = { type: 'bottom' };
      setMessages(page.items);
    } else {
      scrollIntentRef.current = { type: 'bottom' };
      setMessages(current => [...current]);
    }
    setNewBelow(0);
  };

  // ── Gửi tin (hiện ngay với trạng thái "Đang gửi", lỗi thì cho gửi lại) ──
  const deliver = useCallback(async (item) => {
    try {
      const saved = await messagingService.sendMessage(conversationId, {
        content: item.content,
        files: item.files,
        replyToMessageId: item.replyTo?.id,
        clientMessageId: item.clientMessageId,
        isImportant: item.isImportant,
      });
      setPending(current => current.filter(p => p.clientMessageId !== item.clientMessageId));
      item.previews?.forEach(url => url && URL.revokeObjectURL(url));
      if (!hasNewerRef.current) {
        scrollIntentRef.current = { type: 'bottom' };
        setMessages(current => mergeBySeq(current, [saved]));
      }
    } catch (err) {
      setPending(current => current.map(p => (p.clientMessageId === item.clientMessageId ? { ...p, status: 'failed' } : p)));
      toast.error(messageErrorText(err, 'Gửi tin nhắn thất bại.'));
    }
  }, [conversationId, toast]);

  const send = ({ content, files, previews, isImportant }) => {
    const clientMessageId = newClientId();
    const item = {
      id: clientMessageId,
      clientMessageId,
      seq: 0,
      type: 'text',
      status: 'sending',
      sender: me,
      content: content || null,
      createdAt: new Date().toISOString(),
      isImportant,
      files,
      previews,
      replyTo: replyTo ? { id: replyTo.id, seq: replyTo.seq, senderName: replyTo.sender?.fullName, text: replyTo.content || '[Tệp đính kèm]' } : null,
      attachments: files.map((file, index) => ({
        id: `${clientMessageId}-${index}`,
        kind: previews[index] ? 'image' : 'file',
        fileName: file.name,
        fileSize: file.size,
        localUrl: previews[index] || 'pending',
      })),
    };
    setReplyTo(null);
    if (hasNewerRef.current) jumpToLatest();
    scrollIntentRef.current = { type: 'bottom' };
    setPending(current => [...current, item]);
    deliver(item);
  };

  const retry = (item) => {
    setPending(current => current.map(p => (p.clientMessageId === item.clientMessageId ? { ...p, status: 'sending' } : p)));
    deliver(item);
  };
  const discard = (item) => {
    item.previews?.forEach(url => url && URL.revokeObjectURL(url));
    setPending(current => current.filter(p => p.clientMessageId !== item.clientMessageId));
  };

  const replaceMessage = (saved) => setMessages(current => current.map(m => (m.id === saved.id ? saved : m)));

  const actions = {
    onReply: (message) => setReplyTo(message),
    onPin: async (message) => {
      try { replaceMessage(await messagingService.setPinned(message.id, !message.pinnedAt)); loadDetail(); }
      catch (err) { toast.error(messageErrorText(err)); }
    },
    onRecall: async (message) => {
      if (!await confirm({ title: 'Thu hồi tin nhắn?', message: 'Tin nhắn sẽ được thu hồi với mọi người trong cuộc trò chuyện.', confirmText: 'Thu hồi' })) return;
      try { replaceMessage(await messagingService.recall(message.id)); }
      catch (err) { toast.error(messageErrorText(err)); }
    },
    onHide: async (message) => {
      try { await messagingService.hide(message.id); setMessages(current => current.filter(m => m.id !== message.id)); }
      catch (err) { toast.error(messageErrorText(err)); }
    },
    onRemove: async (message) => {
      if (!await confirm({ title: 'Gỡ tin nhắn vi phạm?', message: 'Tin nhắn sẽ bị ẩn với mọi thành viên và hiện "Tin nhắn đã bị quản trị viên gỡ".', variant: 'danger', confirmText: 'Gỡ tin' })) return;
      try { replaceMessage(await messagingService.remove(message.id)); }
      catch (err) { toast.error(messageErrorText(err)); }
    },
  };

  const toggleMute = async () => {
    if (!summary) return;
    try {
      await messagingService.setMuted(conversationId, !summary.isMuted);
      updateConversation(conversationId, { isMuted: !summary.isMuted });
      setDetail(d => (d ? { ...d, summary: { ...d.summary, isMuted: !summary.isMuted } } : d));
      toast.success(summary.isMuted ? 'Đã bật lại thông báo.' : 'Đã tắt thông báo cuộc trò chuyện này.');
    } catch (err) { toast.error(messageErrorText(err)); }
  };

  const permissions = useMemo(() => ({ canPin: detail?.canPin, canModerate: detail?.canModerate }), [detail?.canPin, detail?.canModerate]);
  const openImage = useCallback((images, index) => setLightbox({ images, index }), []);

  if (error && !detail) {
    return (
      <section className="msg-chat msg-chat--empty">
        <div className="msg-center">
          <p>{error}</p>
          {onBack && <Button variant="outline" onClick={onBack}>Quay lại danh sách</Button>}
        </div>
      </section>
    );
  }

  const otherPerson = summary?.type === 'direct'
    ? detail?.participants?.find(p => p.person.userId !== myUserId)?.person
    : null;
  const subtitle = !summary ? '' : summary.type === 'direct'
    ? [...personTags(otherPerson), otherPerson?.memberName && otherPerson.memberName !== otherPerson.fullName ? `Gia phả: ${otherPerson.memberName}` : null].filter(Boolean).join(' · ') || 'Trò chuyện riêng'
    : `${summary.type === 'general' ? 'Kênh chung · ' : ''}${summary.participantCount} thành viên${summary.type === 'general' && summary.postingMode === 'AdminsOnly' ? ' · Chỉ ban quản trị gửi' : ''}`;

  const typingNames = Object.values(typing).map(t => t.name).filter(Boolean);
  const pinned = detail?.pinnedMessages || [];
  const lastMineId = [...messages].reverse().find(m => m.sender?.userId === myUserId && m.type !== 'system')?.id;
  const timeline = [...messages, ...pending];

  return (
    <section className="msg-chat" aria-label={summary?.name || 'Cuộc trò chuyện'}>
      <header className="msg-chat-head">
        {onBack && (
          <button type="button" className="msg-icon-btn msg-back" onClick={onBack} aria-label="Quay lại danh sách"><Icon name="chevronLeft" size={20} /></button>
        )}
        <Avatar name={summary?.name} src={summary?.avatarUrl} kind={summary?.type === 'direct' ? undefined : summary?.type} size={40} />
        <div className="msg-chat-title">
          <h2>{summary?.name || 'Đang tải...'}</h2>
          <span className="msg-chat-sub">{typingNames.length ? `${typingNames.join(', ')} đang soạn tin...` : subtitle}</span>
        </div>
        <div className="msg-chat-tools">
          <button type="button" className={`msg-icon-btn ${panel === 'search' ? 'is-active' : ''}`} onClick={() => setPanel(p => (p === 'search' ? null : 'search'))} title="Tìm trong cuộc trò chuyện" aria-label="Tìm trong cuộc trò chuyện"><Icon name="search" size={18} /></button>
          <button type="button" className={`msg-icon-btn ${summary?.isMuted ? 'is-active' : ''}`} onClick={toggleMute} title={summary?.isMuted ? 'Bật thông báo' : 'Tắt thông báo'} aria-label={summary?.isMuted ? 'Bật thông báo' : 'Tắt thông báo'}>
            <Icon name="bell" size={18} />
            {summary?.isMuted && <span className="msg-mute-slash" aria-hidden="true" />}
          </button>
          <button type="button" className={`msg-icon-btn ${panel === 'info' ? 'is-active' : ''}`} onClick={() => setPanel(p => (p === 'info' ? null : 'info'))} title="Thông tin cuộc trò chuyện" aria-label="Thông tin cuộc trò chuyện"><Icon name="info" size={18} /></button>
        </div>
      </header>

      {pinned.length > 0 && (
        <div className={`msg-pinned ${pinnedOpen ? 'is-open' : ''}`}>
          <button type="button" className="msg-pinned-main" onClick={() => jumpTo(pinned[0].seq)}>
            <SmallIcon name="pin" />
            <span className="msg-pinned-text">
              <strong>{pinned[0].sender?.fullName || 'Tin ghim'}:</strong> {pinned[0].content || '[Tệp đính kèm]'}
            </span>
          </button>
          {pinned.length > 1 && (
            <button type="button" className="msg-pinned-more" onClick={() => setPinnedOpen(o => !o)} aria-expanded={pinnedOpen}>
              {pinnedOpen ? 'Thu gọn' : `+${pinned.length - 1} tin ghim`}
            </button>
          )}
          {pinnedOpen && (
            <ul className="msg-pinned-list">
              {pinned.map(m => (
                <li key={m.id}>
                  <button type="button" onClick={() => jumpTo(m.seq)}>
                    <strong>{m.sender?.fullName}:</strong> {m.content || '[Tệp đính kèm]'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="msg-chat-body">
        <div className="msg-timeline-wrap">
          <div className="msg-timeline" ref={listRef} onScroll={onScroll} role="log" aria-live="polite" aria-label="Tin nhắn">
            {loading ? (
              <div className="msg-center"><Spinner label="Đang tải tin nhắn..." /></div>
            ) : (
              <>
                {hasOlder ? (
                  <div className="msg-load-older">{loadingOlder ? <Spinner size="sm" label="Đang tải tin cũ..." /> : <button type="button" onClick={loadOlder}>Tải tin nhắn cũ hơn</button>}</div>
                ) : timeline.length > 0 && (
                  <div className="msg-timeline-start">Bắt đầu cuộc trò chuyện</div>
                )}
                {timeline.length === 0 && (
                  <div className="msg-center msg-empty-chat">
                    <Avatar name={summary?.name} src={summary?.avatarUrl} kind={summary?.type === 'direct' ? undefined : summary?.type} size={64} />
                    <p>Chưa có tin nhắn. Hãy gửi lời chào đầu tiên!</p>
                  </div>
                )}
                {timeline.map((message, index) => {
                  const prev = timeline[index - 1];
                  const newDay = !prev || !isSameDay(prev.createdAt, message.createdAt);
                  const sameSender = prev && !newDay && prev.type !== 'system' && message.type !== 'system'
                    && prev.sender?.userId === message.sender?.userId
                    && new Date(message.createdAt) - new Date(prev.createdAt) < GROUP_GAP_MS;
                  const mine = message.sender?.userId === myUserId;
                  return (
                    <Fragment key={message.clientMessageId && message.status ? message.clientMessageId : message.id}>
                      {newDay && <div className="msg-day"><span>{formatDayDivider(message.createdAt)}</span></div>}
                      <MessageBubble
                        message={message}
                        mine={mine}
                        showSender={!sameSender}
                        showAvatar={!sameSender}
                        isLastMine={message.id === lastMineId && pending.length === 0}
                        now={now}
                        highlighted={highlightSeq != null && message.seq === highlightSeq}
                        permissions={permissions}
                        onReply={actions.onReply}
                        onPin={actions.onPin}
                        onRecall={actions.onRecall}
                        onHide={actions.onHide}
                        onRemove={actions.onRemove}
                        onRetry={retry}
                        onDiscard={discard}
                        onOpenImage={openImage}
                        onJumpTo={jumpTo}
                      />
                    </Fragment>
                  );
                })}
              </>
            )}
          </div>
          {(newBelow > 0 || hasNewer) && !loading && (
            <button type="button" className="msg-new-below" onClick={jumpToLatest}>
              <Icon name="chevronDown" size={16} /> {newBelow > 0 ? `${newBelow} tin nhắn mới` : 'Về tin mới nhất'}
            </button>
          )}
          {typingNames.length > 0 && <div className="msg-typing" aria-live="polite"><span className="msg-typing-dots"><i /><i /><i /></span>{typingNames.join(', ')} đang soạn tin...</div>}
        </div>

        {panel && detail && (
          <ConversationInfo
            mode={panel}
            detail={detail}
            myUserId={myUserId}
            onClose={() => setPanel(null)}
            onChanged={loadDetail}
            onJumpTo={jumpTo}
            onOpenImage={openImage}
            onLeft={onLeft}
          />
        )}
      </div>

      <Composer
        disabledReason={summary && !summary.canPost ? 'Kênh chung đang ở chế độ chỉ ban quản trị gửi thông báo.' : null}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        canMarkImportant={detail?.canMarkImportant}
        onSend={send}
        onTyping={summary && summary.type !== 'general' ? () => sendTyping(conversationId) : undefined}
      />

      {lightbox && (
        <Lightbox
          images={lightbox.images}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
          onIndexChange={index => setLightbox(l => ({ ...l, index }))}
        />
      )}
    </section>
  );
}
