import { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import memberService from '../services/memberService';
import { toMemberOptions } from '../utils/memberOptions';
import { Alert, Badge, Button, EmptyState, Icon, PageHeader, Select, Spinner } from '../components/ui';
import KinshipReferenceModal from '../components/KinshipReferenceModal';

export default function Kinship() {
    const [treeData, setTreeData] = useState({ members: [], relationships: [] });
    const [fromId, setFromId] = useState('');
    const [toId, setToId] = useState('');
    const [lookupState, setLookupState] = useState({ key: '', result: null, error: '' });
    const [loading, setLoading] = useState(true);
    const [treeError, setTreeError] = useState('');
    const [showReference, setShowReference] = useState(false);

    useEffect(() => {
        memberService.getTreeData()
            .then(data => {
                const normalized = {
                    members: Array.isArray(data?.members) ? data.members.filter(Boolean) : [],
                    relationships: Array.isArray(data?.relationships) ? data.relationships.filter(Boolean) : []
                };
                setTreeData(normalized);
            })
            .catch(() => setTreeError('Không thể tải dữ liệu gia phả.'))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        let isCurrentLookup = true;
        if (!fromId || !toId) return () => { isCurrentLookup = false; };

        const key = `${fromId}:${toId}`;
        memberService.getKinship(fromId, toId)
            .then(res => {
                if (isCurrentLookup) setLookupState({ key, result: res, error: '' });
            })
            .catch(exception => {
                if (isCurrentLookup) {
                    setLookupState({
                        key,
                        result: null,
                        error: exception.response?.data?.message || 'Không thể tra cứu danh xưng.'
                    });
                }
            });

        return () => { isCurrentLookup = false; };
    }, [fromId, toId]);

    const activeLookupKey = fromId && toId ? `${fromId}:${toId}` : '';
    const result = lookupState.key === activeLookupKey ? lookupState.result : null;
    const error = lookupState.key === activeLookupKey ? lookupState.error : '';
    const lookingUp = Boolean(activeLookupKey) && lookupState.key !== activeLookupKey;
    const sameMember = Boolean(fromId) && String(fromId) === String(toId);

    // Dữ liệu cây có thể trả về full_name hoặc fullName.
    const members = useMemo(() => treeData.members.map(member => ({ ...member, fullName: member.fullName || member.full_name })), [treeData.members]);
    const nameOf = id => members.find(member => member.id === id)?.fullName || '';
    const swap = () => { setFromId(toId); setToId(fromId); };

    return (
        <div className="page">
            <Navbar />
            <main className="page-content">
                <PageHeader
                    title="Tra cứu danh xưng"
                    actions={<Button variant="outline" color="neutral" icon={<Icon name="book" />} onClick={() => setShowReference(true)}>Bảng danh xưng tham khảo</Button>}
                />
                <KinshipReferenceModal open={showReference} onClose={() => setShowReference(false)} />

                <div className="card" style={{ padding: 24, maxWidth: 900, width: '100%', margin: '0 auto 20px' }}>
                    <div className="kinship-pickers">
                        <Select label="Người A" searchable clearable placeholder="Chọn thành viên" options={toMemberOptions(members)} value={fromId} onChange={setFromId} disabled={loading} loading={loading} />
                        <Button variant="soft" iconOnly icon={<Icon name="switch" />} title="Đổi chiều A ⇄ B" onClick={swap} disabled={!fromId && !toId} className="kinship-swap" />
                        <Select label="Người B" searchable clearable placeholder="Chọn thành viên" options={toMemberOptions(members, { disabled: [fromId] })} value={toId} onChange={setToId} disabled={loading} loading={loading} />
                    </div>
                </div>

                <div style={{ maxWidth: 900, margin: '0 auto' }}>
                    {treeError && <Alert variant="error" style={{ marginBottom: 20 }}>{treeError}</Alert>}
                    {error && <Alert variant="warning" title="Không tra cứu được" style={{ marginBottom: 20 }}>{error}</Alert>}
                    {sameMember && <Alert variant="info" style={{ marginBottom: 20 }}>Hãy chọn hai người khác nhau.</Alert>}

                    {!activeLookupKey && !loading && !treeError && (
                        <div className="card"><EmptyState icon={<Icon name="users" size={28} />} title="Chọn hai thành viên" description="Kết quả xưng hô hai chiều và đường quan hệ sẽ hiện ở đây." /></div>
                    )}
                    {lookingUp && !sameMember && <div className="card" style={{ padding: 40, display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tra cứu" /></div>}

                    {result && (
                        <div className="card" style={{ padding: 28 }}>
                            <div style={{ textAlign: 'center', fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-primary)', marginBottom: 22 }}>
                                {result.description}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                                {[[fromId, toId, result.aCallsB], [toId, fromId, result.bCallsA]].map(([speaker, target, term]) => (
                                    <div key={speaker} style={{ padding: 18, background: 'var(--color-surface-alt)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}>
                                        <div className="ui-muted" style={{ fontSize: '.78rem' }}><b style={{ color: 'var(--color-text-secondary)' }}>{nameOf(speaker)}</b> gọi <b style={{ color: 'var(--color-text-secondary)' }}>{nameOf(target)}</b> là</div>
                                        <strong style={{ display: 'block', fontSize: '1.5rem', marginTop: 8, color: 'var(--color-text-primary)' }}>{term}</strong>
                                    </div>
                                ))}
                            </div>

                            {result.pathLabels?.length > 0 && (
                                <div style={{ marginTop: 22, borderTop: '1px solid var(--color-border)', paddingTop: 16 }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 10px', color: 'var(--color-text-primary)' }}>Đường quan hệ</h3>
                                    <ol className="kinship-path">
                                        {result.pathLabels.map((label, index) => (
                                            <li key={`label-${index}`}><Badge size="sm" color="primary" shape="rounded">{index + 1}</Badge><span>{label}</span></li>
                                        ))}
                                    </ol>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
