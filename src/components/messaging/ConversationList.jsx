import { useMemo, useState } from 'react';
import { normalizeText } from '../ui/internal/utils';
import { Button, EmptyState, Icon, Spinner } from '../ui';
import { Avatar } from './messagingUi';
import { formatListTime } from './messagingFormat';

const FILTERS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'unread', label: 'Chưa đọc' },
  { value: 'group', label: 'Nhóm' },
  { value: 'direct', label: 'Cá nhân' },
];

export default function ConversationList({ conversations, loaded, activeId, myUserId, connectionState, onSelect, onNew }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const visible = useMemo(() => {
    const needle = normalizeText(query.trim());
    return conversations.filter(c => {
      if (filter === 'unread' && !(c.unreadCount > 0)) return false;
      if (filter === 'group' && c.type === 'direct') return false;
      if (filter === 'direct' && c.type !== 'direct') return false;
      return !needle || normalizeText(`${c.name} ${c.lastMessage?.text || ''}`).includes(needle);
    });
  }, [conversations, query, filter]);

  return (
    <aside className="msg-sidebar" aria-label="Danh sách cuộc trò chuyện">
      <div className="msg-sidebar-head">
        <div className="msg-sidebar-title-row">
          <h1 className="msg-sidebar-title">Tin nhắn</h1>
          <Button size="sm" icon={<Icon name="plus" size={16} />} onClick={onNew}>Trò chuyện mới</Button>
        </div>
        <label className="msg-search">
          <Icon name="search" size={16} />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Tìm cuộc trò chuyện..."
            aria-label="Tìm cuộc trò chuyện"
          />
        </label>
        <div className="msg-filter" role="tablist" aria-label="Lọc cuộc trò chuyện">
          {FILTERS.map(item => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={filter === item.value}
              className={`msg-filter-chip ${filter === item.value ? 'is-active' : ''}`}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {connectionState !== 'connected' && (
          <div className={`msg-connection msg-connection--${connectionState}`} role="status">
            {connectionState === 'reconnecting' || connectionState === 'connecting' ? 'Đang kết nối lại...' : 'Mất kết nối thời gian thực, đang thử lại...'}
          </div>
        )}
      </div>

      <div className="msg-sidebar-list">
        {!loaded ? (
          <div className="msg-center"><Spinner label="Đang tải cuộc trò chuyện..." /></div>
        ) : visible.length === 0 ? (
          <EmptyState compact title={query || filter !== 'all' ? 'Không có cuộc trò chuyện phù hợp' : 'Chưa có cuộc trò chuyện'} description={query || filter !== 'all' ? undefined : 'Bắt đầu nhắn tin với người thân trong dòng họ.'} />
        ) : (
          <ul className="msg-conv-list">
            {visible.map(c => {
              const unread = !c.isMuted && c.unreadCount > 0;
              const senderPrefix = c.lastMessage?.senderName && c.type !== 'direct'
                ? `${c.lastMessage.senderUserId === myUserId ? 'Bạn' : c.lastMessage.senderName.split(' ').pop()}: `
                : c.lastMessage?.senderUserId === myUserId && c.lastMessage?.senderName ? 'Bạn: ' : '';
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    className={`msg-conv ${activeId === c.id ? 'is-active' : ''} ${unread ? 'is-unread' : ''}`}
                    onClick={() => onSelect(c.id)}
                    aria-current={activeId === c.id ? 'true' : undefined}
                  >
                    <Avatar name={c.name} src={c.avatarUrl} kind={c.type === 'direct' ? undefined : c.type} size={44} />
                    <span className="msg-conv-body">
                      <span className="msg-conv-top">
                        <span className="msg-conv-name">
                          {c.name}
                          {c.type === 'general' && <span className="msg-conv-pill">Kênh chung</span>}
                        </span>
                        <span className="msg-conv-time">{formatListTime(c.lastMessage?.createdAt || c.sortAt)}</span>
                      </span>
                      <span className="msg-conv-bottom">
                        <span className="msg-conv-preview">
                          {c.lastMessage ? `${senderPrefix}${c.lastMessage.text}` : 'Chưa có tin nhắn'}
                        </span>
                        {c.isMuted && <span className="msg-conv-muted" title="Đã tắt thông báo"><Icon name="bell" size={13} /></span>}
                        {c.unreadCount > 0 && (
                          <span className={`msg-conv-badge ${c.isMuted ? 'is-muted' : ''}`}>{c.unreadCount > 99 ? '99+' : c.unreadCount}</span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
