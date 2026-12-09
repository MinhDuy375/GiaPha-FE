import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import memberService from '../services/memberService';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import { openMemberProfile } from '../utils/memberProfileNav';
import { API_ORIGIN } from '../services/api';
import { useMasterOptions, optionName } from '../utils/masterOptions';
import { normalizeText } from '../components/ui/internal/utils';
import {
    Alert, Badge, Button, DataTable, EmptyState, Icon, PageHeader, Pagination, Select, Spinner, Tabs, TextField, useFeedback,
} from '../components/ui';

const CARD_PAGE_SIZE = 24;
const TABLE_PAGE_SIZE = 20;
const fallbackAvatar = member => (member.gender === 1 ? '/women.jpg' : '/man.jpg');
const avatarOf = member => (member.avatarUrl ? (member.avatarUrl.startsWith('http') ? member.avatarUrl : `${API_ORIGIN}${member.avatarUrl}`) : fallbackAvatar(member));
const yearsOf = member => `${member.birthYear || '?'} – ${member.deathYear || (member.isAlive ? 'nay' : '?')}`;

const SORTERS = {
    name: (first, second) => (first.fullName || '').localeCompare(second.fullName || '', 'vi'),
    generation: (first, second) => (first.generationLevel || 0) - (second.generationLevel || 0),
    birth: (first, second) => (first.birthYear || 9999) - (second.birthYear || 9999),
};

