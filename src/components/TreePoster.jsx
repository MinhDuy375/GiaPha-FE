import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import '../styles/treeFonts';
import { useRasterImage } from '../utils/rasterImage';
import { BACKGROUND_IMAGES, TITLE_DRAGONS, TITLE_FRAMES, fontWeightOf, splitCoupletWords } from '../utils/treeDisplaySettings';

// "Tờ phả đồ": nền + ảnh nền + khung viền + tiêu đề trong khung + câu đối dọc 2 bên, bọc quanh cây.
// Kích thước tiêu đề / câu đối CỐ ĐỊNH theo kích thước cây (đo bằng ResizeObserver), có trần / sàn để
// cây nhỏ không bị chữ lấn át và cây lớn không làm tiêu đề phình quá khổ. Thu phóng chỉ phóng cả tờ.

// Thẻ thành viên rộng ~110px; các mốc dưới đây tính theo cùng đơn vị đó
const TITLE_WIDTH = { ratio: 0.45, min: 360, max: 720 }; // bề rộng khung tiêu đề so với bề rộng cây
const COUPLET_HEIGHT = { ratio: 0.6, min: 260, max: 600 }; // chiều cao câu đối so với chiều cao cây
const COUPLET_MAX_FONT = 40; // cỡ chữ câu đối tối đa (px) ở mức 100%
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const measureCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
function measureText(text, family, weight, sizePx = 100) {
  const ctx = measureCanvas?.getContext('2d');
  if (!ctx || !text) return 0;
  ctx.font = `${weight} ${sizePx}px ${family}`;
  return ctx.measureText(text).width;
}

const patternStyle = (pattern) => {
  if (pattern === 'grid') return {
    backgroundImage: 'linear-gradient(rgba(184,155,114,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(184,155,114,0.10) 1px, transparent 1px)',
    backgroundSize: '24px 24px',
  };
  if (pattern === 'dots') return { backgroundImage: 'radial-gradient(rgba(184,155,114,0.18) 1px, transparent 1px)', backgroundSize: '18px 18px' };
  return {};
};

