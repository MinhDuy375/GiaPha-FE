import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import memberService from '../services/memberService';
import relationshipService from '../services/relationshipService';
import { exportMembersToExcel, downloadMemberTemplate, parseExcelFile } from '../utils/excelUtils';
import {
  Alert, Badge, Button, DataTable, FileInput, Icon, PageHeader, Spinner, Tabs, useFeedback,
} from '../components/ui';

export default function ImportExport() {
  const { currentTree } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('export');

  // Import State
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewFilter, setPreviewFilter] = useState('all');
  const [parsedRows, setParsedRows] = useState([]);
  const [isParsing, setIsParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState(null);

  const loadMembers = async () => {
    setLoading(true);
    try {
      const data = await memberService.getMembers();
      setMembers(data || []);
    } catch (err) {
      console.error('Lỗi lấy danh sách thành viên:', err);
      toast.error(err.response?.data?.message || 'Không thể tải danh sách thành viên.');
    } finally {
      setLoading(false);
    }
  };

  // Tải trong microtask để không setState đồng bộ trong effect.
  useEffect(() => {
    Promise.resolve().then(loadMembers);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTree]);

  const handleExport = () => {
    exportMembersToExcel(members, currentTree?.name || 'Gia Phả');
    toast.success(`Đã xuất ${members.length} thành viên ra file Excel.`);
  };

  const handleFileChange = async (file) => {
    setSelectedFile(file);
    setPreviewFilter('all');
    if (!file) { setParsedRows([]); return; }

    setIsParsing(true);
    setImportResult(null);

    try {
      const rows = await parseExcelFile(file);
      setParsedRows(rows);
      if (!rows.length) toast.warning('File không có dòng dữ liệu nào.');
    } catch (err) {
      toast.error('Không thể đọc file Excel. Vui lòng kiểm tra định dạng file!');
      setSelectedFile(null);
      console.error(err);
    } finally {
      setIsParsing(false);
    }
  };

  const handleImportSubmit = async () => {
    const validRows = parsedRows.filter(r => r.isValid);
    if (validRows.length === 0) {
      toast.warning('Không có hàng dữ liệu nào hợp lệ để nhập!');
      return;
    }

    const ok = await confirm({
      title: `Nhập ${validRows.length} thành viên?`,
      message: `Các thành viên sẽ được thêm vào gia phả theo quan hệ đã xác định trong file.${parsedRows.length > validRows.length ? ` ${parsedRows.length - validRows.length} dòng có lỗi sẽ bị bỏ qua.` : ''}`,
      confirmText: 'Nhập dữ liệu',
    });
    if (!ok) return;

    setImporting(true);
    setImportProgress(0);

    const normalizeRef = value => String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    const identityKey = row => normalizeRef(row.memberKey || row.fullName);
    const findRowByReference = (rows, refValue) => {
      if (!refValue) return null;
      const query = normalizeRef(refValue);
      if (!query) return null;
      return rows.find(row => {
        return identityKey(row) === query || normalizeRef(row.fullName) === query || normalizeRef(row.memberKey) === query;
      }) || null;
    };

    const createdByRef = new Map();
    let successCount = 0;
    let failCount = 0;

    try {
      const orderedRows = [...validRows].sort((a, b) => (a.generationLevel || 1) - (b.generationLevel || 1));

      for (let i = 0; i < orderedRows.length; i++) {
        const row = orderedRows[i];

        try {
          const payload = {
            fullName: row.fullName,
            gender: row.gender,
            isAlive: row.isAlive,
            generationLevel: row.generationLevel,
            birthYear: row.birthYear,
            deathYear: row.deathYear,
            occupation: row.occupation,
            currentResidence: row.currentResidence,
            biography: row.bio,
          };

          const created = await memberService.createMember(payload);
          const memberId = created?.id || created?.data?.id;
          if (!memberId) {
            throw new Error('Server không trả về id thành viên sau khi tạo');
          }

          createdByRef.set(identityKey(row), memberId);
          successCount++;
        } catch (err) {
          console.error(`Lỗi tạo thành viên dòng ${row.rowIndex}:`, err);
          failCount++;
        }

        setImportProgress(Math.round(((i + 1) / orderedRows.length) * 100));
      }

      const relationshipRows = orderedRows.filter(row => row && (row.fatherName || row.motherName || row.spouseName));
      for (let i = 0; i < relationshipRows.length; i++) {
        const row = relationshipRows[i];
        const childId = createdByRef.get(identityKey(row));
        if (!childId) continue;

        try {
          if (row.fatherName) {
            const fatherRow = findRowByReference(orderedRows, row.fatherName);
            const fatherId = fatherRow ? createdByRef.get(identityKey(fatherRow)) : null;
            if (!fatherId) throw new Error(`Không tìm thấy cha "${row.fatherName}" trong file nhập`);
            await relationshipService.createRelationship({
              type: 'parent_child',
              personAId: fatherId,
              personBId: childId,
              order: row.generationLevel || 1,
            });
          }

          if (row.motherName) {
            const motherRow = findRowByReference(orderedRows, row.motherName);
            const motherId = motherRow ? createdByRef.get(identityKey(motherRow)) : null;
            if (!motherId) throw new Error(`Không tìm thấy mẹ "${row.motherName}" trong file nhập`);
            await relationshipService.createRelationship({
              type: 'parent_child',
              personAId: motherId,
              personBId: childId,
              order: row.generationLevel || 1,
            });
          }

          if (row.spouseName) {
            const spouseRow = findRowByReference(orderedRows, row.spouseName);
            const spouseId = spouseRow ? createdByRef.get(identityKey(spouseRow)) : null;
            if (!spouseId) throw new Error(`Không tìm thấy vợ/chồng "${row.spouseName}" trong file nhập`);
            await relationshipService.createRelationship({
              type: 'spouse',
              personAId: childId,
              personBId: spouseId,
              order: 1,
            });
          }
        } catch (err) {
          console.error(`Lỗi tạo quan hệ cho dòng ${row.rowIndex}:`, err);
          failCount++;
        }

        setImportProgress(Math.round(((i + 1) / (relationshipRows.length + orderedRows.length)) * 100 + 50));
      }
    } finally {
      setImporting(false);
      setImportResult({ successCount, failCount });
      if (failCount === 0) toast.success(`Đã nhập ${successCount} thành viên.`);
      else toast.warning(`Nhập ${successCount} thành viên, ${failCount} dòng lỗi.`);
      setParsedRows([]);
      setSelectedFile(null);
      await loadMembers();
    }
  };

  const validCount = parsedRows.filter(r => r.isValid).length;
  const invalidCount = parsedRows.length - validCount;
  const previewRows = previewFilter === 'all' ? parsedRows : parsedRows.filter(row => (previewFilter === 'valid' ? row.isValid : !row.isValid));
  const generationCount = members.reduce((m, x) => Math.max(m, x.generationLevel || 1), 1);

  const previewColumns = [
    { key: 'rowIndex', title: 'Dòng', sortable: true, width: 80, render: row => <strong>Dòng {row.rowIndex}</strong> },
    {
      key: 'isValid', title: 'Trạng thái', sortable: true, sortValue: row => (row.isValid ? 1 : 0),
      render: row => (row.isValid
        ? <Badge size="sm" color="success" icon={<Icon name="check" />}>Hợp lệ</Badge>
        : <span title={row.errors.join(', ')}><Badge size="sm" color="error" icon={<Icon name="warning" />}>{row.errors[0]}</Badge>{row.errors.length > 1 && <span className="ui-muted" style={{ fontSize: '.75rem', marginLeft: 4 }}>+{row.errors.length - 1} lỗi</span>}</span>),
    },
    { key: 'fullName', title: 'Họ và tên', sortable: true, mobilePrimary: true, render: row => row.fullName || '—' },
    { key: 'gender', title: 'Giới tính', render: row => (row.gender === 0 ? 'Nam' : row.gender === 1 ? 'Nữ' : 'Khác') },
    { key: 'generationLevel', title: 'Thế hệ', sortable: true, render: row => `Đời ${row.generationLevel}` },
    { key: 'birthYear', title: 'Năm sinh', sortable: true, render: row => row.birthYear || '—' },
    { key: 'deathYear', title: 'Năm mất', render: row => (row.isAlive ? 'Còn sống' : (row.deathYear || 'Đã mất')) },
    { key: 'occupation', title: 'Nghề nghiệp', hideOnMobile: true, render: row => row.occupation || '—' },
    { key: 'currentResidence', title: 'Nơi ở', hideOnMobile: true, render: row => row.currentResidence || '—' },
  ];

  const feature = (title, text) => (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
      <span className="ui-dialog__icon ui-dialog__icon--success" style={{ width: 34, height: 34, margin: 0, boxShadow: 'none', flexShrink: 0 }}><Icon name="check" size={16} /></span>
      <div><strong>{title}</strong><div className="ui-muted" style={{ fontSize: 13, marginTop: 2 }}>{text}</div></div>
    </div>
  );

  return (
    <div className="page">
      <Navbar />

      <main className="page-content" style={{ maxWidth: 1200, margin: '0 auto' }}>
        <PageHeader title="Nhập & Xuất dữ liệu Excel" />

        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          aria-label="Nhập hoặc xuất"
          items={[
            { value: 'export', label: 'Xuất dữ liệu Excel', icon: <Icon name="download" /> },
            { value: 'import', label: 'Nhập hàng loạt từ Excel', icon: <Icon name="upload" /> },
          ]}
        />

        <div style={{ marginTop: 20 }}>
          {activeTab === 'export' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
              <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 18, color: 'var(--color-text-primary)' }}>Tải về file Excel gia phả</h3>
                  <p className="ui-muted" style={{ fontSize: 14, lineHeight: 1.6 }}>Xuất toàn bộ danh sách thành viên hiện có cùng sheet thống kê tổng quan (Nam/Nữ, Số thế hệ, Trạng thái) ra file chuẩn Excel (.xlsx).</p>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {loading ? <Spinner size="sm" label="Đang tải" /> : <>
                    <Badge color="primary" shape="rounded" icon={<Icon name="users" />}>{members.length} thành viên</Badge>
                    <Badge color="secondary" shape="rounded" icon={<Icon name="tree" />}>{generationCount} thế hệ</Badge>
                    <Badge color="neutral" shape="rounded" icon={<Icon name="file" />}>.xlsx · 2 sheet</Badge>
                  </>}
                </div>
                <Button size="lg" fullWidth icon={<Icon name="download" />} onClick={handleExport} disabled={loading || members.length === 0}>Xuất ngay file Excel (.xlsx)</Button>
              </div>

              <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, fontSize: 14 }}>
                <h3 style={{ margin: 0, fontSize: 18, color: 'var(--color-text-primary)' }}>Tính năng hỗ trợ xuất Excel</h3>
                {feature('Tối ưu định dạng ô & độ rộng cột', 'Cột tự động căn chỉnh vừa vặn với độ dài nội dung tiếng Việt.')}
                {feature('Báo cáo nhiều sheet', 'Phân tách riêng sheet Thống kê và sheet Danh sách giúp dễ xem báo cáo.')}
                {feature('Bảo toàn tiếng Việt có dấu', 'Mã hóa UTF-8 chuẩn xác, không bị lỗi font khi mở trong Excel, Google Sheets.')}
              </div>
            </div>
          )}

          {activeTab === 'import' && (
            <div className="ui-stack" style={{ gap: 20 }}>
              <div className="card" style={{ padding: 24 }}>
                <h3 style={{ margin: '0 0 14px', fontSize: 18, color: 'var(--color-text-primary)' }}>Các bước nhập hàng loạt thành viên từ Excel</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                  <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 16 }}>
                    <Badge size="sm" color="primary" shape="rounded">Bước 1</Badge>
                    <div style={{ fontWeight: 600, margin: '8px 0 6px', color: 'var(--color-text-primary)' }}>Tải file Excel mẫu</div>
                    <p className="ui-muted" style={{ fontSize: 13, marginBottom: 12 }}>Mẫu Excel chuẩn có sẵn cấu trúc cột và hướng dẫn nhập.</p>
                    <Button variant="outline" fullWidth icon={<Icon name="download" />} onClick={downloadMemberTemplate}>Tải file mẫu (.xlsx)</Button>
                  </div>
                  <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 16 }}>
                    <Badge size="sm" color="primary" shape="rounded">Bước 2</Badge>
                    <div style={{ fontWeight: 600, margin: '8px 0 6px', color: 'var(--color-text-primary)' }}>Chọn file Excel đã điền</div>
                    <FileInput compact accept=".xlsx,.xls" value={selectedFile} onChange={handleFileChange} disabled={importing || isParsing} hint={isParsing ? 'Đang đọc dữ liệu...' : 'Chấp nhận .xlsx, .xls'} preview={false} />
                  </div>
                </div>
              </div>

              {importResult && (
                <Alert
                  variant={importResult.failCount === 0 ? 'success' : 'warning'}
                  title="Kết quả nhập dữ liệu"
                  onClose={() => setImportResult(null)}
                >
                  Nhập thành công <strong>{importResult.successCount}</strong> thành viên.{importResult.failCount > 0 && <> Bị lỗi <strong>{importResult.failCount}</strong> dòng (xem chi tiết trong console).</>}
                </Alert>
              )}

              {importing && (
                <div className="card" style={{ padding: 20 }}>
                  <div style={{ marginBottom: 8, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}><Spinner size="sm" /> Đang nhập dữ liệu vào gia phả... ({importProgress}%)</div>
                  <div className="document-progress"><div style={{ width: `${importProgress}%` }} /><span>{importProgress}%</span></div>
                </div>
              )}

              {parsedRows.length > 0 && !importing && (
                <DataTable
                  columns={previewColumns}
                  data={previewRows}
                  rowKey={row => row.rowIndex}
                  pageSize={20}
                  dense
                  rowClassName={row => (row.isValid ? '' : 'import-row-invalid')}
                  emptyTitle="Không có dòng nào"
                  toolbar={<>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, color: 'var(--color-text-primary)' }}>Xem trước dữ liệu ({parsedRows.length} dòng)</h3>
                    </div>
                    <Tabs
                      variant="pill"
                      size="sm"
                      value={previewFilter}
                      onChange={setPreviewFilter}
                      aria-label="Lọc dòng"
                      items={[
                        { value: 'all', label: 'Tất cả', count: parsedRows.length },
                        { value: 'valid', label: 'Hợp lệ', count: validCount },
                        { value: 'invalid', label: 'Có lỗi', count: invalidCount, disabled: invalidCount === 0 },
                      ]}
                    />
                    <span style={{ flex: 1 }} />
                    <Button icon={<Icon name="upload" />} disabled={validCount === 0} onClick={handleImportSubmit}>Nhập {validCount} thành viên hợp lệ</Button>
                  </>}
                />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
