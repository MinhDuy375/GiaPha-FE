import { Alert, Button, Icon, ModalShell, Select, Spinner, TextField, useFeedback } from '../components/ui';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Navbar from '../components/Navbar';
import { MemberFormModal } from './FamilyTree';
import { useLocation, useNavigate } from 'react-router-dom';
import { openMemberProfile } from '../utils/memberProfileNav';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import memberService from '../services/memberService';
import relationshipService from '../services/relationshipService';
import { API_ORIGIN } from '../services/api';
import { useMasterOptions, optionName } from '../utils/masterOptions';

const PAGE_SIZE = 20;

function personName(member) {
  return member?.fullName || '(Chưa có tên)';
}


function formatMemberDate(year, month, day) {
  if (!year && !month && !day) return 'Chưa cập nhật';
  return [day, month, year].filter(Boolean).join('/');
}

function avatarSource(member) {
  if (!member?.avatarUrl) return member?.gender === 1 ? '/women.jpg' : '/man.jpg';
  return member.avatarUrl.startsWith('http') ? member.avatarUrl : `${API_ORIGIN}${member.avatarUrl}`;
}

function PersonAvatar({ member, size = 56, mourningBand = false }) {
  const defaultAvatar = member?.gender === 1 ? '/women.jpg' : '/man.jpg';
  const deceased = member?.isAlive === false;
  // Người đã mất: ảnh đen trắng; dải tang đen chéo ở góc chỉ dùng cho ảnh lớn ở panel thông tin.
  return (
    <span className={`ftb-avatar-wrap${deceased ? ' is-deceased' : ''}`} style={{ width: size, height: size, '--ftb-avatar-size': `${size}px` }} title={deceased ? 'Đã mất' : undefined}>
      <img
        className="ftb-avatar"
        src={avatarSource(member)}
        alt=""
        style={{ width: size, height: size }}
        onError={event => { event.currentTarget.src = defaultAvatar; }}
      />
      {deceased && mourningBand && <span className="ftb-mourning-band" aria-hidden="true" />}
    </span>
  );
}

