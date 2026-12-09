import { memo, useEffect, useRef, useState } from 'react';
import { RECALL_WINDOW_MS, attachmentUrl } from '../../services/messagingService';
import { Icon } from '../ui';
import { Avatar, FileCard, PersonName } from './messagingUi';
import { formatTime } from './messagingFormat';

const LOCAL_ICONS = {
  reply: 'M9 17l-5-5 5-5M4 12h11a5 5 0 0 1 5 5v2',
  pin: 'M12 17v5M5 17h14l-2-4V5H7v8z',
};

export const SmallIcon = ({ name, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={LOCAL_ICONS[name]} />
  </svg>
);

// Tự nhận diện link trong nội dung để bấm mở được
const URL_PATTERN = /(https?:\/\/[^\s<]+[^\s<.,;:!?)"'\]])/g;
function MessageText({ text }) {
  const parts = text.split(URL_PATTERN);
  return (
    <p className="msg-text">
      {parts.map((part, index) => (index % 2 === 1
        ? <a key={index} href={part} target="_blank" rel="noopener noreferrer">{part}</a>
        : part))}
    </p>
  );
}

function MessageBubble({
  message,
  mine,
  showSender,
  showAvatar,
  isLastMine,
  now,
  highlighted,
  permissions,
  onReply,
  onPin,
  onRecall,
  onHide,
  onRemove,
  onRetry,
  onDiscard,
  onOpenImage,
  onJumpTo,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (event) => { if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

  if (message.type === 'system') {
    return (
      <div className="msg-system" id={`msg-${message.seq}`}>
        <span>{message.content}</span>
      </div>
    );
  }

  const pending = message.status === 'sending' || message.status === 'failed';
  const recalled = Boolean(message.recalledAt);
  const removed = Boolean(message.removedAt);
  const hiddenContent = recalled || removed;
  const images = hiddenContent ? [] : (message.attachments || []).filter(a => a.kind === 'image');
  const files = hiddenContent ? [] : (message.attachments || []).filter(a => a.kind !== 'image');
  const canRecall = mine && !pending && !hiddenContent && now - new Date(message.createdAt).getTime() < RECALL_WINDOW_MS;
  const canPin = permissions.canPin && !pending && !hiddenContent;
  const canRemove = permissions.canModerate && !pending && !hiddenContent;

  const act = (fn) => () => { setMenuOpen(false); fn(message); };
  const copyText = () => { navigator.clipboard?.writeText(message.content || ''); setMenuOpen(false); };

  return (
    <div
      id={message.seq ? `msg-${message.seq}` : undefined}
      className={`msg-row ${mine ? 'msg-row--mine' : ''} ${showSender ? 'msg-row--first' : ''} ${highlighted ? 'is-highlighted' : ''}`}
    >
      {!mine && (
        <div className="msg-row-avatar">
          {showAvatar ? <Avatar name={message.sender?.fullName} src={message.sender?.avatarUrl} size={34} /> : null}
        </div>
      )}
      <div className="msg-row-main">
        {showSender && !mine && <div className="msg-sender"><PersonName person={message.sender} /></div>}
        <div className="msg-bubble-wrap">
          <div className={`msg-bubble ${hiddenContent ? 'msg-bubble--ghost' : ''} ${message.isImportant ? 'msg-bubble--important' : ''} ${message.status === 'failed' ? 'msg-bubble--failed' : ''}`}>
            {message.isImportant && !hiddenContent && <div className="msg-important-tag"><Icon name="flag" size={13} /> Thông báo quan trọng</div>}
            {message.pinnedAt && !hiddenContent && <div className="msg-pinned-tag"><SmallIcon name="pin" size={12} /> Đã ghim</div>}
            {message.replyTo && !hiddenContent && (
              <button type="button" className="msg-quote" onClick={() => onJumpTo(message.replyTo.seq)} title="Xem tin nhắn gốc">
                <span className="msg-quote-name">{message.replyTo.senderName || 'Thành viên'}</span>
                <span className="msg-quote-text">{message.replyTo.text}</span>
              </button>
            )}
            {recalled && <p className="msg-text msg-text--muted">Tin nhắn đã được thu hồi</p>}
            {removed && <p className="msg-text msg-text--muted">Tin nhắn đã bị quản trị viên gỡ</p>}
            {images.length > 0 && (
              <div className={`msg-images msg-images--${Math.min(images.length, 3)}`}>
                {images.map((image, index) => (
                  <button key={image.id} type="button" className="msg-image" onClick={() => onOpenImage(images, index)} aria-label={`Xem ảnh ${image.fileName}`}>
                    <img src={image.localUrl || attachmentUrl(image)} alt={image.fileName} loading="lazy" />
                  </button>
                ))}
              </div>
            )}
            {files.length > 0 && (
              <div className="msg-files">
                {files.map(file => (file.localUrl
                  ? <div key={file.id} className="msg-file msg-file--pending"><span className="msg-file-name">{file.fileName}</span></div>
                  : <FileCard key={file.id} attachment={file} />))}
              </div>
            )}
            {!hiddenContent && message.content && <MessageText text={message.content} />}
            <div className="msg-meta">
              <span>{formatTime(message.createdAt)}</span>
              {message.status === 'sending' && <span className="msg-status">Đang gửi...</span>}
              {message.status === 'failed' && <span className="msg-status msg-status--failed">Lỗi gửi</span>}
              {!pending && mine && isLastMine && <span className="msg-status">Đã gửi</span>}
            </div>
          </div>

          {message.status === 'failed' ? (
            <div className="msg-actions msg-actions--visible">
              <button type="button" className="msg-action-btn" onClick={() => onRetry(message)} title="Gửi lại" aria-label="Gửi lại"><Icon name="refresh" size={15} /></button>
              <button type="button" className="msg-action-btn" onClick={() => onDiscard(message)} title="Bỏ tin này" aria-label="Bỏ tin này"><Icon name="trash" size={15} /></button>
            </div>
          ) : !pending && !hiddenContent && (
            <div className={`msg-actions ${menuOpen ? 'msg-actions--visible' : ''}`} ref={menuRef}>
              <button type="button" className="msg-action-btn" onClick={() => onReply(message)} title="Trả lời" aria-label="Trả lời"><SmallIcon name="reply" /></button>
              <button type="button" className="msg-action-btn" onClick={() => setMenuOpen(open => !open)} title="Thêm" aria-label="Thêm thao tác" aria-expanded={menuOpen}><Icon name="more" size={16} /></button>
              {menuOpen && (
                <div className={`msg-menu ${mine ? 'msg-menu--mine' : ''}`} role="menu">
                  {message.content && <button type="button" role="menuitem" onClick={copyText}><Icon name="copy" size={15} /> Sao chép</button>}
                  {canPin && (
                    <button type="button" role="menuitem" onClick={act(onPin)}>
                      <SmallIcon name="pin" size={15} /> {message.pinnedAt ? 'Bỏ ghim' : 'Ghim tin nhắn'}
                    </button>
                  )}
                  {canRecall && <button type="button" role="menuitem" onClick={act(onRecall)}><Icon name="refresh" size={15} /> Thu hồi</button>}
                  <button type="button" role="menuitem" onClick={act(onHide)}><Icon name="eye" size={15} /> Xóa ở phía tôi</button>
                  {canRemove && !mine && (
                    <button type="button" role="menuitem" className="is-danger" onClick={act(onRemove)}><Icon name="shield" size={15} /> Gỡ tin vi phạm</button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(MessageBubble);
