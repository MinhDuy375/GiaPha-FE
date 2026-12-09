import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import familyTreeService from '../services/familyTreeService';
import memberService from '../services/memberService';
import membershipService from '../services/membershipService';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import { toMemberOptions } from '../utils/memberOptions';
import {
    Alert, Badge, Button, DataTable, EmptyState, Icon, ModalShell, PageHeader, Select, Spinner, Tabs, TextField, useFeedback,
} from '../components/ui';

const emptyReview = { request: null, roleGroupId: '', linkedMemberId: '' };
const formatDate = value => new Date(value).toLocaleDateString('vi-VN');

export default function Membership() {
    const navigate = useNavigate();
    const { hasPermission } = useFamilyTree();
    const { toast, confirm } = useFeedback();
    const canViewCode = hasPermission('membership.code.view');
    const canManage = hasPermission('membership.manage');
    const [tab, setTab] = useState('families');
    const [trees, setTrees] = useState([]);
    const [currentTree, setCurrentTree] = useState(null);
    const [requests, setRequests] = useState([]);
    const [members, setMembers] = useState([]);
    const [roleGroups, setRoleGroups] = useState([]);
    const [joinOpen, setJoinOpen] = useState(false);
    const [joinCode, setJoinCode] = useState('');
    const [joinError, setJoinError] = useState('');
    const [review, setReview] = useState(emptyReview);
    const [reviewError, setReviewError] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const load = async () => {
        setLoading(true);
        try {
            const [treeData, currentData] = await Promise.all([familyTreeService.getMyTrees(), membershipService.getCurrentTree()]);
            setTrees(treeData); setCurrentTree(currentData); setError('');
            if (canViewCode || canManage) {
                const memberData = await memberService.getMembers(); setMembers(memberData);
            }
            if (canManage) {
                const [requestData, groupData] = await Promise.all([membershipService.getJoinRequests(), membershipService.getRoleGroups()]);
                setRequests(requestData); setRoleGroups(groupData);
            }
        } catch (exception) { setError(exception.response?.data?.message || 'Không thể tải thông tin tham gia gia tộc.'); }
        finally { setLoading(false); }
    };
    // Tải trong microtask để không setState đồng bộ trong effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { Promise.resolve().then(load); }, [canManage, canViewCode]);

    const openJoin = () => { setJoinCode(''); setJoinError(''); setJoinOpen(true); };
    const join = async event => {
        event.preventDefault(); if (!joinCode.trim()) return;
        setSaving(true); setJoinError('');
        try {
            const result = await membershipService.join(joinCode.trim().toUpperCase());
            toast.success(result.message || 'Đã gửi yêu cầu tham gia.');
            setJoinCode(''); setJoinOpen(false); await load();
        } catch (exception) { setJoinError(exception.response?.data?.message || 'Không thể gửi yêu cầu tham gia.'); }
        finally { setSaving(false); }
    };

    const copyCode = async () => {
        if (!currentTree?.joinCode) return;
        try {
            await navigator.clipboard.writeText(currentTree.joinCode);
            toast.success('Đã sao chép mã gia tộc.');
        } catch {
            toast.warning(`Không sao chép tự động được. Mã gia tộc: ${currentTree.joinCode}`);
        }
    };

    const openReview = request => { setReviewError(''); setReview({ request, roleGroupId: roleGroups[0]?.id || '', linkedMemberId: '' }); };
    const approve = async event => {
        event.preventDefault(); if (!review.request || !review.roleGroupId) return;
        setSaving(true); setReviewError('');
        try {
            await membershipService.approve(review.request.id, { roleGroupId: review.roleGroupId, linkedMemberId: review.linkedMemberId || null });
            toast.success(`Đã duyệt ${review.request.userName || review.request.email}.`);
            setReview(emptyReview); await load();
        } catch (exception) { setReviewError(exception.response?.data?.message || 'Không thể phê duyệt yêu cầu.'); }
        finally { setSaving(false); }
    };
    const reject = async request => {
        const ok = await confirm({
            variant: 'danger',
            title: 'Từ chối yêu cầu tham gia?',
            message: <>Yêu cầu của <b>{request.userName || request.email}</b> sẽ bị từ chối.</>,
            confirmText: 'Từ chối',
            onConfirm: () => membershipService.reject(request.id),
        });
        if (ok) { toast.success('Đã từ chối yêu cầu.'); await load(); }
    };

    const requestColumns = [
        { key: 'userName', title: 'Người dùng', sortable: true, mobilePrimary: true, render: request => <strong>{request.userName || 'Chưa cập nhật'}</strong> },
        { key: 'email', title: 'Email', sortable: true },
        { key: 'createdAt', title: 'Ngày gửi', sortable: true, sortValue: request => new Date(request.createdAt).getTime(), render: request => formatDate(request.createdAt) },
        {
            key: 'actions', title: '', align: 'right',
            render: request => <div className="ui-actions-cell">
                <Button size="sm" variant="soft" color="success" icon={<Icon name="check" />} onClick={() => openReview(request)}>Đồng ý</Button>
                <Button size="sm" variant="text" color="danger" onClick={() => reject(request)}>Từ chối</Button>
            </div>,
        },
    ];

    return <div className="page"><Navbar /><main className="page-content">
        <PageHeader
            title="Tham gia gia tộc"
            actions={<Button icon={<Icon name="plus" />} onClick={openJoin}>Tham gia một gia tộc</Button>}
        />
        {error && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={load}>Thử lại</Button>}>{error}</Alert>}

        <Tabs
            value={tab}
            onChange={setTab}
            aria-label="Thông tin gia tộc"
            items={[
                { value: 'families', label: 'Gia tộc của bạn', count: loading ? undefined : trees.length },
                { value: 'requests', label: 'Yêu cầu tham gia', count: canManage && !loading ? requests.length : undefined },
            ]}
        />
        <div style={{ marginTop: 16 }}>
            {loading ? <div className="card" style={{ padding: 44, display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải" /></div>
                : tab === 'families' ? <div className="ui-stack">
                    {currentTree && canViewCode && <div className="card" style={{ padding: 20, borderLeft: '4px solid var(--color-primary)' }}>
                        <div className="ui-muted" style={{ fontSize: '.76rem', fontWeight: 700, textTransform: 'uppercase' }}>Mã gia tộc hiện tại</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
                            <strong style={{ fontFamily: 'monospace', letterSpacing: '.16em', fontSize: '1.5rem', color: 'var(--color-text-primary)' }}>{currentTree.joinCode}</strong>
                            <Button size="sm" variant="soft" icon={<Icon name="copy" />} onClick={copyCode}>Sao chép</Button>
                        </div>
                        <div className="ui-muted" style={{ fontSize: '.82rem', marginTop: 8 }}>Chia sẻ mã này để mời người thân gửi yêu cầu tham gia.</div>
                    </div>}
                    {trees.length === 0 && <div className="card"><EmptyState title="Bạn chưa tham gia gia tộc nào" description="Nhập mã gia tộc do người thân chia sẻ để gửi yêu cầu." action={<Button size="sm" icon={<Icon name="plus" />} onClick={openJoin}>Tham gia</Button>} /></div>}
                    {trees.map(tree => <div className="card" key={tree.familyTreeId} style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                        <div>
                            <h2 style={{ fontSize: '1.1rem', marginBottom: 6, color: 'var(--color-text-primary)' }}>{tree.name}</h2>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                {tree.role && <Badge size="sm" color="primary" shape="rounded">{tree.role}</Badge>}
                                {currentTree?.id && String(currentTree.id) === String(tree.familyTreeId) && <Badge size="sm" color="success" dot>Đang mở</Badge>}
                                <span className="ui-muted" style={{ fontSize: '.85rem' }}>Tham gia từ {formatDate(tree.createdAt)}</span>
                            </div>
                        </div>
                        <Button size="sm" variant="outline" iconRight={<Icon name="chevronRight" />} onClick={() => navigate('/select-tree')}>Mở gia tộc</Button>
                    </div>)}
                </div>
                    : !canManage ? <div className="card"><EmptyState icon={<Icon name="shield" size={28} />} title="Không có quyền" description="Bạn không có quyền xem yêu cầu tham gia." /></div>
                        : <DataTable
                            columns={requestColumns}
                            data={requests}
                            pageSize={20}
                            defaultSort={{ key: 'createdAt', direction: 'desc' }}
                            emptyTitle="Chưa có yêu cầu đang chờ"
                            emptyDescription="Chia sẻ mã gia tộc để người thân gửi yêu cầu tham gia."
                        />}
        </div>

        <ModalShell
            open={joinOpen}
            onClose={() => setJoinOpen(false)}
            as="form"
            onSubmit={join}
            size="sm"
            title="Tham gia một gia tộc"
            icon={<Icon name="users" />}
            busy={saving}
            mobileSheet
            footer={<>
                <Button variant="outline" color="neutral" onClick={() => setJoinOpen(false)} disabled={saving}>Hủy</Button>
                <Button type="submit" loading={saving} disabled={joinCode.trim().length === 0}>Gửi yêu cầu</Button>
            </>}
        >
            <div className="ui-stack">
                {joinError && <Alert variant="error" compact>{joinError}</Alert>}
                <TextField
                    label="Mã gia tộc"
                    required
                    maxLength={6}
                    value={joinCode}
                    onChange={event => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="Ví dụ: A1B2C3"
                    autoComplete="off"
                    data-autofocus
                    style={{ fontFamily: 'monospace', letterSpacing: '.2em', textTransform: 'uppercase' }}
                    helperText="Sau khi gửi, quản trị viên gia tộc sẽ chọn vai trò và thành viên liên kết cho bạn."
                />
            </div>
        </ModalShell>

        <ModalShell
            open={Boolean(review.request)}
            onClose={() => setReview(emptyReview)}
            as="form"
            onSubmit={approve}
            title="Duyệt thành viên"
            icon={<Icon name="user-check" />}
            busy={saving}
            mobileSheet
            footer={<>
                <Button variant="outline" color="neutral" onClick={() => setReview(emptyReview)} disabled={saving}>Hủy</Button>
                <Button type="submit" color="success" icon={<Icon name="check" />} loading={saving} disabled={!review.roleGroupId}>Phê duyệt</Button>
            </>}
        >
            <div className="ui-stack">
                {reviewError && <Alert variant="error" compact>{reviewError}</Alert>}
                <Select
                    label="Vai trò trong gia tộc"
                    required
                    placeholder="Chọn vai trò"
                    options={roleGroups.map(group => ({ value: group.id, label: group.name, description: group.description }))}
                    value={review.roleGroupId}
                    onChange={value => setReview(current => ({ ...current, roleGroupId: value }))}
                />
                <Select
                    label="Liên kết thành viên"
                    searchable
                    clearable
                    placeholder="Không liên kết"
                    options={toMemberOptions(members)}
                    value={review.linkedMemberId}
                    onChange={value => setReview(current => ({ ...current, linkedMemberId: value }))}
                    helperText="Gắn tài khoản với một người trong cây gia phả (có thể để trống)."
                />
            </div>
        </ModalShell>
    </main></div>;
}
