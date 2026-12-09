import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, FileInput, Icon, ModalShell, Spinner, useFeedback } from '../ui';
import { useFamilyTree } from '../../contexts/FamilyTreeContext';
import financeService from '../../services/financeService';
import useDocumentExport from '../../hooks/useDocumentExport';
import {
  amountInWords, categoryName, errorMessage, formatDate, formatDateTime, formatMoney, paymentLabel, TX_STATUS, TX_TYPE, txTypeLabel,
} from '../../utils/financeUtils';
import { DocumentExporter, VoucherDocument } from './FinanceDocuments';
import { ReasonModal, TxStatusBadge } from './FinanceShared';

const isImage = item => (item.contentType || '').startsWith('image/');

function Attachment({ item, canDelete, onDelete }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!isImage(item)) return undefined;
    let objectUrl;
    let alive = true;
    financeService.getAttachment(item.id, true).then(blob => {
      if (!alive) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => {});
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [item]);

  const open = async () => {
    const tab = window.open('', '_blank');
    try {
      const blob = await financeService.getAttachment(item.id, true);
      const objectUrl = URL.createObjectURL(new Blob([blob], { type: item.contentType || blob.type }));
      if (tab) tab.location.replace(objectUrl); else window.open(objectUrl, '_blank');
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } catch {
      tab?.close();
    }
  };

  return (
    <div className="fin-attachment">
      <button type="button" className="fin-attachment__thumb" onClick={open} title={`Mở ${item.fileName}`}>
        {isImage(item) ? (url ? <img src={url} alt={item.fileName} /> : <Spinner size="sm" />) : <Icon name="file" size={28} />}
      </button>
      <span className="fin-attachment__name" title={item.fileName}>{item.fileName}</span>
      {canDelete && <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa chứng từ" onClick={() => onDelete(item)} />}
    </div>
  );
}

