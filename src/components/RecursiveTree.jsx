import { memo, useRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo } from 'react';
import { FamilyNode, GenerationRow } from './FamilyNode';
import TreePoster from './TreePoster';
import { buildTreeAdj, findRoots } from '../utils/treeGraph';

const MIN_ZOOM = 0.03; // đủ nhỏ để "Vừa khung" được cả cây rất rộng
const MAX_ZOOM = 3;
// Thu nhỏ tối đa: chỉ nhỏ hơn mức vừa khung một chút (đủ thấy cả tờ phả đồ, không thu thành chấm nhỏ)
const ZOOM_OUT_BEYOND_FIT = 0.8;
// Kéo phả đồ: chỉ cho trượt ra ngoài khung thêm chừng này (px) để không lộ vùng trống lớn
const PAN_SLACK = 48;
// Lần đầu mở cây lớn: hiển thị khoảng 3 đời đầu, không thu nhỏ dưới mức còn đọc được chữ
const INITIAL_GENERATIONS = 3;
const INITIAL_MIN_SCALE_FLOOR = 0.6;
const clampZoom = (value) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
// Báo tỉ lệ lên thanh thao tác tối đa ~8 lần/giây để trang cha không phải vẽ lại liên tục
const SCALE_REPORT_INTERVAL = 80;
// Chuột / ngón tay phải di chuyển quá ngưỡng này mới tính là kéo; dưới ngưỡng vẫn là bấm chọn thẻ
const DRAG_THRESHOLD_PX = 5;
// Hết thao tác bao lâu thì bỏ will-change để chữ được vẽ lại sắc nét ở tỉ lệ mới.
// Không đặt quá ngắn: nếu 1 khung hình vẽ lâu hơn mốc này, will-change bị bật/tắt liên tục và vẽ lại cả tờ mỗi lần.
const INTERACTION_IDLE_MS = 350;

const NODE_STYLES = `
  .ft-person-card:hover { transform: translateY(-2px); box-shadow: 0 6px 18px rgba(43,33,27,0.16) !important; }
  .ft-node-container { user-select: none; }
  /* Khi đang kéo / thu phóng: tắt hover của thẻ để không phải vẽ lại */
  .ft-viewport.is-interacting .tree-poster { pointer-events: none; }
`;

/**
 * Cây gia phả có thể kéo / thu phóng.
 * Vị trí & tỉ lệ khung nhìn lưu trong ref và ghi thẳng vào style.transform (theo requestAnimationFrame),
 * nên kéo / cuộn không làm React vẽ lại cây.
 * - viewRef: điều khiển từ thanh thao tác { zoomTo(scale), zoomBy(factor), fit(), reset() }
 * - onScaleChange: báo tỉ lệ hiện tại để hiển thị trên thanh thao tác
 * - focusRequest: { id, nonce } — đưa thành viên vào giữa khung nhìn
 */