// Nút "Thao tác" hiện khi rê chuột vào thẻ; bấm mở menu đủ lựa chọn: sửa · thêm vợ/chồng · thêm con · hủy quan hệ
function RelationActions({ member, relation, canEdit, canManage, onEdit, onAdd, onUnlink }) {
  const [menu, setMenu] = useState(null);
  useEffect(() => {
    if (!menu) return undefined;
    const close = () => setMenu(null);
    window.addEventListener('pointerdown', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [menu]);

  if (!canEdit && !canManage) return null;
  const stop = event => event.stopPropagation();
  const toggleMenu = event => {
    const box = event.currentTarget.getBoundingClientRect();
    setMenu(current => (current ? null : { top: box.bottom + 4, right: window.innerWidth - box.right }));
  };
  const run = action => { setMenu(null); action(); };
  return (
    <>
      <button type="button" className={`ftb-card-trigger${menu ? ' is-open' : ''}`} aria-haspopup="menu" aria-expanded={!!menu} onPointerDown={stop} onClick={toggleMenu}>Thao tác</button>
      {menu && (
        <div className="ftb-card-menu" role="menu" style={{ top: menu.top, right: menu.right }} onPointerDown={stop}>
          {canEdit && <button type="button" role="menuitem" onClick={() => run(() => onEdit(member))}><Icon name="edit" size={14} /> Sửa thông tin</button>}
          {canManage && <button type="button" role="menuitem" onClick={() => run(() => onAdd(member, 'spouse'))}><Icon name="heart" size={14} /> Thêm vợ/chồng</button>}
          {canManage && <button type="button" role="menuitem" onClick={() => run(() => onAdd(member, 'parent_child'))}><Icon name="user-plus" size={14} /> Thêm con</button>}
          {canManage && relation && (
            <button type="button" role="menuitem" className="is-danger" onClick={() => run(() => onUnlink(relation))}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg> Hủy quan hệ
            </button>
          )}
        </div>
      )}
    </>
  );
}

// Trái tim cách điệu giữa hai vợ chồng: bấm mở menu ly hôn / thêm con
function CoupleHeart({ canManage, onAddChild, onDivorce }) {
  const [menu, setMenu] = useState(null);
  useEffect(() => {
    if (!menu) return undefined;
    const close = () => setMenu(null);
    window.addEventListener('pointerdown', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [menu]);

  const stop = event => event.stopPropagation();
  const toggleMenu = event => {
    const box = event.currentTarget.getBoundingClientRect();
    setMenu(current => (current ? null : { top: box.bottom + 4, left: box.left + box.width / 2 }));
  };
  const run = action => { setMenu(null); action(); };
  const heart = (
    <svg viewBox="0 0 48 44" width="34" height="31" aria-hidden="true">
      <defs>
        <linearGradient id="ftb-heart-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e0463f" />
          <stop offset="1" stopColor="#a3171a" />
        </linearGradient>
      </defs>
      <path d="M24 41C9 30 3 22 3 14.5 3 8.7 7.6 4 13.3 4c4.2 0 8 2.4 10.7 6.3C26.7 6.4 30.5 4 34.7 4 40.4 4 45 8.7 45 14.5 45 22 39 30 24 41z" fill="url(#ftb-heart-grad)" stroke="#d8aa3c" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M12 12.5c2-2.4 5.2-2.7 7.4-.8" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M24 16.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#f7d774" />
    </svg>
  );
  if (!canManage) return <span className="ftb-couple-heart is-static">{heart}</span>;
  return (
    <>
      <button type="button" className={`ftb-couple-heart${menu ? ' is-open' : ''}`} title="Vợ chồng" aria-label="Tùy chọn vợ chồng" aria-haspopup="menu" aria-expanded={!!menu} onPointerDown={stop} onClick={toggleMenu}>{heart}</button>
      {menu && (
        <div className="ftb-card-menu ftb-card-menu-center" role="menu" style={{ top: menu.top, left: menu.left }} onPointerDown={stop}>
          <button type="button" role="menuitem" onClick={() => run(onAddChild)}><Icon name="user-plus" size={14} /> Thêm con</button>
          <button type="button" role="menuitem" className="is-danger" onClick={() => run(onDivorce)}>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></svg> Ly hôn
          </button>
        </div>
      )}
    </>
  );
}

function RelationPersonCard({ member, caption, selected, relation, canManage, canEdit, onSelect, onUnlink, onEdit, onAdd, compact = false }) {
  const actions = <RelationActions member={member} relation={relation} canEdit={canEdit} canManage={canManage} onEdit={onEdit} onAdd={onAdd} onUnlink={onUnlink} />;
  if (compact) {
    return (
      <article className={`ftb-person-card ftb-person-card-compact${member?.isAlive === false ? ' ftb-person-card-deceased' : ''}`}>
        <button className="ftb-person-select" type="button" onClick={() => onSelect(member.id)} title={`${personName(member)} · ${caption}`}>
          <PersonAvatar member={member} size={36} />
          <span className="ftb-person-card-copy">
            <strong>{personName(member)}</strong>
            <small>{caption}</small>
          </span>
        </button>
        {actions}
      </article>
    );
  }
  return (
    <article className={`ftb-person-card${selected ? ' ftb-person-card-selected' : ''}${member?.isAlive === false ? ' ftb-person-card-deceased' : ''}`}>
      <button className="ftb-person-select" type="button" onClick={() => onSelect(member.id)}>
        <PersonAvatar member={member} size={76} />
        <span className="ftb-person-card-copy">
          <strong>{personName(member)}</strong>
          <small>{caption || `Đời thứ ${member.generationLevel || 1}`}</small>
          <small>{member.birthYear || '?'} – {member.isAlive === false ? (member.deathYear || '?') : 'nay'} · {member.isAlive === false ? 'Đã mất' : 'Còn sống'}</small>
        </span>
      </button>
      {actions}
    </article>
  );
}

function AddRelationDialog({ type, members, selectedId, relationships, canCreateMember, onClose, onAddExisting, onAddNew }) {
  const [targetId, setTargetId] = useState('');
  const [order, setOrder] = useState(() => {
    const related = relationships.filter(relation => relation.type === type
      && (relation.parentId === selectedId || relation.personAId === selectedId || relation.personBId === selectedId));
    return Math.max(0, ...related.map(relation => Number(relation.order) || 0)) + 1;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const alreadyRelated = new Set(relationships
    .filter(relation => relation.type === type
      && (relation.parentId === selectedId || relation.personAId === selectedId || relation.personBId === selectedId))
    .map(relation => relation.parentId === selectedId
      ? relation.childId
      : relation.childId === selectedId
        ? relation.parentId
        : relation.personAId === selectedId
          ? relation.personBId
          : relation.personAId));
  const options = members.filter(member => member.id !== selectedId && !alreadyRelated.has(member.id));

  const handleAddExisting = async event => {
    event.preventDefault();
    if (!targetId) return;
    setSaving(true);
    setError('');
    try {
      await onAddExisting(targetId, order);
      onClose();
    } catch (exception) {
      setError(exception.response?.data?.message || 'Không thể thêm quan hệ.');
    } finally {
      setSaving(false);
    }
  };

  const memberOptions = options.map(member => ({
    value: member.id,
    label: personName(member),
    description: `Đời ${member.generationLevel || 1}${member.birthYear ? ` · ${member.birthYear}` : ''}`,
  }));

  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={handleAddExisting}
      size="sm"
      title={`Thêm ${type === 'spouse' ? 'vợ/chồng' : 'con'}`}
      subtitle="Chọn thành viên hiện có hoặc tạo hồ sơ mới cho người thân."
      icon={<Icon name={type === 'spouse' ? 'heart' : 'user-plus'} />}
      busy={saving}
      mobileSheet
      footer={<>
        {canCreateMember && <Button variant="text" color="neutral" icon={<Icon name="plus" />} disabled={saving} onClick={onAddNew} style={{ marginRight: 'auto' }}>Tạo thành viên mới</Button>}
        <Button variant="outline" color="neutral" disabled={saving} onClick={onClose}>Đóng</Button>
        <Button type="submit" loading={saving} disabled={!targetId}>Thêm quan hệ</Button>
      </>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <Select label="Thành viên trong gia phả" required searchable clearable placeholder="Chọn thành viên" options={memberOptions} value={targetId} onChange={value => setTargetId(value || '')} emptyText="Không còn thành viên phù hợp" />
        <TextField label={type === 'spouse' ? 'Thứ tự hôn nhân' : 'Thứ tự sinh'} type="number" min="1" value={order} onChange={event => setOrder(event.target.value)} />
      </div>
    </ModalShell>
  );
}

function KinshipDialog({ members, selectedMember, onClose }) {
  const [otherId, setOtherId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const checkKinship = async event => {
    event.preventDefault();
    if (!otherId || !selectedMember) return;
    setLoading(true);
    setError('');
    try {
      setResult(await memberService.getKinship(selectedMember.id, otherId));
    } catch (exception) {
      setError(exception.response?.data?.message || 'Không thể tra cứu danh xưng.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      open
      onClose={onClose}
      as="form"
      onSubmit={checkKinship}
      size="sm"
      title="Tra cứu danh xưng"
      subtitle={`Quan hệ giữa ${personName(selectedMember)} và thành viên khác.`}
      icon={<Icon name="users" />}
      busy={loading}
      mobileSheet
      footer={<>
        <Button variant="outline" color="neutral" onClick={onClose}>Đóng</Button>
        <Button type="submit" loading={loading} disabled={!otherId}>Tra cứu</Button>
      </>}
    >
      <div className="ui-stack">
        {error && <Alert variant="error" compact>{error}</Alert>}
        <Select
          label="Người cần tra cứu"
          searchable
          clearable
          placeholder="Chọn thành viên"
          options={members.filter(member => member.id !== selectedMember?.id).map(member => ({ value: member.id, label: personName(member), description: `Đời ${member.generationLevel || 1}` }))}
          value={otherId}
          onChange={value => { setOtherId(value || ''); setResult(null); }}
        />
        {result && (
          <div className="ftb-kinship-result">
            <p><strong>{personName(selectedMember)}</strong> gọi người kia: <b>{result.aCallsB || result.description}</b></p>
            <p>Người kia gọi <strong>{personName(selectedMember)}</strong>: <b>{result.bCallsA || result.description}</b></p>
            {result.description && <small>{result.description}</small>}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

const SELECTED_KEY = 'familyTreeBuilderSelectedId';
const listKey = (page, filters) => `${page}|${filters.search}|${filters.gender}|${filters.status}`;

export default function FamilyTreeBuilder() {
  const { hasPermission } = useFamilyTree();
  const navigate = useNavigate();
  const location = useLocation();
  const genderOptions = useMasterOptions('GENDER');
  const liveOptions = useMasterOptions('LIVE_STAT');
  const canCreateMember = hasPermission('member_list.create');
  const canEditMember = hasPermission('member_list.edit');
  const canManageRelationships = hasPermission('relationship.manage');
  // members / relationships chỉ chứa người đang chọn và người thân trực tiếp (tải theo từng người).
  const [members, setMembers] = useState([]);
  const [relationships, setRelationships] = useState([]);
  const [focusedId, setFocusedId] = useState('');
  const [listData, setListData] = useState(null); // trang hiện tại của danh sách bên phải
  const [allMembers, setAllMembers] = useState(null); // toàn bộ thành viên, chỉ tải khi mở hộp thoại cần chọn người
  const [selectedId, setSelectedId] = useState('');
  const pendingFocusRef = useRef(null);
  // Nhớ người đang chọn để khi quay lại từ trang hồ sơ vẫn đúng người đó.
  useEffect(() => {
    if (!selectedId) return;
    try { sessionStorage.setItem(SELECTED_KEY, selectedId); } catch { /* bỏ qua */ }
  }, [selectedId]);
  const [expandedIds, setExpandedIds] = useState(new Set());
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  // 3 panel cao bằng phần màn hình còn lại (từ mép trên khung tới đáy cửa sổ), cập nhật khi đổi kích thước.
  const layoutRef = useRef(null);
  const fitLayout = useCallback(node => {
    layoutRef.current = node;
    if (!node) return;
    const top = node.getBoundingClientRect().top + window.scrollY;
    node.style.setProperty('--ftb-height', `${Math.max(420, window.innerHeight - top - 16)}px`);
  }, []);
  useEffect(() => {
    const onResize = () => fitLayout(layoutRef.current);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fitLayout]);
  // Thông báo lỗi phía trên làm khung dịch xuống -> tính lại chiều cao.
  useEffect(() => { fitLayout(layoutRef.current); }, [error, fitLayout]);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [initialRelation, setInitialRelation] = useState(null);
  const [relationDialogType, setRelationDialogType] = useState('');
  const [kinshipDialogOpen, setKinshipDialogOpen] = useState(false);

  const { toast, confirm } = useFeedback();
  const showToast = message => toast.success(message);

  const requestRef = useRef(0);
  const lastKeyRef = useRef(null);
  const focusTicketRef = useRef(0);

  const fetchList = useCallback(async ({ page: targetPage, search: term, gender, status, focusId }) => {
    const ticket = ++requestRef.current;
    const data = await memberService.getBuilderList({
      page: targetPage,
      pageSize: PAGE_SIZE,
      search: term || undefined,
      gender: gender === 'all' ? undefined : gender,
      status: status === 'all' ? undefined : status,
      focusId: focusId || undefined,
    });
    if (ticket !== requestRef.current) return null;
    setListData(data);
    return data;
  }, []);

  const loadFocus = useCallback(async id => {
    const ticket = ++focusTicketRef.current;
    try {
      const data = await memberService.getBuilderFocus(id);
      if (ticket !== focusTicketRef.current) return;
      setMembers(Array.isArray(data?.members) ? data.members : []);
      setRelationships(Array.isArray(data?.relationships) ? data.relationships : []);
      setFocusedId(id);
      setError('');
    } catch (exception) {
      if (ticket === focusTicketRef.current) setError(exception.response?.data?.message || 'Không thể tải thông tin thành viên.');
    }
  }, []);

  const loadAllMembers = async () => {
    if (allMembers) return allMembers;
    const data = await memberService.getBuilderData();
    const list = Array.isArray(data?.members) ? data.members : [];
    setAllMembers(list);
    return list;
  };

  // Lần vào trang: chỉ tải trang đầu của danh sách (hoặc trang chứa người đã chọn trước đó).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let savedId = null;
        try { savedId = sessionStorage.getItem(SELECTED_KEY); } catch { /* bỏ qua */ }
        const data = await memberService.getBuilderList({ page: 1, pageSize: PAGE_SIZE, focusId: savedId || undefined });
        if (!active) return;
        lastKeyRef.current = listKey(data.page, { search: '', gender: 'all', status: 'all' });
        setListData(data);
        setPage(data.page);
        const id = savedId && data.focusFound ? savedId : data.defaultFocusId || '';
        if (savedId && data.focusFound) pendingFocusRef.current = savedId;
        if (id) setSelectedId(id);
      } catch (exception) {
        if (active) setError(exception.response?.data?.message || 'Không thể tải dữ liệu xây dựng phả hệ.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  // Đổi người chọn -> tải hồ sơ và người thân của họ.
  useEffect(() => {
    if (!selectedId) return;
    Promise.resolve().then(() => loadFocus(selectedId));
  }, [selectedId, loadFocus]);

  // Đổi trang / tìm kiếm / bộ lọc -> tải trang tương ứng từ máy chủ (tìm kiếm chờ 250ms sau lần gõ cuối).
  useEffect(() => {
    if (!listData) return undefined;
    const filters = { search, gender: genderFilter, status: statusFilter };
    const key = listKey(page, filters);
    if (key === lastKeyRef.current) return undefined;
    const timer = setTimeout(async () => {
      try {
        const data = await fetchList({ page, ...filters });
        if (data) {
          lastKeyRef.current = key;
          if (data.page !== page) { lastKeyRef.current = listKey(data.page, filters); setPage(data.page); }
        }
      } catch (exception) {
        setError(exception.response?.data?.message || 'Không thể tải danh sách thành viên.');
      }
    }, search ? 250 : 0);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, genderFilter, statusFilter, fetchList]);

  // Sau khi thêm / sửa / hủy quan hệ: tải lại trang hiện tại và hồ sơ đang xem.
  const refresh = async (preferredId = selectedId) => {
    setAllMembers(null);
    const filters = { search, gender: genderFilter, status: statusFilter };
    try {
      const jump = preferredId && preferredId !== selectedId;
      const data = await fetchList({ page, ...filters, focusId: jump ? preferredId : undefined });
      if (data) {
        lastKeyRef.current = listKey(data.page, filters);
        setPage(data.page);
        if (jump && data.focusFound) pendingFocusRef.current = preferredId;
      }
      if (jump) setSelectedId(preferredId);
      else await loadFocus(preferredId);
    } catch (exception) {
      setError(exception.response?.data?.message || 'Không thể tải lại dữ liệu.');
    }
  };

  const memberById = useMemo(() => new Map(members.map(member => [String(member.id), member])), [members]);
  const selectedMember = memberById.get(String(focusedId)) || null;

  const selectedParents = relationships
    .filter(relation => relation.childId === focusedId)
    .map(relation => ({ member: memberById.get(String(relation.parentId)), relation }))
    .filter(item => item.member);
  const selectedChildren = relationships
    .filter(relation => relation.parentId === focusedId)
    .map(relation => ({ member: memberById.get(String(relation.childId)), relation }))
    .filter(item => item.member)
    .sort((a, b) => (a.member.birthOrder ?? Number.MAX_SAFE_INTEGER) - (b.member.birthOrder ?? Number.MAX_SAFE_INTEGER)
      || personName(a.member).localeCompare(personName(b.member), 'vi'));
  // Không hiện khối "Cha mẹ" cho dâu/rể, hoặc người đời 1 chưa ghi nhận cha mẹ (thủy tổ).
  const showParents = !!selectedMember && !selectedMember.isInLaw
    && !((selectedMember.generationLevel || 1) <= 1 && selectedParents.length === 0);
  const selectedSpouses = relationships
    .filter(relation => relation.type === 'spouse' && (relation.personAId === focusedId || relation.personBId === focusedId))
    .map(relation => ({
      member: memberById.get(String(relation.personAId === focusedId ? relation.personBId : relation.personAId)),
      relation,
    }))
    .filter(item => item.member)
    .sort((a, b) => (a.relation.order || 1) - (b.relation.order || 1));

  const activeFilterCount = (genderFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0);
  const pageEntries = listData?.items || [];
  const listTotal = listData?.total || 0;
  const totalPages = Math.max(1, Math.ceil(listTotal / PAGE_SIZE));
  const safePage = listData?.page || 1;
  const canViewKinship = hasPermission('member_list.view');

  // Chọn một thành viên và đưa danh sách tới dòng của người đó ở đúng đời (chuyển trang, cuộn tới, nháy sáng).
  const rowRefs = useRef(new Map());
  const focusMember = async id => {
    setSelectedId(id);
    pendingFocusRef.current = id;
    try {
      let filters = { search, gender: genderFilter, status: statusFilter };
      let data = await fetchList({ page, ...filters, focusId: id });
      if (data && !data.focusFound) {
        // Người này đang bị bộ lọc ẩn -> bỏ lọc để hiện ra đúng đời.
        filters = { search: '', gender: 'all', status: 'all' };
        data = await fetchList({ page: 1, ...filters, focusId: id });
      }
      if (data) {
        lastKeyRef.current = listKey(data.page, filters);
        setSearch(filters.search); setGenderFilter(filters.gender); setStatusFilter(filters.status);
        setPage(data.page);
      }
    } catch (exception) {
      setError(exception.response?.data?.message || 'Không thể tải danh sách thành viên.');
    }
  };
  useEffect(() => {
    const id = pendingFocusRef.current;
    if (!id) return;
    const row = rowRefs.current.get(id);
    if (!row) return;
    pendingFocusRef.current = null;
    row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    row.classList.remove('ftb-list-row-flash');
    void row.offsetWidth;
    row.classList.add('ftb-list-row-flash');
  });

  const toggleExpanded = id => setExpandedIds(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  const handleUnlink = async (relation, texts = {}) => {
    if (!canManageRelationships) return;
    const ok = await confirm({ variant: 'warning', title: texts.title || 'Hủy liên kết này?', message: texts.message || 'Hồ sơ của các thành viên sẽ được giữ nguyên, chỉ xóa quan hệ giữa họ.', confirmText: texts.confirmText || 'Hủy liên kết', cancelText: 'Giữ lại' });
    if (!ok) return;
    try {
      await relationshipService.deleteRelationship(relation.type === 'spouse' ? 'spouse' : 'parent', relation.id);
      await refresh(selectedId);
      showToast(texts.toast || 'Đã hủy liên kết gia đình.');
    } catch (exception) {
      setError(exception.response?.data?.message || 'Không thể hủy quan hệ.');
    }
  };

  const handleAddExisting = async (targetId, order) => {
    if (!canManageRelationships || !focusedId) return;
    const spouse = relationDialogType === 'spouse';
    await relationshipService.createRelationship({
      type: spouse ? 'spouse' : 'parent_child',
      personAId: focusedId,
      personBId: targetId,
      order: Number(order),
    });
    await refresh(selectedId);
    showToast(spouse ? 'Đã thêm quan hệ vợ/chồng.' : 'Đã thêm quan hệ cha/mẹ - con.');
  };

  const openNewRelative = () => {
    const type = relationDialogType;
    const person = selectedMember;
    if (!person) return;
    setRelationDialogType('');
    setEditingMember(null);
    setInitialRelation({
      type,
      memberId: person.id,
      parentField: person.gender === 0 ? 'fatherId' : 'motherId',
      defaultGender: type === 'spouse' && person.gender === 0 ? 1 : 0,
    });
    setMemberModalOpen(true);
  };

  const handleMemberSave = async data => {
    const { avatarFile, ...memberData } = data;
    let memberId;
    if (editingMember) {
      memberId = editingMember.id;
      await memberService.updateMember(memberId, memberData);
    } else {
      const result = await memberService.createMember(memberData);
      memberId = result.id;
    }
    if (avatarFile && memberId) await memberService.uploadAvatar(memberId, avatarFile);
    setMemberModalOpen(false);
    setInitialRelation(null);
    setEditingMember(null);
    await refresh(memberId || selectedId);
    showToast(editingMember ? 'Đã cập nhật thành viên.' : 'Đã thêm thành viên.');
  };

  const openCreateMember = async initial => {
    try { await loadAllMembers(); } catch (exception) { setError(exception.response?.data?.message || 'Không thể tải danh sách thành viên.'); return; }
    setEditingMember(null);
    setInitialRelation(initial || null);
    setMemberModalOpen(true);
  };

  // Hộp thoại chọn người cần toàn bộ danh sách -> tải một lần khi mở.
  const openRelationDialog = async type => {
    try { await loadAllMembers(); } catch (exception) { setError(exception.response?.data?.message || 'Không thể tải danh sách thành viên.'); return; }
    setRelationDialogType(type);
  };
  const openProfileOf = member => openMemberProfile(navigate, location, member.id);
  // Thêm quan hệ cho một người trên thẻ: chọn người đó trước rồi mở hộp thoại.
  const openRelationFor = async (member, type) => {
    if (member.id !== focusedId) {
      focusMember(member.id);
      await loadFocus(member.id);
    }
    await openRelationDialog(type);
  };
  const openKinshipDialog = async () => {
    try { await loadAllMembers(); } catch (exception) { setError(exception.response?.data?.message || 'Không thể tải danh sách thành viên.'); return; }
    setKinshipDialogOpen(true);
  };

  return (
    <div className="page">
      <Navbar />
      <main className="page-content ftb-page-content">
        {error && <Alert variant="error" className="ftb-page-error" onClose={() => setError('')}>{error}</Alert>}
        {loading ? (
          <div className="ftb-loading" style={{ display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải dữ liệu phả hệ" /></div>
        ) : (listData?.totalAll ?? 0) === 0 ? (
          <section className="ftb-empty card">
            <h2>Chưa có thành viên trong phả hệ</h2>
            <p>Thêm thành viên đời đầu để bắt đầu xây dựng các nhánh gia đình.</p>
            {canCreateMember && <Button icon={<Icon name="plus" />} onClick={() => openCreateMember(null)}>Thêm ông tổ</Button>}
          </section>
        ) : (
          <section className="ftb-layout" ref={fitLayout}>
            <aside className="ftb-panel ftb-detail-panel">
              {selectedMember ? (
                <>
                  <div className="ftb-profile">
                    <PersonAvatar member={selectedMember} size={104} mourningBand />
                    <h3>{personName(selectedMember)}</h3>
                    <span className="ftb-generation-badge">{(selectedMember.generationLevel || 1) <= 1 && selectedSpouses.length > 0 ? (selectedMember.gender === 1 ? 'Tổ mẫu' : 'Tổ phụ') : `Đời thứ ${selectedMember.generationLevel || 1}`}</span>
                  </div>
                  <dl className="ftb-details">
                    <div><dt>Giới tính</dt><dd>{optionName(genderOptions, selectedMember.gender, 'Khác')}</dd></div>
                    <div><dt>Ngày sinh</dt><dd>{formatMemberDate(selectedMember.birthYear, selectedMember.birthMonth, selectedMember.birthDay)}</dd></div>
                    <div><dt>Ngày mất</dt><dd>{selectedMember.isAlive ? 'Còn sống' : formatMemberDate(selectedMember.deathYear, selectedMember.deathMonth, selectedMember.deathDay)}</dd></div>
                    <div><dt>Tên húy</dt><dd>{selectedMember.tabooName || 'Chưa cập nhật'}</dd></div>
                    <div><dt>Tên tự / tên khác</dt><dd>{selectedMember.courtesyName || selectedMember.otherNames || 'Chưa cập nhật'}</dd></div>
                    <div><dt>Nghề nghiệp</dt><dd>{selectedMember.occupation || 'Chưa cập nhật'}</dd></div>
                    <div><dt>Quê quán / nơi ở</dt><dd>{selectedMember.currentResidence || 'Chưa cập nhật'}</dd></div>
                    {selectedMember.phoneNumber && <div><dt>Điện thoại</dt><dd>{selectedMember.phoneNumber}</dd></div>}
                    {selectedMember.biography && <div className="ftb-detail-wide"><dt>Tiểu sử</dt><dd>{selectedMember.biography}</dd></div>}
                    {selectedMember.note && <div className="ftb-detail-wide"><dt>Ghi chú</dt><dd>{selectedMember.note}</dd></div>}
                  </dl>
                  <div className="ftb-profile-actions">
                    <Button variant="outline" color="neutral" icon={<Icon name="eye" />} onClick={() => openMemberProfile(navigate, location, selectedMember.id)}>Xem thông tin</Button>
                    {canManageRelationships && (
                      <>
                        <Button variant="soft" icon={<Icon name="heart" />} onClick={() => openRelationDialog('spouse')}>Thêm hôn nhân</Button>
                        <Button variant="soft" icon={<Icon name="user-plus" />} onClick={() => openRelationDialog('parent_child')}>Thêm con</Button>
                      </>
                    )}
                    {canViewKinship && <Button variant="text" icon={<Icon name="users" />} onClick={openKinshipDialog}>Tra danh xưng</Button>}
                  </div>
                </>
              ) : <p className="ftb-muted">Chọn một thành viên trong danh sách để xem thông tin.</p>}
            </aside>

            <section className="ftb-panel ftb-family-panel" aria-label="Quan hệ gia đình">
              {!selectedMember ? <p className="ftb-muted">Chưa chọn thành viên.</p> : (
                <div className="ftb-family-graph">
                  {showParents && <>
                    <div className="ftb-relation-group">
                      <h3>Cha mẹ</h3>
                      {selectedParents.length ? (
                        <div className="ftb-relation-cards">
                          {selectedParents.map(({ member, relation }) => (
                            <RelationPersonCard key={relation.id} compact member={member} caption={relation.type === 'adopted_child' ? 'Cha/mẹ nuôi' : 'Cha/mẹ'} selected={member.id === selectedId} relation={relation} canManage={canManageRelationships} onSelect={focusMember} canEdit={canEditMember} onEdit={openProfileOf} onAdd={openRelationFor} onUnlink={handleUnlink} />
                          ))}
                        </div>
                      ) : <p className="ftb-muted">Chưa ghi nhận cha mẹ.</p>}
                    </div>
                    <div className="ftb-family-connector" aria-hidden="true" />
                  </>}
                  <div className="ftb-relation-group">
                    <h3>Người đang chọn và vợ/chồng</h3>
                    <div className="ftb-relation-cards ftb-couple-cards">
                      <RelationPersonCard member={selectedMember} caption="Đang chọn" selected relation={null} canManage={false} onSelect={setSelectedId} canEdit={canEditMember} onEdit={openProfileOf} onAdd={openRelationFor} onUnlink={handleUnlink} />
                      {selectedSpouses.map(({ member, relation }) => (
                        <Fragment key={relation.id}>
                        <CoupleHeart
                          canManage={canManageRelationships}
                          onAddChild={() => openRelationFor(selectedMember, 'parent_child')}
                          onDivorce={() => handleUnlink(relation, { title: 'Xác nhận ly hôn?', message: 'Quan hệ vợ/chồng sẽ bị xóa. Hồ sơ của hai người và con cái được giữ nguyên.', confirmText: 'Ly hôn', toast: 'Đã ghi nhận ly hôn.' })}
                        />
                        <RelationPersonCard member={member} caption={`Vợ/chồng · Thứ tự ${relation.order || 1}`} selected={member.id === selectedId} relation={relation} canManage={canManageRelationships} onSelect={focusMember} canEdit={canEditMember} onEdit={openProfileOf} onAdd={openRelationFor} onUnlink={handleUnlink} />
                        </Fragment>
                      ))}
                      {!selectedSpouses.length && <span className="ftb-muted ftb-no-spouse">Chưa ghi nhận vợ/chồng.</span>}
                    </div>
                  </div>
                  <div className="ftb-family-connector" aria-hidden="true" />
                  <div className="ftb-relation-group">
                    <h3>Con cái <span>({selectedChildren.length})</span></h3>
                    {selectedChildren.length ? (
                      <div className="ftb-relation-cards">
                        {selectedChildren.map(({ member, relation }) => (
                          <RelationPersonCard key={relation.id} compact member={member} caption={`${relation.type === 'adopted_child' ? 'Con nuôi' : 'Con'} thứ ${member.birthOrder || relation.order || '?'}`} selected={member.id === selectedId} relation={relation} canManage={canManageRelationships} onSelect={focusMember} canEdit={canEditMember} onEdit={openProfileOf} onAdd={openRelationFor} onUnlink={handleUnlink} />
                        ))}
                      </div>
                    ) : <p className="ftb-muted">Chưa ghi nhận con cái.</p>}
                    {canManageRelationships && (
                      <div className="ftb-relation-cards ftb-add-child-row">
                        <button type="button" className="ftb-add-card" onClick={() => openRelationDialog('parent_child')}>
                          <span className="ftb-add-card-icon" aria-hidden="true">+</span>
                          <span>Thêm con</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            <aside className="ftb-panel ftb-list-panel">
              <div className="ftb-list-filters">
                <div className="ftb-search-row">
                  <div className="ftb-search">
                    <TextField size="sm" icon={<Icon name="search" />} aria-label="Tìm thành viên" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Tìm tên thành viên..." />
                  </div>
                  <button
                    type="button"
                    className={`ftb-filter-toggle${activeFilterCount ? ' is-active' : ''}`}
                    onClick={() => setFilterOpen(current => !current)}
                    aria-expanded={filterOpen}
                    aria-label="Bộ lọc"
                    title="Lọc theo giới tính, trạng thái"
                  >
                    <Icon name="filter" size={18} />
                    {activeFilterCount > 0 && <span className="ftb-filter-badge">{activeFilterCount}</span>}
                  </button>
                </div>
                {filterOpen && (
                  <div className="ftb-filter-popover">
                    <Select size="sm" label="Giới tính" mobileSheet={false} clearable placeholder="Mọi giới tính" options={genderOptions.map(option => ({ value: option.dataValue, label: option.name }))} value={genderFilter === 'all' ? '' : genderFilter} onChange={value => { setGenderFilter(value === '' || value == null ? 'all' : String(value)); setPage(1); }} />
                    <Select size="sm" label="Trạng thái" mobileSheet={false} clearable placeholder="Mọi trạng thái" options={liveOptions.map(option => ({ value: option.dataValue, label: option.name }))} value={statusFilter === 'all' ? '' : statusFilter} onChange={value => { setStatusFilter(value === '' || value == null ? 'all' : String(value)); setPage(1); }} />
                    <div className="ftb-filter-actions">
                      <Button size="sm" variant="text" color="neutral" disabled={!activeFilterCount} onClick={() => { setGenderFilter('all'); setStatusFilter('all'); setPage(1); }}>Xóa lọc</Button>
                      <Button size="sm" onClick={() => setFilterOpen(false)}>Xong</Button>
                    </div>
                  </div>
                )}
              </div>
              <div className="ftb-member-list">
                {!pageEntries.length ? <p className="ftb-muted ftb-list-empty">Không tìm thấy thành viên phù hợp.</p> : (
                  pageEntries.map((member, index) => {
                    const generation = member.generationLevel || 1;
                    const previousGeneration = pageEntries[index - 1]?.generationLevel || 1;
                    const showGeneration = index === 0 || generation !== previousGeneration;
                    const children = (member.children || []).map(item => ({ relation: { id: item.relationId }, child: item }));
                    const expanded = expandedIds.has(member.id);
                    return (
                      <div key={member.id}>
                        {showGeneration && <div className="ftb-generation-heading">Đời thứ {generation}</div>}
                        <div
                          ref={node => { if (node) rowRefs.current.set(member.id, node); else rowRefs.current.delete(member.id); }}
                          className={`ftb-list-row${selectedId === member.id ? ' ftb-list-row-active' : ''}`}
                        >
                          <button className="ftb-list-person" type="button" onClick={() => setSelectedId(member.id)}>
                            <span className={`ftb-gender-dot ftb-gender-${member.gender}`}>{member.gender === 1 ? '♀' : member.gender === 0 ? '♂' : '•'}</span>
                            <span className="ftb-list-person-name">{personName(member)}</span>
                            {member.isAlive === false && <span className="ftb-deceased-mark" title="Đã mất">✝</span>}
                          </button>
                          {children.length > 0 && (
                            <button className={`ftb-expand-button${expanded ? ' is-open' : ''}`} type="button" onClick={() => toggleExpanded(member.id)} aria-expanded={expanded} aria-label={`${expanded ? 'Thu gọn' : 'Xem'} các con của ${personName(member)}`} title={`${children.length} người con`}>
                              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                            </button>
                          )}
                        </div>
                        {expanded && (
                          <ul className="ftb-child-dropdown">
                            {children.map(({ relation, child }) => (
                              <li key={relation.id}>
                                <button type="button" onClick={() => focusMember(child.id)} title={`Đến ${personName(child)} ở đời ${child.generationLevel || '?'}`}>
                                  <span className={`ftb-gender-dot ftb-gender-${child.gender}`}>{child.gender === 1 ? '♀' : child.gender === 0 ? '♂' : '•'}</span>
                                  <span className="ftb-list-person-name">{personName(child)}</span>
                                  {child.isAlive === false && <span className="ftb-deceased-mark" title="Đã mất">✝</span>}
                                  <span className="ftb-child-go" aria-hidden="true">→</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              <div className="ftb-pagination">
                <span>{listTotal ? `${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, listTotal)} / ${listTotal}` : '0 kết quả'}</span>
                <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="chevronLeft" />} disabled={safePage <= 1} onClick={() => setPage(Math.max(1, safePage - 1))} title="Trang trước" />
                <span>{safePage}/{totalPages}</span>
                <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="chevronRight" />} disabled={safePage >= totalPages} onClick={() => setPage(Math.min(totalPages, safePage + 1))} title="Trang sau" />
              </div>
            </aside>
          </section>
        )}
      </main>

      <MemberFormModal
        open={memberModalOpen}
        onClose={() => {
          setMemberModalOpen(false);
          setEditingMember(null);
          setInitialRelation(null);
        }}
        onSave={handleMemberSave}
        members={allMembers || members}
        editingMember={editingMember}
        initialRelation={initialRelation}
      />
      {relationDialogType && <AddRelationDialog
        key={`${relationDialogType}-${focusedId}`}
        type={relationDialogType}
        members={allMembers || members}
        selectedId={focusedId}
        relationships={relationships}
        canCreateMember={canCreateMember}
        onClose={() => setRelationDialogType('')}
        onAddExisting={handleAddExisting}
        onAddNew={openNewRelative}
      />}
      {kinshipDialogOpen && <KinshipDialog key={selectedMember?.id} members={allMembers || members} selectedMember={selectedMember} onClose={() => setKinshipDialogOpen(false)} />}
    </div>
  );
}