/** Chi tiết phiếu thu / chi: thông tin, nhật ký kiểm toán, chứng từ và các thao tác theo trạng thái. */
export default function TransactionDetailModal({ id, incomeCategories = [], expenseCategories = [], treeName, onClose, onEdit, onAdjust, onChanged }) {
  const { hasPermission } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const exporter = useDocumentExport();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState([]);
  const [reasonDialog, setReasonDialog] = useState(null);

  const load = useCallback(() => financeService.getTransaction(id)
    .then(data => { setDetail(data); setError(''); })
    .catch(exception => setError(errorMessage(exception, 'Không tải được phiếu.'))), [id]);
  useEffect(() => { load(); }, [load]);

  if (!detail) {
    return (
      <ModalShell open onClose={onClose} title="Chi tiết phiếu" size="lg">
        {error ? <Alert variant="error">{error}</Alert> : <div className="fin-center"><Spinner label="Đang tải phiếu..." /></div>}
      </ModalShell>
    );
  }

  const tx = detail.transaction;
  const income = tx.type === TX_TYPE.INCOME;
  const categories = income ? incomeCategories : expenseCategories;
  const canManage = hasPermission(income ? 'finance_income.manage' : 'finance_expense.manage');
  const canApprove = !income && hasPermission('finance_expense.approve');
  const editable = canManage && !tx.isLocked && tx.status !== TX_STATUS.CANCELLED;

  const act = async (action, successText) => {
    setBusy(true);
    try {
      const result = await action();
      if (result?.warning) toast.warning(result.warning);
      toast.success(successText);
      await load();
      onChanged?.();
    } catch (exception) {
      toast.error(errorMessage(exception, 'Không thực hiện được.'));
    } finally { setBusy(false); }
  };

  const remove = async () => {
    const ok = await confirm({ variant: 'danger', title: 'Xóa phiếu nháp?', message: <>Xóa phiếu <b>{tx.code}</b> cùng chứng từ đính kèm.</>, confirmText: 'Xóa', onConfirm: () => financeService.deleteTransaction(tx.id) });
    if (!ok) return;
    toast.success('Đã xóa phiếu nháp.');
    onChanged?.();
    onClose();
  };

  const uploadFiles = () => act(async () => { await financeService.uploadAttachments(tx.id, files); setFiles([]); }, 'Đã thêm chứng từ.');
  const deleteAttachment = async item => {
    const ok = await confirm({ variant: 'danger', title: 'Xóa chứng từ?', message: item.fileName, confirmText: 'Xóa', onConfirm: () => financeService.deleteAttachment(item.id) });
    if (ok) { toast.success('Đã xóa chứng từ.'); load(); onChanged?.(); }
  };

  const voucher = <VoucherDocument tx={tx} treeName={treeName} categories={categories} attachmentCount={detail.attachments.length} />;
  const party = tx.memberName || tx.counterpartyName || '—';
  const audit = [
    { label: 'Lập phiếu', name: tx.createdByName, at: tx.createdAt },
    tx.updatedAt && { label: 'Cập nhật', name: tx.updatedByName, at: tx.updatedAt },
    tx.approvedAt && { label: 'Phê duyệt', name: tx.approvedByName, at: tx.approvedAt },
    tx.cancelledAt && { label: 'Hủy phiếu', name: tx.cancelledByName, at: tx.cancelledAt, note: tx.cancelReason },
  ].filter(Boolean);

  return (
    <>
      <ModalShell
        open
        onClose={onClose}
        busy={busy}
        size="lg"
        mobileSheet
        title={`${txTypeLabel(tx.type)} ${tx.code}`}
        icon={<Icon name="file" />}
        footer={<>
          <Button variant="outline" color="neutral" icon={<Icon name="printer" />} onClick={() => exporter.run(voucher, { action: 'print', title: tx.code })} disabled={exporter.busy}>In phiếu</Button>
          <Button variant="outline" color="neutral" icon={<Icon name="download" />} onClick={() => exporter.run(voucher, { action: 'pdf', fileName: tx.code })} loading={exporter.busy}>PDF</Button>
          <span className="fin-footer-spacer" />
          {canManage && tx.status === TX_STATUS.DRAFT && <Button variant="text" color="danger" icon={<Icon name="trash" />} onClick={remove}>Xóa</Button>}
          {editable && (tx.status === TX_STATUS.COMPLETED || tx.status === TX_STATUS.PENDING) && (
            <Button variant="outline" color="danger" onClick={() => setReasonDialog('cancel')}>Hủy phiếu</Button>
          )}
          {canManage && tx.isLocked && tx.status === TX_STATUS.COMPLETED && (
            <Button variant="outline" icon={<Icon name="plus" />} onClick={() => onAdjust(tx)}>Lập phiếu điều chỉnh</Button>
          )}
          {editable && <Button variant="outline" icon={<Icon name="edit" />} onClick={() => onEdit(tx)}>Sửa</Button>}
          {editable && tx.status === TX_STATUS.DRAFT && <Button icon={<Icon name="check" />} onClick={() => act(() => financeService.submitTransaction(tx.id), income ? 'Đã ghi sổ phiếu thu.' : 'Đã gửi phiếu chi.')}>{income ? 'Ghi sổ' : 'Gửi'}</Button>}
          {canApprove && tx.status === TX_STATUS.PENDING && !tx.isLocked && <>
            <Button variant="outline" color="danger" onClick={() => setReasonDialog('reject')}>Từ chối</Button>
            <Button color="success" icon={<Icon name="check" />} onClick={() => act(() => financeService.approveTransaction(tx.id), 'Đã duyệt phiếu chi.')}>Duyệt chi</Button>
          </>}
        </>}
      >
        <div className="ui-stack">
          {tx.isLocked && <Alert variant="info" compact icon={<Icon name="lock" size={18} />}>Phiếu thuộc kỳ đã khóa sổ, không sửa hoặc hủy được. Nếu sai sót hãy lập phiếu điều chỉnh.</Alert>}
          {tx.status === TX_STATUS.CANCELLED && <Alert variant="error" compact>Đã hủy: {tx.cancelReason}</Alert>}
          {tx.status === TX_STATUS.DRAFT && tx.rejectReason && <Alert variant="warning" compact>Bị từ chối duyệt: {tx.rejectReason}</Alert>}
          {tx.status === TX_STATUS.PENDING && <Alert variant="warning" compact>Phiếu chi vượt hạn mức của quỹ, đang chờ người có quyền duyệt.</Alert>}

          <div className={`fin-detail-amount ${income ? 'is-income' : 'is-expense'}`}>
            <div>
              <span>{income ? 'Số tiền thu' : 'Số tiền chi'}</span>
              <strong>{income ? '+' : '−'}{formatMoney(tx.amount)}</strong>
              <em>{amountInWords(tx.amount)}</em>
            </div>
            <TxStatusBadge status={tx.status} locked={tx.isLocked} />
          </div>

          <dl className="fin-detail-grid">
            <dt>Ngày giao dịch</dt><dd>{formatDate(tx.transactionDate)}{tx.lunarDate && <small> · ÂL {tx.lunarDate}</small>}</dd>
            <dt>Quỹ</dt><dd>{tx.fundName}</dd>
            <dt>{income ? 'Nguồn thu' : 'Mục đích chi'}</dt><dd>{categoryName(categories, tx.category)}</dd>
            <dt>Hình thức</dt><dd>{paymentLabel(tx.paymentMethod)}</dd>
            <dt>{income ? 'Người nộp' : 'Người nhận'}</dt><dd>{party}{tx.counterpartyAddress && <small> · {tx.counterpartyAddress}</small>}</dd>
            {tx.campaignName && <><dt>Đợt thu</dt><dd>{tx.campaignName}</dd></>}
            {tx.familyEventTitle && <><dt>Sự kiện</dt><dd>{tx.familyEventTitle}</dd></>}
            {tx.ancestralHallName && <><dt>Nhà thờ họ</dt><dd>{tx.ancestralHallName}</dd></>}
            {tx.deceasedName && <><dt>Mộ phần</dt><dd>{tx.deceasedName}</dd></>}
            {tx.isAdjustment && <><dt>Điều chỉnh cho</dt><dd>Phiếu {tx.adjustsCode}</dd></>}
            {detail.adjustments.length > 0 && <><dt>Phiếu điều chỉnh</dt><dd>{detail.adjustments.map(item => `${item.code} (${item.type === TX_TYPE.INCOME ? '+' : '−'}${formatMoney(item.amount)})`).join(', ')}</dd></>}
            <dt>Diễn giải</dt><dd className="fin-pre">{tx.description || '—'}</dd>
          </dl>

          <section>
            <h3 className="fin-section-title">Nhật ký phiếu</h3>
            <ul className="fin-audit">
              {audit.map(item => (
                <li key={item.label}><b>{item.label}</b> · {item.name || 'Không rõ'} · {formatDateTime(item.at)}{item.note && <em> — {item.note}</em>}</li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="fin-section-title">Chứng từ đính kèm ({detail.attachments.length})</h3>
            {detail.attachments.length === 0 && <p className="ui-muted">Chưa có chứng từ.</p>}
            <div className="fin-attachments">
              {detail.attachments.map(item => <Attachment key={item.id} item={item} canDelete={editable} onDelete={deleteAttachment} />)}
            </div>
            {editable && (
              <div className="fin-attach-upload">
                <FileInput multiple compact maxFiles={10} accept=".jpg,.jpeg,.png,.webp,.gif,.bmp,.heic,.pdf" maxSize={10 * 1024 * 1024} value={files} onChange={setFiles} hint="Thêm ảnh hoặc PDF, tối đa 10MB mỗi file" />
                {files.length > 0 && <Button size="sm" icon={<Icon name="upload" />} onClick={uploadFiles} loading={busy}>Tải lên {files.length} file</Button>}
              </div>
            )}
          </section>
        </div>
      </ModalShell>

      {reasonDialog && (
        <ReasonModal
          title={reasonDialog === 'cancel' ? `Hủy phiếu ${tx.code}` : `Từ chối phiếu ${tx.code}`}
          message={reasonDialog === 'cancel'
            ? (tx.status === TX_STATUS.COMPLETED ? `Số tiền ${formatMoney(tx.amount)} sẽ được ${income ? 'trừ khỏi' : 'hoàn lại'} quỹ ${tx.fundName}. Phiếu vẫn được lưu để đối chiếu.` : 'Phiếu chờ duyệt sẽ bị hủy.')
            : 'Phiếu sẽ quay về trạng thái nháp để người lập sửa và gửi lại.'}
          confirmText={reasonDialog === 'cancel' ? 'Hủy phiếu' : 'Từ chối'}
          onClose={() => setReasonDialog(null)}
          onSubmit={async reason => {
            if (reasonDialog === 'cancel') await financeService.cancelTransaction(tx.id, reason);
            else await financeService.rejectTransaction(tx.id, reason);
            toast.success(reasonDialog === 'cancel' ? 'Đã hủy phiếu.' : 'Đã từ chối phiếu.');
            setReasonDialog(null);
            await load();
            onChanged?.();
          }}
        />
      )}
      <DocumentExporter job={exporter.job} onDone={exporter.done} />
    </>
  );
}
