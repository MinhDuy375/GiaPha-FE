import { Icon } from './icons';
import { cx } from './internal/utils';

// Trạng thái rỗng cho bảng, danh sách, kết quả tìm kiếm.
export default function EmptyState({ icon, title = 'Chưa có dữ liệu', description, action, compact = false, className }) {
  return (
    <div className={cx('ui-empty', compact && 'ui-empty--compact', className)}>
      <div className="ui-empty__icon" aria-hidden="true">{icon ?? <Icon name="inbox" size={compact ? 22 : 30} strokeWidth={1.6} />}</div>
      <p className="ui-empty__title">{title}</p>
      {description && <p className="ui-empty__desc">{description}</p>}
      {action && <div className="ui-empty__action">{action}</div>}
    </div>
  );
}
