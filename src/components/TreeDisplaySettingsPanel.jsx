import { Children, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { FamilyNode } from './FamilyNode';
import TreePoster from './TreePoster';
import { buildTreeAdj } from '../utils/treeGraph';
import { Button, Checkbox as UiCheckbox, Icon, ModalShell, Select, Tabs, useFeedback } from './ui';
import {
  BACKGROUND_IMAGES, DEFAULT_TREE_DISPLAY_SETTINGS, NODE_FONTS, TITLE_DRAGONS, TITLE_FRAMES, TREE_FONTS,
  fontWeightOf, normalizeTreeDisplaySettings, splitCoupletWords,
} from '../utils/treeDisplaySettings';

/* ─── Dữ liệu mẫu cho khung xem trước ─────────────────────────────── */
const SAMPLE_MEMBERS = [
  { id: 's1', full_name: 'Nguyễn Văn Tổ', gender: 'male', generation: 1, isAlive: false, birth_year: 1880, death_year: 1950 },
  { id: 's2', full_name: 'Lê Thị Sen', gender: 'female', generation: 1, isAlive: false, birth_year: 1885, death_year: 1960 },
  { id: 's3', full_name: 'Nguyễn Văn An', gender: 'male', generation: 2, isAlive: false, birth_year: 1910, death_year: 1985 },
  { id: 's4', full_name: 'Trần Thị Dung', gender: 'female', generation: 2, isAlive: true, birth_year: 1915, is_in_law: true },
  { id: 's5', full_name: 'Nguyễn Thị Bình', gender: 'female', generation: 2, isAlive: true, birth_year: 1918 },
];
const SAMPLE_RELATIONS = [
  { id: 'r1', type: 'marriage', person_a: 's1', person_b: 's2' },
  { id: 'r2', type: 'biological_child', person_a: 's1', person_b: 's3' },
  { id: 'r3', type: 'biological_child', person_a: 's1', person_b: 's5' },
  { id: 'r4', type: 'marriage', person_a: 's3', person_b: 's4' },
];
const SAMPLE_ADJ = buildTreeAdj(SAMPLE_MEMBERS, SAMPLE_RELATIONS);
const SAMPLE_PERSONS = new Map(SAMPLE_MEMBERS.map(member => [member.id, member]));
const NO_FILTERS = { minimalView: false, hideInLaw: false, hideMale: false, hideFemale: false, hideAdopted: false };
const COUPLET_PLACEHOLDER = 'Tổ Tông Công Đức Thiên Niên Thịnh';

const TABS = [
  { key: 'title', label: 'Tiêu đề' },
  { key: 'couplets', label: 'Câu đối' },
  { key: 'background', label: 'Nền' },
  { key: 'nodes', label: 'Thẻ thành viên' },
];

/* ─── Ô nhập nhỏ ──────────────────────────────────────────────────── */
function Field({ label, hint, children, wide }) {
  return (
    // div, không phải label: label chuyển cú bấm vào khoảng trống sang nút đầu tiên bên trong (làm nhảy về lựa chọn đầu)
    <div className={`tds-field${wide ? ' tds-wide' : ''}`}>
      <span className="tds-label">{label}</span>
      {children}
      {hint && <span className="tds-hint">{hint}</span>}
    </div>
  );
}
const TextInput = ({ value, onChange, ...props }) => (
  <span className="ui-control ui-control--sm"><input {...props} className="ui-control__input" value={value ?? ''} onChange={e => onChange(e.target.value)} /></span>
);
const NumberInput = ({ value, onChange, ...props }) => (
  <span className="ui-control ui-control--sm"><input {...props} type="number" className="ui-control__input" value={value ?? ''} onChange={e => onChange(Number(e.target.value))} /></span>
);
const ColorInput = ({ value, onChange }) => (
  <span className="tds-color">
    <input type="color" value={value} onChange={e => onChange(e.target.value)} />
    <code>{value}</code>
  </span>
);
// Nhận các <option> con như thẻ select gốc, hiển thị bằng Select của UI kit.
const SelectInput = ({ value, onChange, children }) => {
  const options = Children.toArray(children)
    .filter(child => child?.type === 'option')
    .map(child => ({ value: child.props.value, label: child.props.children }));
  return <Select size="sm" mobileSheet={false} options={options} value={value} onChange={next => onChange(String(next))} />;
};
const Checkbox = ({ label, checked, onChange }) => <UiCheckbox size="sm" label={label} checked={Boolean(checked)} onChange={onChange} />;
function Slider({ label, value, onChange, min, max, step = 1, unit = '%', format, hint }) {
  return (
    <Field label={<>{label} <b>{format ? format(value) : `${value}${unit}`}</b></>} hint={hint} wide>
      <input type="range" className="tds-range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
    </Field>
  );
}

// Chọn font bằng thẻ có chữ mẫu viết bằng chính font đó
function FontPicker({ value, onChange, sample }) {
  return (
    <div className="tds-font-grid" role="radiogroup">
      {TREE_FONTS.map(font => (
        <button key={font.value} type="button" role="radio" aria-checked={value === font.value}
          className={`tds-font-card${value === font.value ? ' is-active' : ''}`} onClick={() => onChange(font.value)}>
          <span className="tds-font-sample" style={{ fontFamily: font.value, fontWeight: fontWeightOf(font.value) }}>{sample}</span>
          <span className="tds-font-name">{font.label}</span>
        </button>
      ))}
    </div>
  );
}

// Chọn ảnh (khung tiêu đề / ảnh nền) bằng thẻ hình thu nhỏ
function ImagePicker({ options, value, onChange, tall }) {
  return (
    <div className="tds-image-grid" role="radiogroup">
      {Object.entries(options).map(([key, option]) => (
        <button key={key} type="button" role="radio" aria-checked={value === key}
          className={`tds-image-card${value === key ? ' is-active' : ''}`} onClick={() => onChange(key)}>
          <span className={`tds-image-thumb${tall ? ' is-tall' : ''}`}>
            {option.thumb ? <img src={option.thumb} alt="" loading="lazy" decoding="async" /> : <span className="tds-image-none">Không</span>}
          </span>
          <span className="tds-font-name">{option.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ─── Xem trước trực quan: thu tờ phả đồ mẫu vừa khung ────────────── */
// Phần của tờ phả đồ cần phóng to theo tab đang chỉnh (không có = vừa cả tờ)
const FOCUS_SELECTOR = { title: '.tree-poster-title', couplets: '.tree-poster-couplet', nodes: '[data-member-id]' };
const MAX_FOCUS_ZOOM = 2.4;

// Toạ độ khung bao của các phần tử trong tờ phả đồ (offset không bị ảnh hưởng bởi phép thu phóng)
function boundsInPoster(poster, selector) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  poster.querySelectorAll(selector).forEach(target => {
    let x = 0, y = 0, element = target;
    while (element && element !== poster) { x += element.offsetLeft; y += element.offsetTop; element = element.offsetParent; }
    if (element !== poster) return;
    left = Math.min(left, x); top = Math.min(top, y);
    right = Math.max(right, x + target.offsetWidth); bottom = Math.max(bottom, y + target.offsetHeight);
  });
  return Number.isFinite(left) ? { left, top, right, bottom } : null;
}

function LivePreview({ previewSettings, settings, focus }) {
  const boxRef = useRef(null);
  const posterRef = useRef(null);
  const [layout, setLayout] = useState({ scale: 0.5, x: 0, y: 0 });

  const update = useCallback(() => {
    const box = boxRef.current;
    const poster = posterRef.current;
    if (!box || !poster) return;
    const [boxWidth, boxHeight] = [box.clientWidth, box.clientHeight];
    const [posterWidth, posterHeight] = [poster.offsetWidth || 1, poster.offsetHeight || 1];
    const fitAll = Math.min(boxWidth / posterWidth, boxHeight / posterHeight, 1) * 0.94;
    const area = FOCUS_SELECTOR[focus] ? boundsInPoster(poster, FOCUS_SELECTOR[focus]) : null;
    let next = { scale: fitAll, x: (boxWidth - posterWidth * fitAll) / 2, y: (boxHeight - posterHeight * fitAll) / 2 };
    if (area) {
      const margin = 28;
      const scale = Math.max(fitAll, Math.min((boxWidth - margin * 2) / (area.right - area.left), (boxHeight - margin * 2) / (area.bottom - area.top), MAX_FOCUS_ZOOM));
      next = { scale, x: boxWidth / 2 - ((area.left + area.right) / 2) * scale, y: boxHeight / 2 - ((area.top + area.bottom) / 2) * scale };
    }
    setLayout(current => (Math.abs(current.scale - next.scale) < 0.002 && Math.abs(current.x - next.x) < 1 && Math.abs(current.y - next.y) < 1 ? current : next));
  }, [focus]);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const poster = posterRef.current;
    if (!box || !poster) return undefined;
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    observer.observe(poster);
    return () => observer.disconnect();
  }, [update]);

  // Đổi tab hoặc chỉnh giá trị -> tính lại vùng cần phóng
  useLayoutEffect(() => { update(); }, [focus, settings, update]);

  const ctx = {
    staticMode: true, highlightNodes: [], settings: previewSettings, personsMap: SAMPLE_PERSONS, adj: SAMPLE_ADJ,
    filters: NO_FILTERS, searchTerm: '', selectedId: null, onSelect: () => { },
  };

  return (
    <div className="tds-preview" ref={boxRef} style={{ position: 'relative' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, transform: `translate(${layout.x}px, ${layout.y}px) scale(${layout.scale})`, transformOrigin: '0 0', transition: 'transform .3s ease', pointerEvents: 'none' }}>
        <TreePoster settings={previewSettings} rootRef={posterRef}>
          <FamilyNode personId="s1" level={0} ctx={ctx} />
        </TreePoster>
      </div>
    </div>
  );
}

/* ─── Popup tùy chỉnh ─────────────────────────────────────────────── */
export default function TreeDisplaySettingsPanel({ settings, onSave, onClose, saving, treeName }) {
  const { confirm } = useFeedback();
  const [draft, setDraft] = useState(() => normalizeTreeDisplaySettings(settings));
  const [tab, setTab] = useState('title');
  const dirty = JSON.stringify(draft) !== JSON.stringify(normalizeTreeDisplaySettings(settings));

  const update = (section, field, value) => setDraft(current => ({ ...current, [section]: { ...current[section], [field]: value } }));
  const close = async () => {
    if (dirty && !(await confirm({ variant: 'warning', title: 'Bỏ thay đổi?', message: 'Các thay đổi giao diện chưa lưu sẽ mất.', confirmText: 'Bỏ thay đổi', cancelText: 'Ở lại' }))) return;
    onClose();
  };
  const resetDefaults = async () => {
    if (!(await confirm({ variant: 'warning', title: 'Khôi phục mặc định?', message: 'Toàn bộ giao diện phả đồ sẽ về mặc định (giữ tên tiêu đề). Bấm Lưu cấu hình để áp dụng.', confirmText: 'Khôi phục' }))) return;
    const defaults = normalizeTreeDisplaySettings(DEFAULT_TREE_DISPLAY_SETTINGS);
    setDraft({ ...defaults, title: { ...defaults.title, text: draft.title.text || treeName || '' } });
  };

  // Ô trống thì xem trước bằng chữ mẫu để thấy hiệu ứng
  const previewSettings = {
    ...draft,
    title: { ...draft.title, text: draft.title.text || treeName || 'Gia phả dòng họ' },
    couplets: tab === 'couplets'
      ? { ...draft.couplets, left: draft.couplets.left || 'Tổ Tông Công Đức Thiên Niên Thịnh', right: draft.couplets.right || 'Tử Hiếu Tôn Hiền Vạn Đại Vinh' }
      : draft.couplets,
  };
  const { title, couplets, canvas, nodes, paper } = draft;
  const leftCount = splitCoupletWords(couplets.left).length;
  const rightCount = splitCoupletWords(couplets.right).length;

  return (
    <ModalShell
      open
      onClose={close}
      size="xl"
      title="Tùy chỉnh giao diện phả đồ"
      subtitle={dirty ? 'Có thay đổi chưa lưu' : undefined}
      icon={<Icon name="settings" />}
      busy={saving}
      className="tds-modal"
      bodyClassName="tds-modal-body"
      footer={<>
        <Button variant="text" color="neutral" icon={<Icon name="refresh" />} onClick={resetDefaults} style={{ marginRight: 'auto' }}>Khôi phục mặc định</Button>
        <Button variant="outline" color="neutral" onClick={close} disabled={saving}>Hủy</Button>
        <Button icon={<Icon name="save" />} onClick={() => onSave(normalizeTreeDisplaySettings(draft))} loading={saving} disabled={!dirty}>Lưu cấu hình</Button>
      </>}
    >
      <style>{PANEL_CSS}</style>
      <div className="tds-tabs-wrap">
        <Tabs value={tab} onChange={setTab} aria-label="Nhóm tùy chỉnh" items={TABS.map(item => ({ value: item.key, label: item.label }))} />
      </div>

        <div className="tds-body">
          <div className="tds-controls" role="tabpanel">
            {tab === 'title' && <>
              <Field label="Nội dung tiêu đề" wide>
                <TextInput value={title.text} onChange={value => update('title', 'text', value)} placeholder={treeName || 'Gia phả dòng họ Nguyễn'} maxLength={120} />
              </Field>
              <Field label="Khung tiêu đề" wide>
                <ImagePicker options={TITLE_FRAMES} value={title.frame}
                  onChange={frame => setDraft(current => ({ ...current, title: { ...current.title, frame, color: TITLE_FRAMES[frame].color } }))} />
              </Field>
              <Field label="Rồng hai bên tiêu đề" wide>
                <ImagePicker options={TITLE_DRAGONS} value={title.dragons} onChange={value => update('title', 'dragons', value)} />
              </Field>
              {title.dragons !== 'none' && <Slider label="Khoảng cách rồng – bảng giữa" min={-30} max={40} step={1} value={title.dragonGap} onChange={value => update('title', 'dragonGap', value)} hint="Số âm: rồng chồng lấn vào bảng giữa" />}
              <Field label="Font chữ" wide><FontPicker value={title.fontFamily} onChange={value => update('title', 'fontFamily', value)} sample="Gia Phả Họ Nguyễn" /></Field>
              <Field label="Màu chữ"><ColorInput value={title.color} onChange={value => update('title', 'color', value)} /></Field>
              <Field label="Kiểu chữ">
                <SelectInput value={title.textTransform} onChange={value => update('title', 'textTransform', value)}>
                  <option value="none">Giữ nguyên</option><option value="uppercase">In hoa</option>
                </SelectInput>
              </Field>
              <Slider label="Kích thước bảng tiêu đề" min={50} max={150} step={5} value={title.size} onChange={value => update('title', 'size', value)}
                hint="100% = cỡ chuẩn, tự tính theo bề rộng cây và giữ trong khoảng hợp lý." />
              <Slider label="Cỡ chữ" min={50} max={150} step={5} value={title.fontScale} onChange={value => update('title', 'fontScale', value)}
                hint="100% = chữ vừa khít khung." />
            </>}

            {tab === 'couplets' && <>
              <Field label="Vế trái" hint={leftCount ? `${leftCount} chữ — mỗi chữ một dòng dọc` : 'Các chữ cách nhau bằng dấu cách, mỗi chữ hiển thị một dòng.'} wide>
                <TextInput value={couplets.left} onChange={value => update('couplets', 'left', value)} placeholder={COUPLET_PLACEHOLDER} maxLength={120} />
              </Field>
              <Field label="Vế phải" hint={rightCount ? `${rightCount} chữ${leftCount && rightCount !== leftCount ? ' — nên bằng số chữ vế trái' : ''}` : undefined} wide>
                <TextInput value={couplets.right} onChange={value => update('couplets', 'right', value)} placeholder="Tử Hiếu Tôn Hiền Vạn Đại Vinh" maxLength={120} />
              </Field>
              <Field label="Vị trí câu đối">
                <SelectInput value={couplets.position} onChange={value => update('couplets', 'position', value)}>
                  <option value="top">Phía trên</option><option value="center">Căn giữa</option><option value="bottom">Phía dưới</option>
                </SelectInput>
              </Field>
              <Field label="Kiểu câu đối">
                <SelectInput value={couplets.style} onChange={value => update('couplets', 'style', value)}>
                  <option value="scroll">Cuộn chiếu (2 thẻ họa tiết)</option><option value="plain">Chữ trơn</option>
                </SelectInput>
              </Field>
              <Field label="Màu chữ"><ColorInput value={couplets.color} onChange={value => update('couplets', 'color', value)} /></Field>
              {couplets.style === 'scroll' && <Field label="Màu phủ nền cuộn"><ColorInput value={couplets.paperColor} onChange={value => update('couplets', 'paperColor', value)} /></Field>}
              <Field label="Font chữ" wide><FontPicker value={couplets.fontFamily} onChange={value => update('couplets', 'fontFamily', value)} sample="Tổ Tông Công Đức" /></Field>
              <Slider label="Kích thước câu đối" min={50} max={150} step={5} value={couplets.size} onChange={value => update('couplets', 'size', value)}
                hint="100% = cỡ chuẩn, tự tính theo chiều cao cây và giữ trong khoảng hợp lý." />
              <Slider label="Cỡ chữ" min={50} max={150} step={5} value={couplets.fontScale} onChange={value => update('couplets', 'fontScale', value)} />
            </>}

            {tab === 'background' && <>
              <Field label="Ảnh nền" wide>
                <ImagePicker options={BACKGROUND_IMAGES} value={canvas.backgroundImage} onChange={value => update('canvas', 'backgroundImage', value)} tall />
              </Field>
              {canvas.backgroundImage !== 'none' && <>
                <Slider label="Độ đậm ảnh nền" min={5} max={100} step={5} value={Math.round(canvas.backgroundImageOpacity * 100)} onChange={value => update('canvas', 'backgroundImageOpacity', value / 100)} />
                <Slider label="Kích thước ảnh nền" min={20} max={100} step={5} value={canvas.backgroundImageSize} onChange={value => update('canvas', 'backgroundImageSize', value)} hint="Tính theo khổ phả đồ." />
              </>}
              <Field label="Màu nền"><ColorInput value={canvas.backgroundColor} onChange={value => update('canvas', 'backgroundColor', value)} /></Field>
              <Field label="Họa tiết nền">
                <SelectInput value={canvas.backgroundPattern} onChange={value => update('canvas', 'backgroundPattern', value)}>
                  <option value="none">Không họa tiết</option><option value="grid">Lưới nhẹ</option><option value="dots">Chấm nhẹ</option>
                </SelectInput>
              </Field>
              <Field label="Kiểu khung viền">
                <SelectInput value={canvas.borderStyle} onChange={value => update('canvas', 'borderStyle', value)}>
                  <option value="ornate">Khung hoa văn</option><option value="double">Kép</option><option value="solid">Liền</option><option value="dashed">Nét đứt</option><option value="dotted">Chấm</option><option value="none">Không viền</option>
                </SelectInput>
              </Field>
              <Field label="Màu khung viền"><ColorInput value={canvas.borderColor} onChange={value => update('canvas', 'borderColor', value)} /></Field>
              <Field label="Kiểu đường nối">
                <SelectInput value={canvas.connectorStyle} onChange={value => update('canvas', 'connectorStyle', value)}>
                  <option value="solid">Liền</option><option value="dashed">Nét đứt</option><option value="dotted">Chấm</option>
                </SelectInput>
              </Field>
              <Field label="Màu đường nối"><ColorInput value={canvas.connectorColor} onChange={value => update('canvas', 'connectorColor', value)} /></Field>

              <div className="tds-section-title">Khổ giấy khi xuất PDF / in</div>
              <Field label="Khổ giấy">
                <SelectInput value={paper.size} onChange={value => update('paper', 'size', value)}>
                  {['A0', 'A1', 'A2', 'A3', 'A4'].map(size => <option key={size} value={size}>{size}</option>)}
                  <option value="custom">Tùy chỉnh</option>
                </SelectInput>
              </Field>
              <Field label="Hướng giấy">
                <SelectInput value={paper.orientation} onChange={value => update('paper', 'orientation', value)}>
                  <option value="landscape">Ngang</option><option value="portrait">Dọc</option>
                </SelectInput>
              </Field>
              {paper.size === 'custom' && <>
                <Field label="Chiều rộng (mm)"><NumberInput min="100" max="2000" value={paper.customWidth} onChange={value => update('paper', 'customWidth', value)} /></Field>
                <Field label="Chiều cao (mm)"><NumberInput min="100" max="2000" value={paper.customHeight} onChange={value => update('paper', 'customHeight', value)} /></Field>
              </>}
            </>}

            {tab === 'nodes' && <>
              <Field label="Font chữ">
                <SelectInput value={nodes.fontFamily} onChange={value => update('nodes', 'fontFamily', value)}>
                  {NODE_FONTS.map(font => <option key={font.value} value={font.value}>{font.label}</option>)}
                </SelectInput>
              </Field>
              <Field label="Cỡ chữ (px)"><NumberInput min="8" max="28" value={nodes.fontSize} onChange={value => update('nodes', 'fontSize', value)} /></Field>
              <Field label="Nền thẻ Nam"><ColorInput value={nodes.maleBackground} onChange={value => update('nodes', 'maleBackground', value)} /></Field>
              <Field label="Viền thẻ Nam"><ColorInput value={nodes.maleBorder} onChange={value => update('nodes', 'maleBorder', value)} /></Field>
              <Field label="Nền thẻ Nữ"><ColorInput value={nodes.femaleBackground} onChange={value => update('nodes', 'femaleBackground', value)} /></Field>
              <Field label="Viền thẻ Nữ"><ColorInput value={nodes.femaleBorder} onChange={value => update('nodes', 'femaleBorder', value)} /></Field>
              <div className="tds-section-title">Bố cục tên theo đời</div>
              <Field label="Đời đầu (đời 1)">
                <SelectInput value={nodes.firstGenerationNameLayout} onChange={value => update('nodes', 'firstGenerationNameLayout', value)}>
                  <option value="horizontal">Tên ngang</option><option value="vertical">Tên dọc</option>
                </SelectInput>
              </Field>
              <Field label="Các đời sau">
                <SelectInput value={nodes.nameLayout} onChange={value => update('nodes', 'nameLayout', value)}>
                  <option value="vertical">Tên dọc</option><option value="horizontal">Tên ngang</option>
                </SelectInput>
              </Field>
              <span className="tds-hint tds-wide">Tên dọc: mỗi chữ một dòng, thẻ hẹp lại giúp cây nhiều người thu gọn chiều ngang. Ảnh luôn đặt trên/dưới tên.</span>

              <div className="tds-section-title">Nội dung thẻ</div>
              <Checkbox label="Hiển thị ảnh đại diện" checked={nodes.showAvatar} onChange={value => update('nodes', 'showAvatar', value)} />
              <Checkbox label="Hiển thị đời thứ" checked={nodes.showGeneration} onChange={value => update('nodes', 'showGeneration', value)} />
              <Checkbox label="Hiển thị năm sinh – mất" checked={nodes.showYears} onChange={value => update('nodes', 'showYears', value)} />
              <Checkbox label="Đời đầu có ảnh" checked={nodes.firstGenerationShowAvatar} onChange={value => update('nodes', 'firstGenerationShowAvatar', value)} />
              <Field label="Vị trí ảnh">
                <SelectInput value={nodes.avatarPosition} onChange={value => update('nodes', 'avatarPosition', value)}>
                  <option value="top">Trên</option><option value="bottom">Dưới</option><option value="left">Trái</option><option value="right">Phải</option>
                </SelectInput>
              </Field>
              <Field label="Vị trí ảnh đời đầu">
                <SelectInput value={nodes.firstGenerationAvatarPosition} onChange={value => update('nodes', 'firstGenerationAvatarPosition', value)}>
                  <option value="top">Trên</option><option value="bottom">Dưới</option><option value="left">Trái</option><option value="right">Phải</option>
                </SelectInput>
              </Field>
            </>}
          </div>

          <aside className="tds-preview-wrap" aria-label="Xem trước">
            <div className="tds-preview-label">Xem trước{tab === 'couplets' && (!couplets.left || !couplets.right) ? ' (ô trống hiển thị chữ mẫu)' : ''}</div>
            <LivePreview settings={draft} previewSettings={previewSettings} focus={tab} />
          </aside>
        </div>

    </ModalShell>
  );
}

const PANEL_CSS = `
  .ui-modal.tds-modal .ui-modal__header { padding: 8px 16px; }
  .ui-modal.tds-modal .ui-modal__footer, .ui-modal.tds-modal .ui-sheet__footer { padding: 8px 16px; }
  .tds-tabs-wrap { padding: 0 16px; }
  .ui-modal.tds-modal { width: calc(100vw - 32px); max-width: none; height: calc(100dvh - 32px); }
  .tds-modal .tds-modal-body { display: flex; flex-direction: column; padding: 0; overflow: hidden; }
  .tds-tabs-wrap { padding: 0 20px; flex-shrink: 0; }
  .tds-field .ui-control { width: 100%; }
  .tds-backdrop { position: fixed; inset: 0; z-index: 1100; background: rgba(var(--shadow-rgb), .45); display: flex; align-items: center; justify-content: center; padding: 10px; }
  .tds-dialog { width: 100%; height: 100%; background: var(--color-surface); border-radius: 18px; box-shadow: 0 24px 64px rgba(var(--shadow-rgb), .25); display: flex; flex-direction: column; overflow: hidden; }
  .tds-header { padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--color-border); }
  .tds-header strong { color: var(--color-primary-dark); font-size: 17px; }
  .tds-close { border: 0; background: none; font-size: 24px; line-height: 1; cursor: pointer; color: var(--color-text-secondary); }
  .tds-tabs { display: flex; gap: 4px; padding: 8px 16px 0; border-bottom: 1px solid var(--color-border); overflow-x: auto; }
  .tds-tab { border: 0; background: none; padding: 10px 16px; font: 700 14px system-ui, sans-serif; color: var(--color-text-secondary); cursor: pointer; border-bottom: 3px solid transparent; white-space: nowrap; }
  .tds-tab:hover { color: var(--color-primary); }
  .tds-tab.is-active { color: var(--color-primary); border-bottom-color: var(--color-primary); }
  .tds-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(520px, 38%) 1fr; }
  .tds-controls { overflow-y: auto; padding: 16px 20px 24px; display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px 12px; align-content: start; border-right: 1px solid var(--color-border); }
  .tds-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .tds-wide, .tds-section-title { grid-column: 1 / -1; }
  .tds-label { font: 600 12px system-ui, sans-serif; color: var(--color-text-secondary); }
  .tds-label b { color: var(--color-primary); margin-left: 4px; }
  .tds-hint { font-size: 11px; color: var(--color-text-muted); }
  .tds-section-title { margin-top: 6px; padding-top: 12px; border-top: 1px solid #F0EAE3; font: 700 13px system-ui, sans-serif; color: var(--color-primary-dark); }
  .tds-input { box-sizing: border-box; width: 100%; min-height: 36px; border: 1px solid var(--color-border); border-radius: 8px; padding: 6px 9px; color: var(--color-text-primary); background: var(--color-surface); font: 14px system-ui, sans-serif; }
  .tds-input:focus { outline: none; border-color: var(--color-primary); box-shadow: 0 0 0 3px rgba(184,77,32,.12); }
  .tds-color { display: flex; align-items: center; gap: 8px; border: 1px solid var(--color-border); border-radius: 8px; padding: 3px 8px 3px 3px; }
  .tds-color input { width: 34px; height: 28px; border: 0; padding: 0; background: none; cursor: pointer; }
  .tds-color code { font-size: 12px; color: var(--color-text-secondary); }
  .tds-range { width: 100%; accent-color: var(--color-primary); }
  .tds-check { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--color-text-primary); cursor: pointer; }
  .tds-font-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .tds-font-card, .tds-image-card { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 6px; border: 1.5px solid var(--color-border); border-radius: 10px; background: #FFFCF7; cursor: pointer; text-align: center; min-width: 0; }
  .tds-font-card:hover, .tds-image-card:hover { border-color: #D9A98F; }
  .tds-font-card.is-active, .tds-image-card.is-active { border-color: var(--color-primary); background: var(--color-primary-bg); box-shadow: 0 0 0 2px rgba(184,77,32,.15); }
  .tds-font-sample { font-size: 19px; color: #8B1E1E; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  .tds-font-name { font: 600 10.5px system-ui, sans-serif; color: var(--color-text-secondary); }
  .tds-image-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .tds-image-thumb { width: 100%; height: 44px; display: flex; align-items: center; justify-content: center; }
  .tds-image-thumb.is-tall { height: 64px; }
  .tds-image-thumb img { max-width: 100%; max-height: 100%; object-fit: contain; }
  .tds-image-none { font-size: 12px; color: var(--color-text-muted); border: 1px dashed #D8CFC5; border-radius: 6px; padding: 8px 10px; }
  .tds-preview-wrap { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: #F3EEE6; }
  .tds-preview-label { padding: 10px 16px 0; font: 700 11px system-ui, sans-serif; letter-spacing: .04em; text-transform: uppercase; color: var(--color-text-muted); }
  .tds-preview { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; padding: 8px; }
  .tds-footer { display: flex; align-items: center; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--color-border); }
  @media (max-width: 860px) {
    .tds-backdrop { padding: 0; }
    .tds-dialog { height: 100%; border-radius: 0; }
    .tds-body { grid-template-columns: 1fr; grid-template-rows: 240px 1fr; }
    .tds-preview-wrap { order: -1; border-bottom: 1px solid var(--color-border); }
    .tds-controls { border-right: 0; }
    .tds-reset { display: none; }
  }
`;