const ViewIcon = ({ mode }) => (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={mode === 'table' ? 'M3 5h18M3 12h18M3 19h18' : 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'} />
    </svg>
);

export default function Members() {
    const navigate = useNavigate();
    const location = useLocation();
    const { hasPermission } = useFamilyTree();
    const { toast, confirm } = useFeedback();
    const genderOptions = useMasterOptions('GENDER');
    const liveOptions = useMasterOptions('LIVE_STAT');
    const canCreate = hasPermission('member_list.create');
    const canEdit = hasPermission('member_list.edit');
    const canDelete = hasPermission('member_list.delete');
    const canExport = hasPermission('tree_view.export');

    const [viewMode, setViewMode] = useState(() => localStorage.getItem('membersViewMode') || 'table');
    const changeViewMode = mode => { setViewMode(mode); localStorage.setItem('membersViewMode', mode); };
    const [members, setMembers] = useState([]);
    const [search, setSearch] = useState('');
    const [gender, setGender] = useState('');
    const [status, setStatus] = useState('all');
    const [generations, setGenerations] = useState([]);
    const [sortBy, setSortBy] = useState('name');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [cardPage, setCardPage] = useState(1);

    const openProfile = member => openMemberProfile(navigate, location, member.id);
    const openCreate = () => openMemberProfile(navigate, location, 'new');

    const loadMembers = async () => {
        setLoading(true);
        try {
            const membersList = await memberService.getMembers();
            setMembers(membersList);
            setError('');
        } catch (exception) {
            setError(exception.response?.data?.message || 'Không thể tải danh sách thành viên.');
        } finally {
            setLoading(false);
        }
    };
    // Tải trong microtask để không setState đồng bộ trong effect.
    useEffect(() => { Promise.resolve().then(loadMembers); }, []);

    const generationOptions = useMemo(() => [...new Set(members.map(member => member.generationLevel).filter(Boolean))]
        .sort((a, b) => a - b)
        .map(level => ({ value: level, label: `Đời ${level}`, description: `${members.filter(member => member.generationLevel === level).length} người` })), [members]);

    const filteredMembers = useMemo(() => {
        const needle = normalizeText(search);
        const generationSet = new Set(generations.map(Number));
        return members
            .filter(member => !needle || normalizeText(`${member.fullName} ${member.otherNames || ''} ${member.courtesyName || ''}`).includes(needle))
            .filter(member => !gender || String(member.gender) === String(gender))
            .filter(member => status === 'all' || (status === 'alive' ? member.isAlive : !member.isAlive))
            .filter(member => generationSet.size === 0 || generationSet.has(Number(member.generationLevel)))
            .sort(SORTERS[sortBy]);
    }, [members, search, gender, status, generations, sortBy]);

    const hasFilter = Boolean(search || gender || status !== 'all' || generations.length);
    const resetFilter = () => { setSearch(''); setGender(''); setStatus('all'); setGenerations([]); setCardPage(1); };
    const withPageReset = setter => value => { setter(value); setCardPage(1); };

    const aliveCount = members.filter(member => member.isAlive).length;
    const statusLabel = value => optionName(liveOptions, value) || (value === 'alive' ? 'Còn sống' : 'Đã mất');

    const handleDelete = async member => {
        if (!canDelete) return;
        const ok = await confirm({
            variant: 'danger',
            title: 'Xóa thành viên?',
            message: <>Xóa <b>{member.fullName}</b> khỏi gia phả. Các quan hệ liên quan cũng bị ảnh hưởng.</>,
            confirmText: 'Xóa',
            onConfirm: () => memberService.deleteMember(member.id),
        });
        if (!ok) return;
        toast.success(`Đã xóa ${member.fullName}.`);
        await loadMembers();
    };

    const exportExcel = () => {
        const rows = [['Họ và tên', 'Giới tính', 'Đời', 'Năm sinh', 'Năm mất', 'Nghề nghiệp', 'Nơi ở', 'Trạng thái'], ...filteredMembers.map(member => [member.fullName, optionName(genderOptions, member.gender, 'Khác'), member.generationLevel || '', member.birthYear || '', member.deathYear || '', member.occupation || '', member.currentResidence || '', member.isAlive ? 'Còn sống' : 'Đã mất'])];
        const csv = '﻿' + rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
        const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); link.download = 'danh-sach-thanh-vien.xls'; link.click(); URL.revokeObjectURL(link.href);
        toast.success(`Đã xuất ${filteredMembers.length} thành viên${hasFilter ? ' (theo bộ lọc hiện tại)' : ''}.`);
    };

    const rowActions = member => (
        <div className="ui-actions-cell">
            <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="eye" />} title={canEdit ? 'Xem / sửa hồ sơ' : 'Xem hồ sơ'} onClick={() => openProfile(member)} />
            {canDelete && <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => handleDelete(member)} />}
        </div>
    );

    const columns = [
        {
            key: 'fullName', title: 'Thành viên', sortable: true, mobilePrimary: true,
            render: member => <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
                <img src={avatarOf(member)} alt="" style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} onError={e => { e.currentTarget.src = fallbackAvatar(member); }} />
                <span>{member.fullName}</span>
                {member.isInLaw && <Badge size="sm" color="accent" shape="rounded">{member.gender === 1 ? 'Dâu' : 'Rể'}</Badge>}
            </div>,
        },
        { key: 'gender', title: 'Giới tính', sortable: true, sortValue: member => optionName(genderOptions, member.gender, 'Khác'), render: member => optionName(genderOptions, member.gender, 'Khác') },
        { key: 'generationLevel', title: 'Đời', sortable: true, align: 'center', width: 70, render: member => member.generationLevel || '—' },
        {
            key: 'birthYear', title: 'Sinh – mất', sortable: true,
            render: member => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>{yearsOf(member)}{member.isAlive === false && <Badge size="sm" color="neutral">Đã mất</Badge>}</span>,
        },
        { key: 'occupation', title: 'Nghề nghiệp', sortable: true, render: member => member.occupation || <span className="ui-muted">Chưa cập nhật</span> },
        {
            key: 'note', title: 'Ghi chú', hideOnMobile: true,
            render: member => <span title={member.note || ''} style={{ display: 'block', maxWidth: 180, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--color-text-secondary)' }}>{member.note || '—'}</span>,
        },
        { key: 'actions', title: '', align: 'right', render: rowActions },
    ];

    const cardPageCount = Math.max(1, Math.ceil(filteredMembers.length / CARD_PAGE_SIZE));
    const safeCardPage = Math.min(cardPage, cardPageCount);
    const pagedCards = filteredMembers.slice((safeCardPage - 1) * CARD_PAGE_SIZE, safeCardPage * CARD_PAGE_SIZE);

    const emptyProps = {
        title: hasFilter ? 'Không tìm thấy thành viên phù hợp' : 'Chưa có thành viên',
        description: hasFilter ? 'Thử từ khóa khác hoặc bỏ bớt bộ lọc.' : 'Thêm thành viên đầu tiên để bắt đầu gia phả.',
        action: hasFilter
            ? <Button size="sm" variant="outline" onClick={resetFilter}>Xóa bộ lọc</Button>
            : canCreate && <Button size="sm" icon={<Icon name="plus" />} onClick={openCreate}>Thêm thành viên</Button>,
    };

    const toolbar = <>
        <div style={{ width: 240, maxWidth: '100%' }}>
            <TextField
                size="sm"
                icon={<Icon name="search" />}
                placeholder="Tìm theo họ tên, tên khác..."
                value={search}
                onChange={event => withPageReset(setSearch)(event.target.value)}
                aria-label="Tìm thành viên"
                suffix={search && <button type="button" className="ui-select__clear" onClick={() => withPageReset(setSearch)('')} aria-label="Xóa từ khóa"><Icon name="close" size={14} /></button>}
            />
        </div>
        <Tabs
            variant="pill"
            size="sm"
            value={status}
            onChange={withPageReset(setStatus)}
            aria-label="Lọc trạng thái"
            items={[
                { value: 'all', label: 'Tất cả', count: members.length },
                { value: 'alive', label: statusLabel('alive'), count: aliveCount },
                { value: 'deceased', label: statusLabel('deceased'), count: members.length - aliveCount },
            ]}
        />
        <div style={{ width: 150 }}>
            <Select size="sm" clearable placeholder="Giới tính" options={genderOptions.map(option => ({ value: option.dataValue, label: option.name }))} value={gender} onChange={withPageReset(setGender)} />
        </div>
        <div style={{ width: 200 }}>
            <Select size="sm" multiple chips={false} clearable searchable placeholder="Mọi đời" options={generationOptions} value={generations} onChange={withPageReset(setGenerations)} />
        </div>
        {viewMode === 'card' && <div style={{ width: 170 }}>
            <Select size="sm" options={[{ value: 'name', label: 'Theo tên' }, { value: 'generation', label: 'Theo đời' }, { value: 'birth', label: 'Theo năm sinh' }]} value={sortBy} onChange={setSortBy} />
        </div>}
        {hasFilter && <Button size="sm" variant="text" color="neutral" icon={<Icon name="close" />} onClick={resetFilter}>Xóa lọc</Button>}
    </>;

    return (
        <div className="page members-page-container">
            <Navbar />
            <main className="page-content">
                <PageHeader
                    title="Danh sách thành viên"
                    actions={<>
                        <Tabs
                            variant="pill"
                            size="sm"
                            value="list"
                            onChange={value => value === 'tree' && navigate('/family-tree')}
                            aria-label="Chế độ xem gia phả"
                            items={[{ value: 'tree', label: 'Cây', icon: <Icon name="tree" /> }, { value: 'list', label: 'Danh sách', icon: <Icon name="users" /> }]}
                        />
                        <Tabs
                            variant="pill"
                            size="sm"
                            value={viewMode}
                            onChange={changeViewMode}
                            aria-label="Kiểu hiển thị"
                            items={[{ value: 'table', label: 'Bảng', icon: <ViewIcon mode="table" /> }, { value: 'card', label: 'Thẻ', icon: <ViewIcon mode="card" /> }]}
                        />
                        {canExport && <Button variant="outline" color="neutral" icon={<Icon name="download" />} onClick={exportExcel} disabled={filteredMembers.length === 0}>Xuất</Button>}
                        <Button variant="outline" color="neutral" iconOnly icon={<Icon name="refresh" />} title="Làm mới" onClick={loadMembers} loading={loading} />
                        {canCreate && <Button icon={<Icon name="plus" />} onClick={openCreate}>Thêm mới</Button>}
                    </>}
                />

                {error && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={loadMembers}>Thử lại</Button>}>{error}</Alert>}

                {viewMode === 'table' ? (
                    <DataTable
                        columns={columns}
                        data={filteredMembers}
                        loading={loading}
                        pageSize={TABLE_PAGE_SIZE}
                        onRowClick={openProfile}
                        toolbar={toolbar}
                        emptyTitle={emptyProps.title}
                        emptyDescription={emptyProps.description}
                        emptyAction={emptyProps.action}
                    />
                ) : (
                    <div className="card members-table-card">
                        <div className="ui-table-toolbar">{toolbar}</div>
                        {loading ? <div style={{ padding: 40, display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải" /></div>
                            : filteredMembers.length === 0 ? <EmptyState {...emptyProps} />
                                : <>
                                    <div className="members-card-grid">
                                        {pagedCards.map(member => (
                                            <article key={member.id} className={`member-card${member.isAlive === false ? ' is-deceased' : ''}${member.gender === 1 ? ' is-female' : ''}`}>
                                                <button type="button" className="member-card-main" onClick={() => openProfile(member)}>
                                                    <span className="member-card-avatar"><img src={avatarOf(member)} alt="" onError={e => { e.currentTarget.src = fallbackAvatar(member); }} /></span>
                                                    <strong>{member.fullName}</strong>
                                                    <span className="member-card-meta">Đời {member.generationLevel || '?'} · {optionName(genderOptions, member.gender, 'Khác')}{member.isInLaw ? ` · ${member.gender === 1 ? 'Dâu' : 'Rể'}` : ''}</span>
                                                    <span className="member-card-years">{yearsOf(member)}</span>
                                                    {member.occupation && <span className="member-card-job">{member.occupation}</span>}
                                                </button>
                                                <div className="member-card-actions">
                                                    <Button size="sm" variant="outline" color="neutral" onClick={() => openProfile(member)}>{canEdit ? 'Xem / sửa' : 'Xem'}</Button>
                                                    {canDelete && <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => handleDelete(member)} />}
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                    <div className="ui-table-footer">
                                        <Pagination page={safeCardPage} pageCount={cardPageCount} total={filteredMembers.length} pageSize={CARD_PAGE_SIZE} onChange={setCardPage} />
                                    </div>
                                </>}
                    </div>
                )}
            </main>
        </div>
    );
}
