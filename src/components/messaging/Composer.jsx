import { useEffect, useRef, useState } from 'react';
import {
  ACCEPT_ATTRIBUTE, DOCUMENT_EXTENSIONS, IMAGE_EXTENSIONS, MAX_DOCUMENT_SIZE, MAX_FILES, MAX_IMAGE_SIZE,
} from '../../services/messagingService';
import { Checkbox, Icon, useFeedback } from '../ui';
import { formatFileSize } from './messagingFormat';
import { SmallIcon } from './MessageBubble';

const MAX_LENGTH = 4000;
const extensionOf = (name) => (String(name).match(/\.[a-z0-9]+$/i)?.[0] || '').toLowerCase();

export default function Composer({ disabledReason, replyTo, onCancelReply, canMarkImportant, onSend, onTyping }) {
  const { toast } = useFeedback();
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [important, setImportant] = useState(false);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const lastTypingRef = useRef(0);

  useEffect(() => {
    if (replyTo) textareaRef.current?.focus();
  }, [replyTo]);

  // Ô nhập tự giãn chiều cao theo nội dung (tối đa ~6 dòng)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  // Thu hồi URL xem trước ảnh khi rời trang
  const filesRef = useRef(files);
  useEffect(() => { filesRef.current = files; }, [files]);
  useEffect(() => () => filesRef.current.forEach(f => f.previewUrl && URL.revokeObjectURL(f.previewUrl)), []);

  const addFiles = (list) => {
    const incoming = Array.from(list || []);
    const accepted = [];
    for (const file of incoming) {
      const ext = extensionOf(file.name);
      const isImage = IMAGE_EXTENSIONS.includes(ext);
      if (!isImage && !DOCUMENT_EXTENSIONS.includes(ext)) {
        toast.error(`"${file.name}" không đúng định dạng. Chỉ nhận ảnh .jpg, .png, .webp và tài liệu .pdf, .docx, .xlsx.`);
        continue;
      }
      const limit = isImage ? MAX_IMAGE_SIZE : MAX_DOCUMENT_SIZE;
      if (file.size > limit) {
        toast.error(`"${file.name}" vượt quá ${limit / 1024 / 1024}MB.`);
        continue;
      }
      accepted.push({ key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`, file, isImage, previewUrl: isImage ? URL.createObjectURL(file) : null });
    }
    setFiles(current => {
      const next = [...current, ...accepted];
      if (next.length > MAX_FILES) {
        toast.error(`Mỗi tin nhắn tối đa ${MAX_FILES} tệp.`);
        next.slice(MAX_FILES).forEach(f => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
        return next.slice(0, MAX_FILES);
      }
      return next;
    });
  };

  const removeFile = (key) => setFiles(current => current.filter(f => {
    if (f.key === key && f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    return f.key !== key;
  }));

  const submit = () => {
    const content = text.trim();
    if (!content && files.length === 0) return;
    if (content.length > MAX_LENGTH) {
      toast.error(`Tin nhắn tối đa ${MAX_LENGTH} ký tự.`);
      return;
    }
    onSend({ content, files: files.map(f => f.file), previews: files.map(f => f.previewUrl), isImportant: important });
    setText('');
    setFiles([]);
    setImportant(false);
    textareaRef.current?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
    if (event.key === 'Escape' && replyTo) onCancelReply();
  };

  const onChange = (event) => {
    setText(event.target.value);
    const now = Date.now();
    if (now - lastTypingRef.current > 3000) {
      lastTypingRef.current = now;
      onTyping?.();
    }
  };

  const onPaste = (event) => {
    const pasted = Array.from(event.clipboardData?.files || []);
    if (pasted.length) {
      event.preventDefault();
      addFiles(pasted);
    }
  };

  if (disabledReason) {
    return <div className="msg-composer msg-composer--disabled" role="note"><Icon name="lock" size={16} /> {disabledReason}</div>;
  }

  return (
    <div
      className="msg-composer"
      onDragOver={e => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); }}
      onDrop={e => { if (e.dataTransfer?.files?.length) { e.preventDefault(); addFiles(e.dataTransfer.files); } }}
    >
      {replyTo && (
        <div className="msg-composer-reply">
          <SmallIcon name="reply" />
          <div className="msg-composer-reply-body">
            <span className="msg-composer-reply-name">Đang trả lời {replyTo.sender?.fullName || 'Thành viên'}</span>
            <span className="msg-composer-reply-text">{replyTo.content || (replyTo.attachments?.length ? '[Tệp đính kèm]' : '')}</span>
          </div>
          <button type="button" className="msg-icon-btn" onClick={onCancelReply} aria-label="Hủy trả lời" title="Hủy trả lời"><Icon name="close" size={16} /></button>
        </div>
      )}
      {files.length > 0 && (
        <div className="msg-composer-files">
          {files.map(f => (
            <div key={f.key} className={`msg-composer-file ${f.isImage ? 'is-image' : ''}`}>
              {f.isImage ? <img src={f.previewUrl} alt="" /> : (
                <span className="msg-composer-file-text">
                  <span className="msg-file-name">{f.file.name}</span>
                  <span className="msg-file-meta">{formatFileSize(f.file.size)}</span>
                </span>
              )}
              <button type="button" className="msg-composer-file-remove" onClick={() => removeFile(f.key)} aria-label={`Bỏ ${f.file.name}`}><Icon name="close" size={12} /></button>
            </div>
          ))}
        </div>
      )}
      <div className="msg-composer-row">
        <button type="button" className="msg-icon-btn" onClick={() => fileInputRef.current?.click()} title="Đính kèm ảnh hoặc tệp" aria-label="Đính kèm ảnh hoặc tệp">
          <Icon name="image" size={20} />
        </button>
        <input ref={fileInputRef} type="file" multiple accept={ACCEPT_ATTRIBUTE} hidden onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
        <textarea
          ref={textareaRef}
          className="msg-composer-input"
          rows={1}
          value={text}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          maxLength={MAX_LENGTH}
          placeholder="Nhập tin nhắn... (Enter để gửi, Shift+Enter xuống dòng)"
          aria-label="Nội dung tin nhắn"
        />
        <button type="button" className="msg-send-btn" onClick={submit} disabled={!text.trim() && files.length === 0} aria-label="Gửi" title="Gửi">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>
        </button>
      </div>
      {canMarkImportant && (
        <div className="msg-composer-options">
          <Checkbox size="sm" checked={important} onChange={e => setImportant(e?.target ? e.target.checked : Boolean(e))} label="Thông báo quan trọng (gửi lên chuông thông báo của mọi thành viên)" />
        </div>
      )}
    </div>
  );
}
