import { useEffect, useId, useRef, useSyncExternalStore } from 'react';

export const cx = (...classes) => classes.filter(Boolean).join(' ');

// Bỏ dấu tiếng Việt để tìm kiếm: "Nguyễn Văn Đức" -> "nguyen van duc"
export const normalizeText = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/[đĐ]/g, 'd')
  .toLowerCase()
  .trim();

export const useStableId = (prefix, given) => {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return given || `${prefix}-${reactId}`;
};

// ---------- Media query ----------
export const MOBILE_QUERY = '(max-width: 640px)';

export const useMediaQuery = (query) => useSyncExternalStore(
  (notify) => {
    const media = window.matchMedia(query);
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
  },
  () => window.matchMedia(query).matches,
  () => false,
);

export const useIsMobile = () => useMediaQuery(MOBILE_QUERY);

// ---------- Overlay stack: Esc, khóa cuộn, giữ focus trong lớp trên cùng ----------
const overlayStack = [];
let scrollLockCount = 0;
let savedBodyOverflow = '';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const getFocusable = (node) => Array.from(node.querySelectorAll(FOCUSABLE))
  .filter(element => element.offsetParent !== null || element === document.activeElement);

export const isTopOverlay = (token) => overlayStack[overlayStack.length - 1] === token;

/**
 * Dùng chung cho ModalShell, BottomSheet, Popover.
 * Chỉ lớp nằm trên cùng mới phản ứng với Esc/Tab, nên popover trong modal đóng trước modal.
 */
export const useOverlay = ({
  open,
  onClose,
  containerRef,
  closeOnEsc = true,
  lockScroll = true,
  trapFocus = true,
  autoFocus = true,
  restoreFocus = true,
}) => {
  const onCloseRef = useRef(onClose);
  const escRef = useRef(closeOnEsc);
  useEffect(() => {
    onCloseRef.current = onClose;
    escRef.current = closeOnEsc;
  });

  useEffect(() => {
    if (!open) return undefined;
    const token = {};
    overlayStack.push(token);

    if (lockScroll && scrollLockCount++ === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    const previouslyFocused = document.activeElement;
    const frame = autoFocus ? requestAnimationFrame(() => {
      const node = containerRef.current;
      if (!node || node.contains(document.activeElement)) return;
      const target = node.querySelector('[data-autofocus]') || getFocusable(node)[0] || node;
      target.focus({ preventScroll: true });
    }) : 0;

    const onKeyDown = (event) => {
      if (!isTopOverlay(token)) return;
      if (event.key === 'Escape' && escRef.current) {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key === 'Tab' && trapFocus && containerRef.current) {
        const items = getFocusable(containerRef.current);
        if (items.length === 0) {
          event.preventDefault();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      overlayStack.splice(overlayStack.indexOf(token), 1);
      if (lockScroll && --scrollLockCount === 0) document.body.style.overflow = savedBodyOverflow;
      if (restoreFocus && previouslyFocused && typeof previouslyFocused.focus === 'function' && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open, lockScroll, trapFocus, autoFocus, restoreFocus, containerRef]);
};
