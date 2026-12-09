import { useEffect, useState } from 'react';
import { useFamilyTree } from '../../contexts/FamilyTreeContext';
import eventService from '../../services/eventService';
import memberService from '../../services/memberService';
import messagingService, { messageErrorText } from '../../services/messagingService';
import { Button, ModalShell, Select, Tabs, TextField, useFeedback } from '../ui';
import PeoplePicker from './PeoplePicker';

const KIND_OPTIONS = [
  { value: 'Custom', label: 'Nhóm tự do', description: 'Ví dụ: Ban tu bổ nhà thờ họ' },
  { value: 'Branch', label: 'Theo Chi / Nhánh', description: 'Gợi ý thành viên theo nhánh gia phả' },
  { value: 'Event', label: 'Theo sự kiện', description: 'Ví dụ: Ban tổ chức Giỗ tổ 2026' },
];

// Chỉ mount khi mở (xem trang Messages) nên mỗi lần mở là một form mới.
export default function NewConversationModal({ onClose, onCreated }) {
  const { toast } = useFeedback();
  const { hasPermission } = useFamilyTree();
  const [tab, setTab] = useState('direct');
  const [contacts, setContacts] = useState(null);
  const [members, setMembers] = useState(null);
  const [events, setEvents] = useState(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('Custom');
  const [branchRootId, setBranchRootId] = useState('');
  const [eventId, setEventId] = useState('');
  const [selected, setSelected] = useState([]);
  const [suggesting, setSuggesting] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    messagingService.getContacts().then(setContacts).catch(err => { toast.error(messageErrorText(err)); setContacts([]); });
  }, [toast]);

  // Danh sách thành viên gia phả (chọn người đứng đầu chi) và sự kiện: chỉ tải khi cần và khi có quyền xem
  const canLoadMembers = hasPermission('member_list.view') || hasPermission('tree_view.view');
  const canLoadEvents = hasPermission('event.view');
  useEffect(() => {
    if (kind !== 'Branch' || members || !canLoadMembers) return;
    memberService.getMembers().then(list => setMembers(list || [])).catch(() => setMembers([]));
  }, [kind, members, canLoadMembers]);

  useEffect(() => {
    if (kind !== 'Event' || events || !canLoadEvents) return;
    eventService.getEvents().then(list => setEvents(list || [])).catch(() => setEvents([]));
  }, [kind, events, canLoadEvents]);
  const memberList = canLoadMembers ? members : [];
  const eventList = canLoadEvents ? events : [];

  const openDirect = async (person) => {
    setSaving(true);
    try {
      const { id } = await messagingService.openDirect(person.userId);
      onCreated(id);
    } catch (err) {
      toast.error(messageErrorText(err, 'Không mở được cuộc trò chuyện.'));
    } finally {
      setSaving(false);
    }
  };

  const suggestBranch = async (rootId) => {
    if (!rootId) return;
    setSuggesting(true);
    try {
      const people = await messagingService.getBranchSuggestions(rootId);
      setSelected(current => [...new Set([...current, ...people.map(p => p.userId)])]);
      toast.info(people.length ? `Đã chọn ${people.length} thành viên có tài khoản thuộc chi này.` : 'Chưa có thành viên nào của chi này có tài khoản.');
    } catch (err) {
      toast.error(messageErrorText(err));
    } finally {
      setSuggesting(false);
    }
  };

  const createGroup = async () => {
    if (!name.trim()) { toast.error('Vui lòng nhập tên nhóm.'); return; }
    setSaving(true);
    try {
      const { id } = await messagingService.createGroup({
        name: name.trim(),
        groupKind: kind,
        branchRootMemberId: kind === 'Branch' && branchRootId ? branchRootId : null,
        familyEventId: kind === 'Event' && eventId ? eventId : null,
        userIds: selected,
      });
      toast.success('Đã tạo nhóm trò chuyện.');
      onCreated(id);
    } catch (err) {
      toast.error(messageErrorText(err, 'Không tạo được nhóm.'));
    } finally {
      setSaving(false);
    }
  };

  const memberOptions = (memberList || [])
    .slice()
    .sort((a, b) => (a.generationLevel || 0) - (b.generationLevel || 0) || String(a.fullName).localeCompare(String(b.fullName), 'vi'))
    .map(m => ({ value: m.id, label: m.fullName, description: m.generationLevel ? `Đời ${m.generationLevel}` : undefined }));
  const eventOptions = (eventList || []).map(e => ({ value: e.id, label: e.title || e.name, description: e.eventDate ? new Date(e.eventDate).toLocaleDateString('vi-VN') : undefined }));

  return (
    <ModalShell
      open
      onClose={onClose}
      title="Trò chuyện mới"
      size="md"
      busy={saving}
      mobileSheet
      footer={tab === 'group' ? (
        <>
          <Button variant="outline" color="neutral" onClick={onClose}>Hủy</Button>
          <Button onClick={createGroup} loading={saving} disabled={!name.trim()}>Tạo nhóm{selected.length ? ` (${selected.length + 1} người)` : ''}</Button>
        </>
      ) : null}
    >
      <Tabs
        items={[{ value: 'direct', label: 'Nhắn riêng' }, { value: 'group', label: 'Tạo nhóm' }]}
        value={tab}
        onChange={setTab}
        fullWidth
        aria-label="Loại cuộc trò chuyện"
      />
      <div className="msg-new-body">
        {tab === 'direct' ? (
          <PeoplePicker people={contacts} loading={!contacts} multiple={false} onPick={openDirect} emptyText="Chưa có thành viên nào khác có tài khoản" />
        ) : (
          <div className="msg-new-group">
            <TextField label="Tên nhóm" value={name} onChange={e => setName(e.target.value)} maxLength={150} required placeholder="Ví dụ: Chi 2 - Nhánh Đông" />
            <Select label="Loại nhóm" options={KIND_OPTIONS} value={kind} onChange={value => setKind(value || 'Custom')} mobileSheet />
            {kind === 'Branch' && (
              <div className="msg-new-branch">
                <Select
                  label="Người đứng đầu chi / nhánh"
                  options={memberOptions}
                  value={branchRootId}
                  onChange={value => { setBranchRootId(value); suggestBranch(value); }}
                  searchable
                  clearable
                  loading={!memberList}
                  placeholder={memberList && memberList.length === 0 ? 'Không có quyền xem danh sách thành viên' : 'Chọn thành viên...'}
                  helperText="Hệ thống tự chọn những người có tài khoản thuộc nhánh này (con cháu và vợ/chồng). Bạn có thể bỏ bớt hoặc thêm người."
                />
                {branchRootId && <Button variant="text" size="sm" loading={suggesting} onClick={() => suggestBranch(branchRootId)}>Gợi ý lại</Button>}
              </div>
            )}
            {kind === 'Event' && (
              <Select
                label="Sự kiện"
                options={eventOptions}
                value={eventId}
                onChange={value => setEventId(value)}
                searchable
                clearable
                loading={!eventList}
                placeholder={eventList && eventList.length === 0 ? 'Chưa có sự kiện hoặc không có quyền xem' : 'Chọn sự kiện...'}
              />
            )}
            <div className="msg-new-pick-title">Thành viên ({selected.length} đã chọn)</div>
            <PeoplePicker
              people={contacts}
              loading={!contacts}
              selected={selected}
              onToggle={id => setSelected(current => (current.includes(id) ? current.filter(x => x !== id) : [...current, id]))}
            />
          </div>
        )}
      </div>
    </ModalShell>
  );
}
