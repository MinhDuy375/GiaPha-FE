import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import RecursiveTree from './RecursiveTree';
import { PAPER_MARGIN_MM, paperSizeMm } from '../utils/treeExport';
import { Badge, Button, Icon, Select, Tabs } from './ui';

// Xem trước bản in: vẽ tờ giấy đúng tỉ lệ khổ đã chọn, phả đồ thu vừa trang (lề 8mm) — giống hệt file PDF / bản in.
export default function TreePrintPreview({ members, relationships, filters, settings, paper, onPaperChange, onDownloadPdf, onPrint, onClose, busy }) {
  const areaRef = useRef(null);
  const posterRef = useRef(null);
  const [layout, setLayout] = useState(null);
  const [pageW, pageH] = paperSizeMm(paper);

  useLayoutEffect(() => {
    const area = areaRef.current;
    const poster = posterRef.current;
    if (!area || !poster) return undefined;
    const update = () => {
      const availableW = area.clientWidth - 32;
      const availableH = area.clientHeight - 32;
      const pxPerMm = Math.min(availableW / pageW, availableH / pageH);
      const sheetW = pageW * pxPerMm;
      const sheetH = pageH * pxPerMm;
      const margin = PAPER_MARGIN_MM * pxPerMm;
      const posterW = poster.offsetWidth || 1;
      const posterH = poster.offsetHeight || 1;
      const scale = Math.min((sheetW - margin * 2) / posterW, (sheetH - margin * 2) / posterH);
      // Tỉ lệ in thật: 1px trên màn hình ≈ 0.2646mm; dùng để báo chữ trên giấy to / nhỏ ra sao
      const printPercent = Math.round((scale / pxPerMm) / 0.2646 * 100);
      setLayout({ sheetW, sheetH, scale, posterW, posterH, printPercent });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(area);
    observer.observe(poster);
    return () => observer.disconnect();
  }, [pageW, pageH]);

  const setPaper = (field, value) => onPaperChange({ ...paper, [field]: value });

  // Esc để đóng màn xem trước (trừ khi đang tạo file).
  useEffect(() => {
    const onKeyDown = event => { if (event.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Xem trước phả đồ để in" className="ft-print-preview">
      <div className="ft-print-toolbar">
        <strong>Xem trước bản in</strong>
        <div style={{ width: 170 }}>
          <Select
            size="sm"
            mobileSheet={false}
            disabled={busy}
            value={paper.size}
            onChange={value => setPaper('size', value)}
            options={[
              ...['A0', 'A1', 'A2', 'A3', 'A4'].map(size => ({ value: size, label: `Khổ ${size}`, description: `${paperSizeMm({ ...paper, size }).join(' × ')} mm` })),
              ...(paper.size === 'custom' ? [{ value: 'custom', label: `Tùy chỉnh (${pageW}×${pageH} mm)` }] : []),
            ]}
          />
        </div>
        <Tabs variant="pill" size="sm" value={paper.orientation} onChange={value => !busy && setPaper('orientation', value)} aria-label="Hướng giấy" items={[{ value: 'landscape', label: 'Ngang' }, { value: 'portrait', label: 'Dọc' }]} />
        {layout && (
          <span title="So với kích thước hiển thị trên màn hình ở mức 100%">
            <Badge color={layout.printPercent < 35 ? 'warning' : 'neutral'} shape="rounded" icon={<Icon name={layout.printPercent < 35 ? 'warning' : 'info'} />}>
              Cỡ in ≈ {layout.printPercent}%{layout.printPercent < 35 ? ' — chữ sẽ rất nhỏ, nên chọn khổ giấy lớn hơn' : ''}
            </Badge>
          </span>
        )}
        <span style={{ flex: 1 }} />
        <Button size="sm" icon={<Icon name="download" />} onClick={onDownloadPdf} disabled={busy}>Tải PDF</Button>
        <Button size="sm" variant="outline" color="neutral" icon={<Icon name="printer" />} onClick={onPrint} disabled={busy}>In</Button>
        <Button size="sm" variant="text" color="neutral" icon={<Icon name="close" />} onClick={onClose} disabled={busy} title="Đóng (Esc)">Đóng</Button>
      </div>

      <div className="ft-print-area" ref={areaRef}>
        <div className="ft-print-sheet" style={{ width: layout?.sheetW || 0, height: layout?.sheetH || 0, visibility: layout ? 'visible' : 'hidden' }}>
          <div style={{
            position: 'absolute', left: '50%', top: '50%',
            width: layout?.posterW, height: layout?.posterH,
            transform: `translate(-50%, -50%) scale(${layout?.scale || 0.1})`,
            pointerEvents: 'none',
          }}>
            <RecursiveTree
              members={members}
              relationships={relationships}
              filters={filters}
              searchTerm=""
              selectedMember={null}
              onMemberSelect={noop}
              settings={settings}
              exportRef={posterRef}
              staticMode
            />
          </div>
        </div>
      </div>
    </div>
  );
}

const noop = () => { };
