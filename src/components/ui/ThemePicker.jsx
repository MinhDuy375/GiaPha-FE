import { useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from './feedbackContext';
import { Icon } from './icons';
import { cx } from './internal/utils';

// Bộ chọn bảng màu. Đổi ngay khi bấm, lưu lên tài khoản nếu đã đăng nhập.
export default function ThemePicker({ compact = false, className }) {
  const { theme, themes, setTheme } = useTheme();
  const toast = useToast();
  const [saving, setSaving] = useState(null);

  const choose = async (id) => {
    if (id === theme || saving) return;
    setSaving(id);
    try {
      await setTheme(id);
      toast.success(`Đã chuyển sang giao diện ${themes.find(item => item.id === id).label}.`);
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Không lưu được giao diện. Vui lòng thử lại.');
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className={cx('ui-theme-picker', compact && 'ui-theme-picker--compact', className)} role="radiogroup" aria-label="Bảng màu giao diện">
      {themes.map(item => {
        const active = item.id === theme;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={active}
            className={cx('ui-theme-option', active && 'is-active')}
            onClick={() => choose(item.id)}
            disabled={Boolean(saving)}
          >
            <span className="ui-theme-option__swatches" aria-hidden="true">
              {item.swatches.map(color => <span key={color} style={{ background: color }} />)}
            </span>
            <span className="ui-theme-option__text">
              <span className="ui-theme-option__label">{item.label}</span>
              {!compact && <span className="ui-theme-option__desc">{item.description}</span>}
            </span>
            <span className="ui-theme-option__check" aria-hidden="true">
              {active && <Icon name="check" size={14} strokeWidth={3} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
