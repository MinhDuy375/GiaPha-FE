import { useMemo, useState } from 'react';
import { Badge, DataTable, Icon, ModalShell, Tabs, TextField } from './ui';
import { normalizeText } from './ui/internal/utils';
import { KINSHIP_GROUPS, KINSHIP_REFERENCE } from '../utils/kinshipReference';

const groupLabel = Object.fromEntries(KINSHIP_GROUPS.map(group => [group.value, group.label]));

export default function KinshipReferenceModal({ open, onClose }) {
    const [group, setGroup] = useState(KINSHIP_GROUPS[0].value);
    const [query, setQuery] = useState('');
    const searching = query.trim() !== '';

    // Khi gõ tìm kiếm thì tìm trên toàn bảng, không chỉ trong nhóm đang chọn.
    const rows = useMemo(() => {
        if (!searching) return KINSHIP_REFERENCE.filter(row => row.group === group);
        const needle = normalizeText(query);
        return KINSHIP_REFERENCE.filter(row => normalizeText(`${row.term} ${row.relation} ${row.call} ${row.note}`).includes(needle));
    }, [group, query, searching]);

    const columns = [
        { key: 'term', title: 'Tên gọi', mobilePrimary: true, render: row => <strong>{row.term}</strong> },
        { key: 'generation', title: 'Đời', width: 64, align: 'center', render: row => <Badge size="sm" shape="rounded" color={row.generation.startsWith('+') ? 'primary' : row.generation === '0' ? 'neutral' : 'gold'}>{row.generation}</Badge> },
        ...(searching ? [{ key: 'group', title: 'Nhóm', render: row => groupLabel[row.group] }] : []),
        { key: 'relation', title: 'Là ai so với mình' },
        { key: 'call', title: 'Mình xưng' },
        { key: 'note', title: 'Ghi chú', render: row => row.note || '—' },
    ];

    return (
        <ModalShell
            open={open}
            onClose={onClose}
            size="xl"
            icon={<Icon name="book" />}
            title="Bảng danh xưng tham khảo"
            subtitle="Cách gọi phổ biến ở miền Bắc. Cột Đời: + là bề trên, − là bề dưới so với mình."
        >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 14 }}>
                <div style={{ flex: '1 1 auto', minWidth: 0, opacity: searching ? 0.5 : 1 }}>
                    <Tabs variant="pill" size="sm" value={group} onChange={value => { setGroup(value); setQuery(''); }} items={KINSHIP_GROUPS} aria-label="Nhóm danh xưng" />
                </div>
                <div style={{ flex: '0 1 260px', minWidth: 200 }}>
                    <TextField icon={<Icon name="search" />} placeholder="Tìm tên gọi, quan hệ…" value={query} onChange={event => setQuery(event.target.value)} aria-label="Tìm danh xưng" />
                </div>
            </div>
            <DataTable columns={columns} data={rows} rowKey={row => `${row.group}-${row.term}`} dense striped emptyTitle="Không tìm thấy danh xưng phù hợp" />
            <p className="ui-muted" style={{ fontSize: '.8rem', margin: '12px 0 0' }}>
                Cách gọi có thể khác nhau giữa các vùng miền và từng gia đình. Kết quả tra cứu ở trang này tính theo dữ liệu quan hệ trong gia phả.
            </p>
        </ModalShell>
    );
}
