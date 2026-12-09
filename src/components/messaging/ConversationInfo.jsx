import { useCallback, useEffect, useState } from 'react';
import messagingService, { attachmentUrl, messageErrorText } from '../../services/messagingService';
import { Badge, Button, EmptyState, Icon, ModalShell, Spinner, Tabs, TextField, useFeedback } from '../ui';
import PeoplePicker from './PeoplePicker';
import { Avatar, FileCard, PersonName } from './messagingUi';
import { formatListTime } from './messagingFormat';

const ROLE_LABELS = { owner: 'Trưởng nhóm', admin: 'Quản trị nhóm' };

function SearchPanel({ conversationId, onJumpTo }) {
  const [query, setQuery] = useState('');
  const [found, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await messagingService.search(conversationId, q);
        if (!cancelled) setResults(data);
      } catch { if (!cancelled) setResults([]); }
      finally { if (!cancelled) setLoading(false); }
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [conversationId, query]);

  const results = query.trim().length >= 2 ? found : null;
  return (
    <div className="msg-info-section">
      <label className="msg-search">
        <Icon name="search" size={16} />
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nhập từ khóa (ít nhất 2 ký tự)..." aria-label="Tìm tin nhắn" autoFocus />
      </label>
      <div className="msg-search-results">
        {loading && <div className="msg-center"><Spinner size="sm" label="Đang tìm..." /></div>}
        {!loading && results?.length === 0 && <EmptyState compact title="Không tìm thấy tin nhắn" />}
        {!loading && results?.map(m => (
          <button key={m.id} type="button" className="msg-search-item" onClick={() => onJumpTo(m.seq)}>
            <span className="msg-search-item-head">
              <strong>{m.sender?.fullName || 'Thành viên'}</strong>
              <span>{formatListTime(m.createdAt)}</span>
            </span>
            <span className="msg-search-item-text">{m.content}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function MediaTab({ conversationId, kind, onOpenImage, onJumpTo }) {
  const [items, setItems] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (offset) => {
    const data = await messagingService.getMedia(conversationId, kind, offset);
    setItems(current => (offset === 0 ? data : [...(current || []), ...data]));
    setHasMore(data.length === 60);
  }, [conversationId, kind]);

  useEffect(() => {
    let cancelled = false;
    messagingService.getMedia(conversationId, kind, 0)
      .then(data => { if (!cancelled) { setItems(data); setHasMore(data.length === 60); } })
      .catch(() => { if (!cancelled) setItems([]); });
    return () => { cancelled = true; };
  }, [conversationId, kind]);

  if (!items) return <div className="msg-center"><Spinner label="Đang tải..." /></div>;
  if (items.length === 0) return <EmptyState compact title={kind === 'image' ? 'Chưa có hình ảnh nào' : 'Chưa có tệp nào'} />;

  const images = items.map(i => i.attachment);
  return (
    <>
      {kind === 'image' ? (
        <div className="msg-media-grid">
          {items.map((item, index) => (
            <button key={item.attachment.id} type="button" className="msg-media-cell" onClick={() => onOpenImage(images, index)} title={`${item.senderName || ''} · ${formatListTime(item.createdAt)}`}>
              <img src={attachmentUrl(item.attachment)} alt={item.attachment.fileName} loading="lazy" />
            </button>
          ))}
        </div>
      ) : (
        <div className="msg-media-files">
          {items.map(item => (
            <div key={item.attachment.id} className="msg-media-file">
              <FileCard attachment={item.attachment} compact />
              <button type="button" className="msg-media-file-meta" onClick={() => onJumpTo(item.seq)} title="Xem trong cuộc trò chuyện">
                {item.senderName} · {formatListTime(item.createdAt)}
              </button>
            </div>
          ))}
        </div>
      )}
      {hasMore && (
        <Button variant="text" size="sm" fullWidth loading={loadingMore} onClick={async () => { setLoadingMore(true); try { await load(items.length); } finally { setLoadingMore(false); } }}>
          Xem thêm
        </Button>
      )}
    </>
  );
}

function MembersTab({ detail, myUserId, onChanged }) {
  const { toast, confirm } = useFeedback();
  const [adding, setAdding] = useState(false);
  const [contacts, setContacts] = useState(null);
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);
  const conversationId = detail.summary.id;
  const myRole = detail.summary.myRole;
  const isGroup = detail.summary.type === 'group';

  const openAdd = async () => {
    setAdding(true);
    setSelected([]);
    if (!contacts) {
      try { setContacts(await messagingService.getContacts()); }
      catch (err) { toast.error(messageErrorText(err)); setContacts([]); }
    }
  };

  const run = async (fn, success) => {
    try { await fn(); if (success) toast.success(success); onChanged(); }
    catch (err) { toast.error(messageErrorText(err)); }
  };

  const addMembers = async () => {
    setSaving(true);
    await run(() => messagingService.addParticipants(conversationId, selected), 'Đã thêm thành viên vào nhóm.');
    setSaving(false);
    setAdding(false);
  };

  const remove = async (person) => {
    if (!await confirm({ title: `Mời ${person.fullName} ra khỏi nhóm?`, variant: 'danger', confirmText: 'Mời ra' })) return;
    run(() => messagingService.removeParticipant(conversationId, person.userId), `Đã mời ${person.fullName} ra khỏi nhóm.`);
  };

  const rank = { owner: 2, admin: 1, member: 0 };
  return (
    <div className="msg-info-section">
      {detail.canManageMembers && isGroup && (
        <Button variant="outline" size="sm" fullWidth icon={<Icon name="user-plus" size={16} />} onClick={openAdd}>Thêm thành viên</Button>
      )}
      <ul className="msg-member-list">
        {detail.participants.map(({ person, role }) => {
          const canRemove = isGroup && detail.canManageMembers && person.userId !== myUserId && rank[role] < rank[myRole];
          const canPromote = isGroup && myRole === 'owner' && person.userId !== myUserId;
          return (
            <li key={person.userId} className="msg-member">
              <Avatar name={person.fullName} src={person.avatarUrl} size={36} />
              <span className="msg-member-text">
                <PersonName person={person} />
                <span className="msg-member-sub">
                  {person.userId === myUserId ? 'Bạn' : person.memberName && person.memberName !== person.fullName ? `Gia phả: ${person.memberName}` : ''}
                  {ROLE_LABELS[role] && <Badge size="sm" color={role === 'owner' ? 'gold' : 'info'}>{ROLE_LABELS[role]}</Badge>}
                </span>
              </span>
              {(canRemove || canPromote) && (
                <span className="msg-member-actions">
                  {canPromote && role !== 'owner' && (
                    <button type="button" className="msg-icon-btn" title={role === 'admin' ? 'Gỡ quyền quản trị nhóm' : 'Đặt làm quản trị nhóm'} aria-label={role === 'admin' ? 'Gỡ quyền quản trị nhóm' : 'Đặt làm quản trị nhóm'}
                      onClick={() => run(() => messagingService.setParticipantRole(conversationId, person.userId, role === 'admin' ? 'member' : 'admin'))}>
                      <Icon name="shield" size={15} />
                    </button>
                  )}
                  {canPromote && role !== 'owner' && (
                    <button type="button" className="msg-icon-btn" title="Chuyển quyền trưởng nhóm" aria-label="Chuyển quyền trưởng nhóm"
                      onClick={async () => {
                        if (await confirm({ title: `Chuyển quyền trưởng nhóm cho ${person.fullName}?`, message: 'Bạn sẽ trở thành quản trị nhóm.', confirmText: 'Chuyển quyền' }))
                          run(() => messagingService.setParticipantRole(conversationId, person.userId, 'owner'), 'Đã chuyển quyền trưởng nhóm.');
                      }}>
                      <Icon name="star" size={15} />
                    </button>
                  )}
                  {canRemove && (
                    <button type="button" className="msg-icon-btn msg-icon-btn--danger" title="Mời ra khỏi nhóm" aria-label={`Mời ${person.fullName} ra khỏi nhóm`} onClick={() => remove(person)}>
                      <Icon name="close" size={15} />
                    </button>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <ModalShell
        open={adding}
        onClose={() => setAdding(false)}
        title="Thêm thành viên vào nhóm"
        size="md"
        busy={saving}
        footer={(
          <>
            <Button variant="outline" color="neutral" onClick={() => setAdding(false)}>Hủy</Button>
            <Button onClick={addMembers} loading={saving} disabled={selected.length === 0}>Thêm {selected.length || ''} người</Button>
          </>
        )}
      >
        <PeoplePicker
          people={contacts}
          loading={!contacts}
          selected={selected}
          excludeIds={detail.participants.map(p => p.person.userId)}
          onToggle={id => setSelected(current => (current.includes(id) ? current.filter(x => x !== id) : [...current, id]))}
        />
      </ModalShell>
    </div>
  );
}

function SettingsTab({ detail, onChanged, onLeft }) {
  const { toast, confirm } = useFeedback();
  const summary = detail.summary;
  const [name, setName] = useState(summary.name);
  const [description, setDescription] = useState(detail.description || '');
  const [saving, setSaving] = useState(false);

  const save = async (data, success) => {
    setSaving(true);
    try { await messagingService.updateConversation(summary.id, data); toast.success(success); onChanged(); }
    catch (err) { toast.error(messageErrorText(err)); }
    finally { setSaving(false); }
  };

  const leave = async () => {
    if (!await confirm({ title: 'Rời khỏi nhóm?', message: 'Bạn sẽ không nhận được tin nhắn của nhóm này nữa.', variant: 'danger', confirmText: 'Rời nhóm' })) return;
    try { await messagingService.leave(summary.id); toast.success('Đã rời khỏi nhóm.'); onLeft?.(); }
    catch (err) { toast.error(messageErrorText(err)); }
  };

  return (
    <div className="msg-info-section">
      {detail.canEditInfo ? (
        <form className="msg-settings-form" onSubmit={e => { e.preventDefault(); save({ name, description }, 'Đã lưu thông tin.'); }}>
          <TextField label="Tên" value={name} onChange={e => setName(e.target.value)} maxLength={150} required />
          <TextField label="Mô tả" multiline rows={3} value={description} onChange={e => setDescription(e.target.value)} maxLength={1000} />
          <Button type="submit" size="sm" loading={saving} disabled={!name.trim()}>Lưu thông tin</Button>
        </form>
      ) : detail.description ? (
        <p className="msg-info-desc">{detail.description}</p>
      ) : null}

      {summary.type === 'general' && detail.canEditInfo && (
        <div className="msg-settings-block">
          <h4>Chế độ kênh chung</h4>
          <div className="msg-mode-options" role="radiogroup" aria-label="Chế độ kênh chung">
            {[
              { value: 'Open', title: 'Trao đổi mở', desc: 'Mọi thành viên đều gửi được tin nhắn.' },
              { value: 'AdminsOnly', title: 'Chỉ ban quản trị gửi thông báo', desc: 'Thành viên chỉ đọc; mỗi thông báo được gửi lên chuông của mọi người.' },
            ].map(option => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={summary.postingMode === option.value}
                className={`msg-mode-option ${summary.postingMode === option.value ? 'is-active' : ''}`}
                disabled={saving}
                onClick={() => summary.postingMode !== option.value && save({ postingMode: option.value }, 'Đã đổi chế độ kênh chung.')}
              >
                <strong>{option.title}</strong>
                <span>{option.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {detail.canLeave && (
        <div className="msg-settings-block">
          <Button variant="outline" color="danger" size="sm" fullWidth onClick={leave}>Rời khỏi nhóm</Button>
        </div>
      )}
    </div>
  );
}

export default function ConversationInfo({ mode, detail, myUserId, onClose, onChanged, onJumpTo, onOpenImage, onLeft }) {
  const [tab, setTab] = useState('members');
  const summary = detail.summary;
  const tabs = [
    { value: 'members', label: summary.type === 'direct' ? 'Người tham gia' : 'Thành viên' },
    { value: 'image', label: 'Hình ảnh' },
    { value: 'file', label: 'Tệp' },
    ...(summary.type !== 'direct' ? [{ value: 'settings', label: 'Cài đặt' }] : []),
  ];

  return (
    <aside className="msg-info" aria-label={mode === 'search' ? 'Tìm trong cuộc trò chuyện' : 'Thông tin cuộc trò chuyện'}>
      <div className="msg-info-head">
        <h3>{mode === 'search' ? 'Tìm tin nhắn' : 'Thông tin'}</h3>
        <button type="button" className="msg-icon-btn" onClick={onClose} aria-label="Đóng"><Icon name="close" size={18} /></button>
      </div>
      {mode === 'search' ? (
        <SearchPanel conversationId={summary.id} onJumpTo={onJumpTo} />
      ) : (
        <>
          <div className="msg-info-hero">
            <Avatar name={summary.name} src={summary.avatarUrl} kind={summary.type === 'direct' ? undefined : summary.type} size={56} />
            <strong>{summary.name}</strong>
            {detail.description && <span>{detail.description}</span>}
          </div>
          <Tabs items={tabs} value={tab} onChange={setTab} size="sm" fullWidth aria-label="Thông tin cuộc trò chuyện" />
          <div className="msg-info-body">
            {tab === 'members' && <MembersTab detail={detail} myUserId={myUserId} onChanged={onChanged} />}
            {(tab === 'image' || tab === 'file') && <div className="msg-info-section"><MediaTab key={tab} conversationId={summary.id} kind={tab} onOpenImage={onOpenImage} onJumpTo={onJumpTo} /></div>}
            {tab === 'settings' && <SettingsTab key={`${summary.name}|${detail.description || ''}`} detail={detail} onChanged={onChanged} onLeft={onLeft} />}
          </div>
        </>
      )}
    </aside>
  );
}