function RecursiveTree({
  members, relationships, filters, searchTerm, selectedMember, onMemberSelect, exportRef,
  staticMode = false, highlightNodes, settings, focusRequest, viewRef, onScaleChange,
}) {
  const containerRef = useRef(null);
  const viewportRef = useRef(null);
  const layerRef = useRef(null);
  const posterRef = useRef(null);
  const view = useRef({ scale: 1, x: 0, y: 0 });
  const frameRef = useRef(0);
  const idleTimer = useRef(0);
  const reportTimer = useRef(0);
  const lastReport = useRef(0);
  const panStart = useRef(null);
  const touchStart = useRef(null);
  const initialFitDone = useRef(false);
  // Chỉ xem 1 đời (từ đời = đến đời): hiện thành một hàng cách đều
  const singleGeneration = filters.maxGeneration && (filters.minGeneration || 1) === filters.maxGeneration ? filters.maxGeneration : 0;
  const viewKey = `${filters.minGeneration || 0}-${filters.maxGeneration || 0}`;
  const lastViewKey = useRef(viewKey);
  // Vừa kéo xong -> chặn cú click đi kèm để không mở nhầm popup thành viên
  const suppressClick = useRef(false);

  const setPosterRef = useCallback((element) => {
    posterRef.current = element;
    if (exportRef) exportRef.current = element;
  }, [exportRef]);

  // ─── Ghi khung nhìn ra DOM ───
  const reportScale = useCallback(() => {
    if (!onScaleChange) return;
    const now = performance.now();
    clearTimeout(reportTimer.current);
    if (now - lastReport.current >= SCALE_REPORT_INTERVAL) {
      lastReport.current = now;
      onScaleChange(view.current.scale);
    } else {
      reportTimer.current = setTimeout(() => {
        lastReport.current = performance.now();
        onScaleChange(view.current.scale);
      }, SCALE_REPORT_INTERVAL);
    }
  }, [onScaleChange]);

  const applyView = useCallback(() => {
    frameRef.current = 0;
    const layer = layerRef.current;
    if (!layer) return;
    const { x, y, scale } = view.current;
    layer.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  }, []);

  // interactive = đang kéo / cuộn liên tục: bật lớp GPU (will-change) trong lúc thao tác
  const setView = useCallback((next, { interactive = false } = {}) => {
    const previousScale = view.current.scale;
    view.current = typeof next === 'function' ? next(view.current) : next;
    // Giữ tờ phả đồ trong tầm: lệch ra ngoài khung tối đa PAN_SLACK
    const container = containerRef.current;
    const poster = posterRef.current;
    if (container && poster && poster.offsetWidth && poster.offsetHeight) {
      const { scale } = view.current;
      const spareX = container.clientWidth - poster.offsetWidth * scale;
      const spareY = container.clientHeight - poster.offsetHeight * scale;
      view.current = {
        scale,
        x: Math.min(Math.max(view.current.x, Math.min(spareX, 0) - PAN_SLACK), Math.max(spareX, 0) + PAN_SLACK),
        y: Math.min(Math.max(view.current.y, Math.min(spareY, 0) - PAN_SLACK), Math.max(spareY, 0) + PAN_SLACK),
      };
    }
    if (!frameRef.current) frameRef.current = requestAnimationFrame(applyView);
    if (view.current.scale !== previousScale) reportScale();

    const layer = layerRef.current;
    const viewport = viewportRef.current;
    if (interactive && layer && viewport) {
      layer.style.willChange = 'transform';
      viewport.classList.add('is-interacting');
      clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(() => {
        layer.style.willChange = 'auto';
        viewport.classList.remove('is-interacting');
      }, INTERACTION_IDLE_MS);
    }
  }, [applyView, reportScale]);

  useEffect(() => () => {
    cancelAnimationFrame(frameRef.current);
    clearTimeout(idleTimer.current);
    clearTimeout(reportTimer.current);
  }, []);

  // Thu nhỏ không quá mức vừa khung; cây lớn hơn nhiều so với khung thì mức này cũng nhỏ theo
  const limitZoom = useCallback((value) => {
    const container = containerRef.current;
    const poster = posterRef.current;
    let minimum = MIN_ZOOM;
    if (container && poster && poster.offsetWidth && poster.offsetHeight) {
      const fitAll = Math.min(container.clientWidth / poster.offsetWidth, container.clientHeight / poster.offsetHeight);
      minimum = Math.max(MIN_ZOOM, Math.min(fitAll, 1) * ZOOM_OUT_BEYOND_FIT);
    }
    return Math.min(MAX_ZOOM, Math.max(minimum, value));
  }, []);

  // Thu phóng quanh 1 điểm (toạ độ trong khung nhìn) để điểm đó đứng yên
  const zoomAround = useCallback((nextScaleOf, point, options) => {
    initialFitDone.current = true;
    const rect = containerRef.current?.getBoundingClientRect();
    const px = point?.x ?? (rect ? rect.width / 2 : 0);
    const py = point?.y ?? (rect ? rect.height / 2 : 0);
    setView(current => {
      const nextScale = limitZoom(typeof nextScaleOf === 'function' ? nextScaleOf(current.scale) : nextScaleOf);
      const ratio = nextScale / current.scale;
      return { scale: nextScale, x: px - (px - current.x) * ratio, y: py - (py - current.y) * ratio };
    }, options);
  }, [setView, limitZoom]);

  const fit = useCallback(() => {
    const container = containerRef.current;
    const poster = posterRef.current;
    if (!container || !poster) return;
    const { width, height } = container.getBoundingClientRect();
    const posterWidth = poster.offsetWidth || 1;
    const posterHeight = poster.offsetHeight || 1;
    const scale = clampZoom(Math.min(width / posterWidth, height / posterHeight) * 0.94);
    setView({ scale, x: (width - posterWidth * scale) / 2, y: (height - posterHeight * scale) / 2 });
  }, [setView]);

  useImperativeHandle(viewRef, () => ({
    zoomTo: (scale) => zoomAround(scale),
    zoomBy: (factor) => zoomAround(current => current * factor),
    fit,
    reset: () => setView({ scale: 1, x: 0, y: 0 }),
  }), [zoomAround, fit, setView]);

  // Lần đầu có dữ liệu: nếu cây lớn hơn khung nhìn thì thu vừa khung
  useLayoutEffect(() => {
    // Đổi bộ lọc đời -> đặt lại khung nhìn để thấy ngay phần vừa lọc, không phải lướt tìm
    if (lastViewKey.current !== viewKey) { lastViewKey.current = viewKey; initialFitDone.current = false; }
    if (staticMode || initialFitDone.current || members.length === 0) return undefined;
    const run = () => {
      const container = containerRef.current;
      const poster = posterRef.current;
      // Người dùng đã thu phóng / chọn thành viên trước khi khung kịp vừa -> không ghi đè
      if (!container || !poster || initialFitDone.current) return;
      initialFitDone.current = true;
      const { width, height } = container.getBoundingClientRect();
      if (poster.offsetWidth <= width && poster.offsetHeight <= height) {
        setView({ scale: 1, x: (width - poster.offsetWidth) / 2, y: 16 });
        return;
      }
      // Cây lớn: chỉ vừa khung vài đời đầu để còn đọc được thông tin, phần còn lại kéo xem sau
      const generationOf = new Map(members.map(m => [String(m.id), Number(m.generation ?? m.generationLevel ?? 1)]));
      const rendered = Array.from(container.querySelectorAll('[data-member-id]')).map(target => generationOf.get(target.dataset.memberId)).filter(value => value != null);
      const firstGeneration = rendered.length ? Math.min(...rendered) : 1;
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      container.querySelectorAll('[data-member-id]').forEach(target => {
        const generation = generationOf.get(target.dataset.memberId);
        if (generation == null || generation >= firstGeneration + INITIAL_GENERATIONS) return;
        let x = 0, y = 0;
        let element = target;
        while (element && element !== poster) {
          x += element.offsetLeft;
          y += element.offsetTop;
          element = element.offsetParent;
        }
        if (element !== poster) return;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x + target.offsetWidth);
        bottom = Math.max(bottom, y + target.offsetHeight);
      });
      if (!Number.isFinite(left)) { fit(); return; }
      const margin = 24;
      const fitScale = Math.min((width - margin * 2) / (right - left), (height - margin * 2) / (bottom - top));
      const scale = clampZoom(Math.min(1, Math.max(INITIAL_MIN_SCALE_FLOOR, fitScale)));
      // Một đời quá rộng so với khung: bắt đầu từ đầu hàng thay vì giữa hàng
      const overflow = singleGeneration && (right - left) * scale > width - margin * 2;
      setView({
        scale,
        x: overflow ? margin - left * scale : width / 2 - ((left + right) / 2) * scale,
        y: margin - top * scale,
      });
    };
    run();
    applyView(); // ghi ngay trước khi vẽ để không thấy cây nhảy từ góc về giữa
    return undefined;
  }, [members, staticMode, fit, setView, applyView, viewKey, singleGeneration]);

  // Cuộn chuột để thu phóng (listener thường để chặn cuộn trang)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || staticMode) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      const rect = container.getBoundingClientRect();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      // Giới hạn mỗi nấc cuộn để chuột có bước lớn không nhảy quá xa
      const factor = Math.exp(-Math.max(-120, Math.min(120, delta)) * (event.ctrlKey ? 0.01 : 0.0018));
      zoomAround(current => current * factor, { x: event.clientX - rect.left, y: event.clientY - rect.top }, { interactive: true });
    };
    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, [staticMode, zoomAround]);

  // Kéo bằng chuột: lắng nghe trên window để kéo ra ngoài khung vẫn mượt, không qua state React
  useEffect(() => {
    if (staticMode) return undefined;
    const onMove = (event) => {
      const start = panStart.current;
      if (!start) return;
      if (!start.dragging) {
        if (Math.hypot(event.clientX - start.downX, event.clientY - start.downY) < DRAG_THRESHOLD_PX) return;
        start.dragging = true;
        viewportRef.current?.classList.add('is-panning');
      }
      setView(current => ({ ...current, x: event.clientX - start.x, y: event.clientY - start.y }), { interactive: true });
    };
    const onUp = () => {
      const start = panStart.current;
      if (!start) return;
      panStart.current = null;
      if (start.dragging) {
        viewportRef.current?.classList.remove('is-panning');
        suppressClick.current = true;
        // click (nếu có) phát ngay sau mouseup; hết lượt đó thì bỏ chặn
        setTimeout(() => { suppressClick.current = false; }, 0);
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [staticMode, setView]);

  // Đưa thành viên được chọn vào giữa khung nhìn (phóng lên nếu đang quá nhỏ)
  useEffect(() => {
    if (!focusRequest?.id || !containerRef.current) return undefined;
    const frame = requestAnimationFrame(() => {
      const container = containerRef.current;
      const poster = posterRef.current;
      const target = Array.from(container?.querySelectorAll('[data-member-id]') || [])
        .find(element => element.dataset.memberId === String(focusRequest.id));
      if (!target || !poster) return;
      // Toạ độ thẻ trong tờ phả đồ (offset không bị ảnh hưởng bởi phép thu phóng)
      let contentX = target.offsetWidth / 2;
      let contentY = target.offsetHeight / 2;
      let element = target;
      while (element && element !== poster) {
        contentX += element.offsetLeft;
        contentY += element.offsetTop;
        element = element.offsetParent;
      }
      if (element !== poster) return;
      initialFitDone.current = true;
      const viewport = container.getBoundingClientRect();
      setView(current => {
        const nextScale = Math.max(current.scale, 0.75);
        return { scale: nextScale, x: viewport.width / 2 - contentX * nextScale, y: viewport.height / 2 - contentY * nextScale };
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequest, setView]);

  // ─── Dữ liệu cây: chỉ tính lại khi dữ liệu / bộ lọc / lựa chọn đổi, không phụ thuộc khung nhìn ───
  const personsMap = useMemo(() => new Map(members.map(m => [String(m.id), m])), [members]);
  const adj = useMemo(() => buildTreeAdj(members, relationships), [members, relationships]);
  const visibleRoots = useMemo(() => findRoots(members, adj).filter(r => {
    const gen = r.generation || r.generationLevel || 1;
    // Không ẩn gốc theo giới tính / dâu rể để cả cây không biến mất
    return !(filters.maxGeneration && gen > filters.maxGeneration);
  }), [members, adj, filters.maxGeneration]);

  const selectedId = selectedMember ? String(selectedMember.id) : null;
  const focusMemberId = focusRequest?.id;
  const ctx = useMemo(() => ({
    staticMode,
    highlightNodes: highlightNodes || [],
    settings,
    focusMemberId,
    personsMap, adj, filters, searchTerm,
    selectedId,
    onSelect: onMemberSelect,
  }), [staticMode, highlightNodes, settings, focusMemberId, personsMap, adj, filters, searchTerm, selectedId, onMemberSelect]);

  // Thứ tự duyệt cây (cha mẹ trước, rồi con theo thứ tự) dùng để xếp hàng khi xem riêng 1 đời
  const treeOrder = useMemo(() => {
    const order = new Map();
    const visit = (id) => {
      if (order.has(id)) return;
      order.set(id, order.size);
      (adj.spousesByPersonId.get(id) || []).forEach(spouse => { if (!order.has(String(spouse.spouseId))) order.set(String(spouse.spouseId), order.size); });
      (adj.childrenByPersonId.get(id) || []).forEach(child => visit(String(child)));
    };
    if (singleGeneration) findRoots(members, adj).forEach(root => visit(String(root.id)));
    return order;
  }, [singleGeneration, members, adj]);

  const treeNodes = useMemo(
    () => (singleGeneration
      ? [<GenerationRow key={`generation-${singleGeneration}`} generation={singleGeneration} members={members} order={treeOrder} ctx={ctx} />]
      : visibleRoots.map(root => <FamilyNode key={root.id} personId={root.id} level={0} ctx={ctx} />)),
    [singleGeneration, members, treeOrder, visibleRoots, ctx],
  );
  const emptyMessage = visibleRoots.length === 0 && members.length > 0
    ? <div style={{ color: '#756A61', fontStyle: 'italic', padding: 16 }}>Không có kết quả phù hợp với bộ lọc.</div>
    : null;

  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    initialFitDone.current = true;
    panStart.current = { x: e.clientX - view.current.x, y: e.clientY - view.current.y, downX: e.clientX, downY: e.clientY, dragging: false };
  };
  const handleClickCapture = (e) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    e.stopPropagation();
    e.preventDefault();
  };

  // Chạm: 1 ngón kéo, 2 ngón chụm để thu phóng
  const handleTouchStart = (e) => {
    initialFitDone.current = true;
    if (e.touches.length === 2) {
      const [a, b] = e.touches;
      touchStart.current = { pinch: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
      return;
    }
    const t = e.touches[0];
    touchStart.current = { x: t.clientX - view.current.x, y: t.clientY - view.current.y, downX: t.clientX, downY: t.clientY, dragging: false };
  };
  const handleTouchMove = (e) => {
    if (!touchStart.current) return;
    if (e.touches.length === 2 && touchStart.current.pinch) {
      const [a, b] = e.touches;
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const rect = containerRef.current.getBoundingClientRect();
      const factor = distance / touchStart.current.pinch;
      touchStart.current.pinch = distance;
      zoomAround(current => current * factor, { x: (a.clientX + b.clientX) / 2 - rect.left, y: (a.clientY + b.clientY) / 2 - rect.top }, { interactive: true });
      return;
    }
    if (touchStart.current.pinch) return;
    const t = e.touches[0];
    const start = touchStart.current;
    // Chạm nhẹ (không kéo) vẫn là bấm chọn thẻ
    if (!start.dragging && Math.hypot(t.clientX - start.downX, t.clientY - start.downY) < DRAG_THRESHOLD_PX) return;
    start.dragging = true;
    setView(current => ({ ...current, x: t.clientX - start.x, y: t.clientY - start.y }), { interactive: true });
  };
  const handleTouchEnd = () => { touchStart.current = null; };

  // Chế độ tĩnh (xem trước in): chỉ trả về tờ phả đồ ở kích thước thật; nơi dùng tự co cho vừa khung
  if (staticMode) {
    return (
      <>
        <style>{NODE_STYLES}</style>
        <TreePoster settings={settings} rootRef={setPosterRef} emptyMessage={emptyMessage}>{treeNodes}</TreePoster>
      </>
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', backgroundColor: settings.canvas.backgroundColor, touchAction: 'none' }}
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onClickCapture={handleClickCapture}
      onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}
    >
      <style>{NODE_STYLES}{`.ft-viewport { cursor: grab; } .ft-viewport.is-panning { cursor: grabbing; }`}</style>
      <div ref={viewportRef} className="ft-viewport" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <div ref={layerRef} style={{ transform: 'translate3d(0px, 0px, 0) scale(1)', transformOrigin: '0 0', display: 'inline-block' }}>
          <TreePoster
            id="family-tree-export-root"
            rootRef={setPosterRef}
            settings={settings}
            emptyMessage={emptyMessage}
          >
            {treeNodes}
          </TreePoster>
        </div>
      </div>
    </div>
  );
}

export default memo(RecursiveTree);