// Tải font trước khi đo chữ; đo lại khi font sẵn sàng
function useFontsLoaded(fonts, sample) {
  const [tick, setTick] = useState(0);
  const key = fonts.join('|');
  useEffect(() => {
    if (!document.fonts?.load) return undefined;
    let active = true;
    Promise.all(fonts.map(font => document.fonts.load(font, sample || 'Gia phả').catch(() => null)))
      .then(() => { if (active) setTick(t => t + 1); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, sample]);
  return tick;
}

function useElementSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const update = () => setSize(current => (
      current.width === element.offsetWidth && current.height === element.offsetHeight
        ? current
        : { width: element.offsetWidth, height: element.offsetHeight }
    ));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

function PosterTitle({ settings, treeWidth }) {
  const { title } = settings;
  const raw = (title.text || '').normalize('NFC');
  const text = title.textTransform === 'uppercase' ? raw.toLocaleUpperCase('vi') : raw;
  const frame = TITLE_FRAMES[title.frame] || TITLE_FRAMES.none;
  const frameSrc = frame.raster || null;
  const dragon = TITLE_DRAGONS[title.dragons] || TITLE_DRAGONS.none;
  const dragonSrc = dragon.raster || null;
  if (!text) return null;
  const weight = fontWeightOf(title.fontFamily);

  const width = clamp(treeWidth * TITLE_WIDTH.ratio, TITLE_WIDTH.min, TITLE_WIDTH.max) * (title.size / 100);
  const height = frame.src ? width / frame.aspect : width * 0.14;
  const box = frame.textBox || { left: 0.02, right: 0.98, top: 0, bottom: 1 };
  const boxWidth = width * (box.right - box.left);
  const boxHeight = height * (box.bottom - box.top);
  const widthPerPx = measureText(text, title.fontFamily, weight) / 100 || text.length * 0.6;
  const fontSize = Math.min(boxHeight * 0.78, (boxWidth * 0.92) / widthPerPx) * (title.fontScale / 100);

  // Rồng nhân đôi ra hai bên, đầu quay vào tiêu đề: bên trái cần đầu hướng phải, bên phải cần đầu hướng trái
  const dragonWidth = width * 0.5;
  const dragonHeight = dragon.src ? dragonWidth / dragon.aspect : 0;
  const dragonSide = (side) => (
    <div aria-hidden="true" style={{
      width: dragonWidth, height: dragonHeight, flexShrink: 0,
      [side === 'left' ? 'marginRight' : 'marginLeft']: width * (title.dragonGap / 100),
      backgroundImage: dragonSrc ? `url("${dragonSrc}")` : undefined, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center',
      transform: (side === 'left') === (dragon.faces === 'left') ? 'scaleX(-1)' : undefined,
    }} />
  );

  return (
    <div className="tree-poster-title" style={{ display: 'flex', alignItems: 'center', alignSelf: 'center', flexShrink: 0 }}>
      {dragon.src && dragonSide('left')}
      <div style={{ position: 'relative', width, height, flexShrink: 0 }}>
      {frameSrc && (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, backgroundImage: `url("${frameSrc}")`, backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat' }} />
      )}
      <h1 style={{
        position: 'absolute',
        left: `${box.left * 100}%`, width: `${(box.right - box.left) * 100}%`,
        top: `${box.top * 100}%`, height: `${(box.bottom - box.top) * 100}%`,
        margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: title.fontFamily, fontWeight: weight, fontSize, lineHeight: 1.1,
        color: title.color, whiteSpace: 'nowrap', textAlign: 'center',
        textShadow: frame.src ? '0 1px 2px rgba(0,0,0,0.18)' : 'none',
      }}>
        {text}
      </h1>
      </div>
      {dragon.src && dragonSide('right')}
    </div>
  );
}

const hexToRgba = (hex, alpha) => {
  const [red, green, blue] = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
};

// Trục cuộn: ảnh couplet/scroll-rod.png (2172×724) chỉ có phần trục ở dải giữa, hai bên là núm vàng nhô ra.
// Cắt đúng dải trục; phần thân đỏ giữa hai đầu bịt vàng (~82% bề rộng) trùng bề rộng tờ chiếu.
const ROD_BODY_RATIO = 0.82; // bề rộng tờ chiếu / bề rộng cả trục (tính cả núm)
const ROD_BAND = { top: 230 / 724, height: 205 / 724 }; // dải chứa trục trong ảnh
function ScrollRod({ width }) {
  const imageHeight = width / 3; // ảnh tỉ lệ 3:1
  return (
    <div aria-hidden="true" style={{
      width, height: imageHeight * ROD_BAND.height, flexShrink: 0,
      backgroundImage: "url('/couplet/scroll-rod.png')", backgroundSize: '100% auto', backgroundRepeat: 'no-repeat',
      backgroundPosition: `0 ${-imageHeight * ROD_BAND.top}px`,
    }} />
  );
}

// Vị trí dọc của câu đối so với tờ phả đồ
const ALIGN_SELF = { top: 'flex-start', center: 'center', bottom: 'flex-end' };

function CoupletColumn({ words, slot, fontSize, settings }) {
  const { couplets } = settings;
  const weight = fontWeightOf(couplets.fontFamily);
  const scroll = couplets.style === 'scroll';
  const widest = Math.max(...words.map(word => measureText(word, couplets.fontFamily, weight, fontSize)), fontSize);
  if (scroll) {
    // Cuộn chiếu: tờ giấy nền họa tiết (giống thanh bên) kẹp giữa hai trục cuộn
    const paperWidth = widest + fontSize * 1.1;
    const rodWidth = paperWidth / ROD_BODY_RATIO; // núm trục nhô ra hai bên tờ chiếu
    const sideBorder = `${Math.max(1, fontSize * 0.05)}px solid #d4aa4a`; // viền vàng hai bên như thanh bên
    const overlay = hexToRgba(couplets.paperColor, 0.35);
    return (
      <div className="tree-poster-couplet" style={{
        position: 'relative', zIndex: 1, alignSelf: ALIGN_SELF[couplets.position] || 'center', flexShrink: 0,
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        filter: 'drop-shadow(0 6px 10px rgba(91,44,26,0.22))',
      }}>
        <ScrollRod width={rodWidth} />
        <div style={{
          boxSizing: 'border-box', width: paperWidth, padding: `${fontSize * 0.3}px 0`,
          backgroundColor: couplets.paperColor,
          backgroundImage: `linear-gradient(${overlay}, ${overlay}), url('/sidebarBack.jpg')`,
          backgroundSize: 'auto, 186px auto', backgroundRepeat: 'no-repeat, repeat',
          borderLeft: sideBorder, borderRight: sideBorder,
          fontFamily: couplets.fontFamily, fontWeight: weight, color: couplets.color,
          display: 'flex', flexDirection: 'column', alignItems: 'center',
        }}>
          {words.map((word, index) => (
            <div key={`${word}-${index}`} style={{ height: slot, fontSize, lineHeight: `${slot}px`, whiteSpace: 'nowrap' }}>{word}</div>
          ))}
        </div>
        <ScrollRod width={rodWidth} />
      </div>
    );
  }
  return (
    <div className="tree-poster-couplet" style={{
      position: 'relative', zIndex: 1, alignSelf: ALIGN_SELF[couplets.position] || 'center', flexShrink: 0, boxSizing: 'content-box',
      width: widest + fontSize * (scroll ? 0.9 : 0.3),
      padding: scroll ? `${fontSize * 0.55}px 0` : 0,
      background: scroll ? couplets.paperColor : 'transparent',
      border: scroll ? `${Math.max(2, fontSize * 0.06)}px solid #D4A64A` : 'none',
      outline: scroll ? `${Math.max(1, fontSize * 0.03)}px solid ${couplets.paperColor}` : 'none',
      borderRadius: scroll ? fontSize * 0.18 : 0,
      boxShadow: scroll ? '0 6px 18px rgba(91,44,26,0.22)' : 'none',
      fontFamily: couplets.fontFamily, fontWeight: weight, color: couplets.color,
      display: 'flex', flexDirection: 'column', alignItems: 'center',
    }}>
      {words.map((word, index) => (
        <div key={`${word}-${index}`} style={{ height: slot, fontSize, lineHeight: `${slot}px`, whiteSpace: 'nowrap' }}>{word}</div>
      ))}
    </div>
  );
}

// ─── Khung viền phả đồ ghép từ 3 ảnh ───
// Vòng ngoài: nét liền nối corner.png (4 góc) và center.png (giữa 4 cạnh).
// Vòng trong: line.png (diềm hồi văn) thành một vòng riêng, 4 cạnh ghép vát 45° ở góc.
// Ảnh line / center cùng khổ 1344×756; dải diềm quanh y=378, dây nối của center ở y=428; thu theo FRAME_SCALE.
const FRAME_SCALE = 0.381;
const BAND_W = 1344 * FRAME_SCALE;
const BAND_H = 756 * FRAME_SCALE;
const CENTER_SCALE = 0.27; // họa tiết giữa thu nhỏ cho cân với góc
const CORNER_SIZE = 150;
const OUTER_CENTER = CORNER_SIZE * 0.3; // đường tâm vòng ngoài cách mép tờ (khớp cánh tay của góc)
const OUTER_BOX = 70; // bề dày hộp cạnh vòng ngoài (chứa họa tiết giữa)
const LINE_THICKNESS = 10;
const LINE_COLOR = '#3c2014'; // cùng màu nâu của ảnh góc
const CENTER_CROP = { x: 300, width: 840, y: 288, height: 180 }; // họa tiết trong center.png, bỏ hai dây kéo dài
const CENTER_LINE_Y = (428 - CENTER_CROP.y) * CENTER_SCALE; // dây nối nằm ở đây trong họa tiết
const RING_STRIP = 40; // bề dày vòng diềm
const RING_CENTER = 88; // đường tâm vòng diềm cách mép tờ (nằm trong vòng ngoài)

// Vị trí một cạnh (hộp ngang rộng length x boxH) theo cạnh top / bottom / left / right.
// inset: khoảng từ mép tờ tới mép NGOÀI của hộp; trim: phần cắt bớt hai đầu mỗi cạnh.
function edgeStyle(side, width, height, boxH, inset, trim) {
  const base = { position: 'absolute', height: boxH, pointerEvents: 'none', transformOrigin: '0 0' };
  if (side === 'top') return { ...base, left: trim, top: inset, width: width - 2 * trim };
  if (side === 'bottom') return { ...base, left: trim, top: height - inset - boxH, width: width - 2 * trim, transform: 'scaleY(-1)', transformOrigin: '50% 50%' };
  if (side === 'left') return { ...base, left: 0, top: 0, width: height - 2 * trim, transform: `translate(${inset}px, ${height - trim}px) rotate(-90deg)` };
  return { ...base, left: 0, top: 0, width: height - 2 * trim, transform: `translate(${width - inset}px, ${trim}px) rotate(90deg)` };
}

// Cạnh vòng ngoài: hai đoạn nét liền + họa tiết center ở giữa
function OuterEdge({ side, width, height, centerSrc }) {
  const length = side === 'top' || side === 'bottom' ? width : height;
  const ornWidth = CENTER_CROP.width * CENTER_SCALE;
  const ornHeight = CENTER_CROP.height * CENTER_SCALE;
  const lineStart = CORNER_SIZE * 0.96; // cánh tay của góc kết thúc ở đây
  const segment = Math.max(0, (length - ornWidth) / 2 - lineStart + 8); // chui 8px dưới họa tiết cho liền
  const line = { position: 'absolute', top: OUTER_BOX / 2 - LINE_THICKNESS / 2, height: LINE_THICKNESS, width: segment, background: LINE_COLOR };
  return (
    <div aria-hidden="true" style={edgeStyle(side, width, height, OUTER_BOX, OUTER_CENTER - OUTER_BOX / 2, 0)}>
      <div style={{ ...line, left: lineStart }} />
      <div style={{ ...line, right: lineStart }} />
      <div style={{
        position: 'absolute', left: (length - ornWidth) / 2, top: OUTER_BOX / 2 - CENTER_LINE_Y, width: ornWidth, height: ornHeight,
        backgroundImage: `url("${centerSrc}")`, backgroundSize: `${1344 * CENTER_SCALE}px ${756 * CENTER_SCALE}px`,
        backgroundPosition: `${-CENTER_CROP.x * CENTER_SCALE}px ${-CENTER_CROP.y * CENTER_SCALE}px`, backgroundRepeat: 'no-repeat',
      }} />
    </div>
  );
}

// Cạnh vòng diềm: dải line.png lặp ngang liền mạch, cắt vát 45° hai đầu để 4 cạnh gặp nhau ở góc
function RingEdge({ side, width, height, bandSrc }) {
  const outer = RING_CENTER - RING_STRIP / 2;
  const clip = `polygon(0 0, 100% 0, calc(100% - ${RING_STRIP}px) 100%, ${RING_STRIP}px 100%)`;
  return (
    <div aria-hidden="true" style={{
      ...edgeStyle(side, width, height, RING_STRIP, outer, outer), clipPath: clip,
      backgroundImage: `url("${bandSrc}")`, backgroundSize: `${BAND_W}px ${BAND_H}px`,
      backgroundPosition: `0 ${RING_STRIP / 2 - 378.5 * FRAME_SCALE}px`, backgroundRepeat: 'repeat-x',
    }} />
  );
}

// Góc: corner.png là góc TRÊN-PHẢI; lật gương cho 3 góc còn lại. clip-path cắt bỏ dấu sao mờ ở góc ảnh.
function FrameCorner({ src, right, bottom }) {
  return (
    <div aria-hidden="true" style={{
      position: 'absolute', width: CORNER_SIZE, height: CORNER_SIZE, pointerEvents: 'none',
      [right ? 'right' : 'left']: CORNER_SIZE * 0.08, [bottom ? 'bottom' : 'top']: 0,
      backgroundImage: `url("${src}")`, backgroundSize: '100% 100%',
      clipPath: 'polygon(0 0, 100% 0, 100% 84%, 84% 84%, 84% 100%, 0 100%)',
      transform: `scale(${right ? 1 : -1}, ${bottom ? -1 : 1})`,
    }} />
  );
}

function OrnateBorder() {
  const overlayRef = useRef(null);
  const { width, height } = useElementSize(overlayRef);
  const cornerSrc = useRasterImage('/border/corner.png', 512);
  const bandSrc = useRasterImage('/border/line.png', 1024);
  const centerSrc = useRasterImage('/border/center.png', 1024);
  const ready = width > 0 && height > 0 && cornerSrc && bandSrc && centerSrc;
  const sides = ['top', 'bottom', 'left', 'right'];
  return (
    <div ref={overlayRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none' }}>
      {ready && <>
        {sides.map(side => <RingEdge key={`ring-${side}`} side={side} width={width} height={height} bandSrc={bandSrc} />)}
        {sides.map(side => <OuterEdge key={`outer-${side}`} side={side} width={width} height={height} centerSrc={centerSrc} />)}
        <FrameCorner src={cornerSrc} right bottom={false} />
        <FrameCorner src={cornerSrc} right={false} bottom={false} />
        <FrameCorner src={cornerSrc} right bottom />
        <FrameCorner src={cornerSrc} right={false} bottom />
      </>}
    </div>
  );
}

function TreePoster({ settings, rootRef, id, children, emptyMessage }) {
  const treeRef = useRef(null);
  const treeSize = useElementSize(treeRef);
  const { couplets, canvas } = settings;

  const leftWords = splitCoupletWords(couplets.left);
  const rightWords = splitCoupletWords(couplets.right);
  const fontTick = useFontsLoaded(
    [`${fontWeightOf(settings.title.fontFamily)} 40px ${settings.title.fontFamily}`, `${fontWeightOf(couplets.fontFamily)} 40px ${couplets.fontFamily}`],
    `${settings.title.text}${couplets.left}${couplets.right}`,
  );

  // Câu đối: chia đều chiều cao cột cho từng chữ, hai vế dùng chung cỡ chữ; cỡ chữ có trần để không quá to
  const wordCount = Math.max(leftWords.length, rightWords.length);
  const sizeFactor = couplets.size / 100;
  const columnHeight = clamp(treeSize.height * COUPLET_HEIGHT.ratio, COUPLET_HEIGHT.min, COUPLET_HEIGHT.max) * sizeFactor;
  const evenSlot = wordCount ? columnHeight / wordCount : 0;
  const coupletFont = Math.min(evenSlot * 0.72, COUPLET_MAX_FONT * sizeFactor) * (couplets.fontScale / 100);
  const coupletSlot = clamp(evenSlot, coupletFont * 1.15, coupletFont * 1.45);

  const background = BACKGROUND_IMAGES[canvas.backgroundImage];
  const backgroundSrc = background?.raster || null;
  const imageSize = canvas.backgroundImageSize;
  const ornate = canvas.borderStyle === 'ornate';

  return (
    <div
      id={id}
      ref={rootRef}
      data-font-tick={fontTick}
      className="tree-poster"
      style={{
        position: 'relative', display: 'inline-flex', alignItems: 'stretch', gap: 36,
        minWidth: 'max-content', padding: ornate ? '130px 140px' : '44px 52px', boxSizing: 'border-box',
        backgroundColor: canvas.backgroundColor, ...patternStyle(canvas.backgroundPattern),
        border: canvas.borderStyle === 'none' ? 'none' : ornate ? 'none' : `8px ${canvas.borderStyle} ${canvas.borderColor}`,
      }}
    >
      {ornate && <OrnateBorder />}
      {backgroundSrc && (
        <div aria-hidden="true" style={{
          position: 'absolute', pointerEvents: 'none', zIndex: 0,
          left: `${(100 - imageSize) / 2}%`, top: `${(100 - imageSize) / 2}%`, width: `${imageSize}%`, height: `${imageSize}%`,
          backgroundImage: `url("${backgroundSrc}")`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat',
          opacity: canvas.backgroundImageOpacity,
        }} />
      )}

      {leftWords.length > 0 && <CoupletColumn words={leftWords} slot={coupletSlot} fontSize={coupletFont} settings={settings} />}

      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, flex: 1 }}>
        <PosterTitle settings={settings} treeWidth={treeSize.width} />
        <div ref={treeRef} style={{ display: 'inline-flex', flexDirection: 'row', alignItems: 'flex-start', gap: 14, width: 'max-content' }}>
          {children}
        </div>
        {emptyMessage}
      </div>

      {rightWords.length > 0 && <CoupletColumn words={rightWords} slot={coupletSlot} fontSize={coupletFont} settings={settings} />}
    </div>
  );
}

export default memo(TreePoster);
