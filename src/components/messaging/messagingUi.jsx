import { useEffect } from 'react';
import { assetUrl } from '../../services/api';
import { attachmentUrl } from '../../services/messagingService';
import { Icon } from '../ui';
import { fileExtension, formatFileSize, initials, personTags } from './messagingFormat';

export function Avatar({ name, src, size = 40, kind }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (kind === 'general' || kind === 'group') {
    return (
      <span className={`msg-avatar msg-avatar--${kind}`} style={style} aria-hidden="true">
        <Icon name={kind === 'general' ? 'flag' : 'users'} size={Math.round(size * 0.48)} />
      </span>
    );
  }
  return (
    <span className="msg-avatar" style={style} aria-hidden="true">
      {src ? <img src={assetUrl(src)} alt="" /> : initials(name)}
    </span>
  );
}

export function PersonName({ person, showTags = true }) {
  const tags = showTags ? personTags(person) : [];
  return (
    <span className="msg-person">
      <span className="msg-person-name">{person?.fullName || 'Thành viên'}</span>
      {tags.map(tag => <span key={tag} className="msg-person-tag">{tag}</span>)}
    </span>
  );
}

export function FileCard({ attachment, compact = false }) {
  return (
    <a className={`msg-file ${compact ? 'msg-file--compact' : ''}`} href={attachmentUrl(attachment, true)} download={attachment.fileName} title={`Tải ${attachment.fileName}`}>
      <span className="msg-file-icon">{fileExtension(attachment.fileName) || <Icon name="file" size={18} />}</span>
      <span className="msg-file-text">
        <span className="msg-file-name">{attachment.fileName}</span>
        <span className="msg-file-meta">{formatFileSize(attachment.fileSize)}</span>
      </span>
      <Icon name="download" size={16} />
    </a>
  );
}

// Xem ảnh phóng to, chuyển ảnh bằng phím ← →, Esc để đóng
export function Lightbox({ images, index, onClose, onIndexChange }) {
  const current = images[index];
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft' && index > 0) onIndexChange(index - 1);
      if (event.key === 'ArrowRight' && index < images.length - 1) onIndexChange(index + 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [index, images.length, onClose, onIndexChange]);

  if (!current) return null;
  return (
    <div className="msg-lightbox" role="dialog" aria-modal="true" aria-label="Xem ảnh" onClick={onClose}>
      <div className="msg-lightbox-toolbar" onClick={e => e.stopPropagation()}>
        <span className="msg-lightbox-title">{current.fileName}{images.length > 1 ? ` · ${index + 1}/${images.length}` : ''}</span>
        <a className="msg-lightbox-btn" href={attachmentUrl(current, true)} download={current.fileName} title="Tải về" aria-label="Tải về"><Icon name="download" /></a>
        <button type="button" className="msg-lightbox-btn" onClick={onClose} title="Đóng" aria-label="Đóng"><Icon name="close" /></button>
      </div>
      {index > 0 && (
        <button type="button" className="msg-lightbox-nav msg-lightbox-nav--prev" aria-label="Ảnh trước" onClick={e => { e.stopPropagation(); onIndexChange(index - 1); }}>
          <Icon name="chevronLeft" size={28} />
        </button>
      )}
      <img className="msg-lightbox-img" src={attachmentUrl(current)} alt={current.fileName} onClick={e => e.stopPropagation()} />
      {index < images.length - 1 && (
        <button type="button" className="msg-lightbox-nav msg-lightbox-nav--next" aria-label="Ảnh sau" onClick={e => { e.stopPropagation(); onIndexChange(index + 1); }}>
          <Icon name="chevronRight" size={28} />
        </button>
      )}
    </div>
  );
}
