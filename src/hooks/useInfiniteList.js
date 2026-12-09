import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Hiển thị dần danh sách theo từng đợt `pageSize` phần tử (infinite scroll).
 * Đặt `sentinelRef` vào phần tử cuối danh sách (vd hàng skeleton); khi nó cuộn vào màn hình thì hiện thêm một đợt.
 * `resetKey` đổi (vd khi đổi bộ lọc / từ khóa) thì quay về đợt đầu.
 */
export default function useInfiniteList(items, { pageSize = 6, resetKey = '' } = {}) {
    const [state, setState] = useState({ key: resetKey, count: pageSize });
    const count = state.key === resetKey ? state.count : pageSize;
    const hasMore = count < items.length;
    const observerRef = useRef(null);

    const loadMore = useCallback(() => setState({ key: resetKey, count: count + pageSize }), [resetKey, count, pageSize]);

    // Callback ref: quan sát lại mỗi khi đợt mới được hiển thị, để nếu hàng skeleton vẫn còn trong màn hình
    // (màn hình cao) thì tải tiếp ngay.
    const sentinelRef = useCallback(node => {
        observerRef.current?.disconnect();
        observerRef.current = null;
        if (!node || !hasMore) return;
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                observer.disconnect();
                loadMore();
            }
        }, { rootMargin: '0px 0px 120px 0px' });
        observer.observe(node);
        observerRef.current = observer;
    }, [hasMore, loadMore]);

    useEffect(() => () => observerRef.current?.disconnect(), []);

    return { visible: items.slice(0, count), hasMore, remaining: items.length - count, sentinelRef };
}
