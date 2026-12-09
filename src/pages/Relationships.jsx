import { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import memberService from '../services/memberService';
import relationshipService from '../services/relationshipService';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import { useMasterOptions, optionName } from '../utils/masterOptions';
import { toMemberOptions } from '../utils/memberOptions';
import { normalizeText } from '../components/ui/internal/utils';
import {
    Alert, Badge, Button, DataTable, Icon, ModalShell, PageHeader, Select, Tabs, TextField, useFeedback,
} from '../components/ui';

const EMPTY_FORM = { type: 'parent_child', personAId: '', personBId: '', order: 1 };
const TYPE_COLOR = { parent_child: 'primary', adopted_child: 'accent', spouse: 'secondary' };

export default function Relationships() {
    const relTypes = useMasterOptions('REL_TYPE');
    const { hasPermission } = useFamilyTree();
    const { toast, confirm } = useFeedback();
    const canEdit = hasPermission('relationship.manage');
    const [members, setMembers] = useState([]);
    const [relations, setRelations] = useState({ parents: [], spouses: [] });
    const [form, setForm] = useState(EMPTY_FORM);
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [formError, setFormError] = useState('');
    const [formOpen, setFormOpen] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const [memberData, relationshipData] = await Promise.all([memberService.getMembers(), relationshipService.getRelationships()]);
            setMembers(memberData);
            setRelations(relationshipData);
            setLoadError('');
        } catch (exception) {
            setLoadError(exception.response?.data?.message || 'Không thể tải dữ liệu quan hệ.');
        } finally { setLoading(false); }
    };
    // Tải trong microtask để không setState đồng bộ trong effect.
    useEffect(() => { Promise.resolve().then(load); }, []);

    const openForm = () => { setForm(EMPTY_FORM); setFormError(''); setFormOpen(true); };
    const setField = (field) => (value) => setForm(current => ({ ...current, [field]: value }));
    const isSpouse = form.type === 'spouse';

    const save = async event => {
        event.preventDefault();
        if (!canEdit || !form.personAId || !form.personBId) return;
        if (String(form.personAId) === String(form.personBId)) { setFormError('Người A và người B phải là hai người khác nhau.'); return; }
        setSaving(true); setFormError('');
        try {
            await relationshipService.createRelationship({ ...form, order: Number(form.order) || 1 });
            setFormOpen(false);
            toast.success('Đã thêm quan hệ.');
            await load();
        } catch (exception) { setFormError(exception.response?.data?.message || 'Không thể thêm quan hệ.'); }
        finally { setSaving(false); }
    };

    const remove = async (item) => {
        if (!canEdit) return;
        const ok = await confirm({
            variant: 'danger',
            title: 'Xóa quan hệ?',
            message: <><b>{item.label}</b>: {item.personA?.fullName || 'Không rõ'} — {item.personB?.fullName || 'Không rõ'}</>,
            confirmText: 'Xóa',
            onConfirm: () => relationshipService.deleteRelationship(item.type === 'spouse' ? 'spouse' : 'parent', item.id),
        });
        if (ok) { toast.success('Đã xóa quan hệ.'); await load(); }
    };

    const parentRows = relations.parents.map(item => ({ ...item, label: optionName(relTypes, item.type === 'adopted_child' ? 'adopted_child' : 'parent_child') }));
    const spouseRows = relations.spouses.map(item => ({ ...item, type: 'spouse', label: optionName(relTypes, 'spouse') }));
    const rows = useMemo(() => {
        const needle = normalizeText(search);
        return [...parentRows, ...spouseRows]
            .filter(item => filter === 'all' || (filter === 'spouse' ? item.type === 'spouse' : item.type !== 'spouse'))
            .filter(item => !needle || normalizeText(`${item.personA?.fullName} ${item.personB?.fullName}`).includes(needle));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [relations, relTypes, filter, search]);

    const memberOptions = toMemberOptions(members);
    const typeOptions = relTypes.map(option => ({ value: option.dataValue, label: option.name }));

    const columns = [
        { key: 'label', title: 'Loại', sortable: true, render: item => <Badge color={TYPE_COLOR[item.type] || 'neutral'} shape="rounded">{item.label}</Badge> },
        { key: 'personA', title: 'Người A', sortable: true, mobilePrimary: true, sortValue: item => item.personA?.fullName, render: item => <strong>{item.personA?.fullName || 'Không rõ'}</strong> },
        { key: 'personB', title: 'Người B', sortable: true, sortValue: item => item.personB?.fullName, render: item => item.personB?.fullName || 'Không rõ' },
        { key: 'order', title: 'Thứ tự', sortable: true, align: 'center', width: 90 },
        ...(canEdit ? [{
            key: 'actions', title: '', align: 'right', width: 60,
            render: item => <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa quan hệ" onClick={() => remove(item)} />,
        }] : []),
    ];

    return <div className="page"><Navbar /><main className="page-content">
        <PageHeader
            title="Quản lý quan hệ"
            actions={canEdit && <Button icon={<Icon name="plus" />} onClick={openForm}>Thêm quan hệ</Button>}
        />
        {loadError && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={load}>Thử lại</Button>}>{loadError}</Alert>}

        <DataTable
            columns={columns}
            data={rows}
            rowKey={item => `${item.type}-${item.id}`}
            loading={loading}
            pageSize={20}
            emptyTitle={search ? 'Không tìm thấy quan hệ phù hợp' : 'Chưa có quan hệ'}
            emptyDescription={search ? 'Thử từ khóa khác hoặc đổi bộ lọc.' : canEdit ? 'Thêm quan hệ cha mẹ – con hoặc vợ chồng giữa các thành viên.' : undefined}
            emptyAction={!search && canEdit && <Button size="sm" icon={<Icon name="plus" />} onClick={openForm}>Thêm quan hệ</Button>}
            toolbar={<>
                <Tabs
                    variant="pill"
                    size="sm"
                    value={filter}
                    onChange={setFilter}
                    aria-label="Lọc loại quan hệ"
                    items={[
                        { value: 'all', label: 'Tất cả', count: parentRows.length + spouseRows.length },
                        { value: 'parent', label: 'Cha mẹ', count: parentRows.length },
                        { value: 'spouse', label: 'Vợ chồng', count: spouseRows.length },
                    ]}
                />
                <span style={{ flex: 1 }} />
                <div style={{ width: 260, maxWidth: '100%' }}>
                    <TextField size="sm" icon={<Icon name="search" />} placeholder="Tìm theo tên" value={search} onChange={event => setSearch(event.target.value)} aria-label="Tìm theo tên" />
                </div>
            </>}
        />

        <ModalShell
            open={canEdit && formOpen}
            onClose={() => setFormOpen(false)}
            as="form"
            onSubmit={save}
            title="Thêm quan hệ mới"
            icon={<Icon name="link" />}
            busy={saving}
            mobileSheet
            footer={<>
                <Button variant="outline" color="neutral" onClick={() => setFormOpen(false)} disabled={saving}>Hủy</Button>
                <Button type="submit" loading={saving} disabled={!form.personAId || !form.personBId}>Lưu quan hệ</Button>
            </>}
        >
            <div className="ui-stack">
                {formError && <Alert variant="error" compact>{formError}</Alert>}
                <Select label="Loại quan hệ" required options={typeOptions} value={form.type} onChange={setField('type')} />
                <Select
                    label={isSpouse ? 'Người A' : 'Người A (cha / mẹ)'}
                    required searchable clearable
                    placeholder="Chọn thành viên"
                    options={memberOptions}
                    value={form.personAId}
                    onChange={setField('personAId')}
                />
                <Select
                    label={isSpouse ? 'Người B (vợ / chồng)' : 'Người B (con)'}
                    required searchable clearable
                    placeholder="Chọn thành viên"
                    options={toMemberOptions(members, { disabled: [form.personAId] })}
                    value={form.personBId}
                    onChange={setField('personBId')}
                />
                <TextField label="Thứ tự" type="number" min="1" value={form.order} onChange={event => setField('order')(event.target.value)} helperText={isSpouse ? 'Thứ tự vợ/chồng (1 = cả)' : 'Thứ tự con trong gia đình'} />
            </div>
        </ModalShell>
    </main></div>;
}

