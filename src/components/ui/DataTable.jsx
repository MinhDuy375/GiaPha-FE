import { useMemo, useState } from 'react';
import EmptyState from './EmptyState';
import { Icon } from './icons';
import { cx, useIsMobile } from './internal/utils';

const collator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

const readCell = (row, column) => {
  if (column.sortValue) return column.sortValue(row);
  const key = column.dataIndex ?? column.key;
  return key.split('.').reduce((value, part) => (value == null ? value : value[part]), row);
};

const compareValues = (a, b) => {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (a instanceof Date && b instanceof Date) return a - b;
  return collator.compare(String(a), String(b));
};

/** Thanh phân trang dùng riêng hoặc trong DataTable. page bắt đầu từ 1. */
export function Pagination({ page, pageCount, onChange, total, pageSize, className }) {
  if (pageCount <= 1) return null;
  const pages = [];
  const push = (p) => pages.push(p);
  const windowStart = Math.max(2, page - 1);
  const windowEnd = Math.min(pageCount - 1, page + 1);
  push(1);
  if (windowStart > 2) push('…start');
  for (let p = windowStart; p <= windowEnd; p += 1) push(p);
  if (windowEnd < pageCount - 1) push('…end');
  if (pageCount > 1) push(pageCount);

  const from = total != null && pageSize ? (page - 1) * pageSize + 1 : null;
  const to = from != null ? Math.min(total, page * pageSize) : null;

  return (
    <nav className={cx('ui-pagination', className)} aria-label="Phân trang">
      {from != null && <span className="ui-pagination__info">{from}–{to} / {total}</span>}
      <div className="ui-pagination__pages">
        <button type="button" className="ui-pagination__btn" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Trang trước">
          <Icon name="chevronLeft" size={16} />
        </button>
        {pages.map(p => (typeof p === 'string'
          ? <span key={p} className="ui-pagination__gap">…</span>
          : (
            <button
              key={p}
              type="button"
              className={cx('ui-pagination__btn', p === page && 'is-current')}
              onClick={() => onChange(p)}
              aria-current={p === page ? 'page' : undefined}
            >
              {p}
            </button>
          )))}
        <button type="button" className="ui-pagination__btn" onClick={() => onChange(page + 1)} disabled={page >= pageCount} aria-label="Trang sau">
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
    </nav>
  );
}

/**
 * Bảng dữ liệu dùng chung.
 * columns: [{
 *   key, title, dataIndex? ('a.b'), render?(row, index), width?, align? ('left'|'center'|'right'),
 *   sortable?, sortValue?(row), hideOnMobile?, mobilePrimary? (làm tiêu đề thẻ trên mobile), className?
 * }]
 * - rowKey: tên trường hoặc hàm (row) => key. Mặc định 'id'.
 * - pageSize: bật phân trang phía client. Phân trang server: tự render <Pagination /> bên ngoài.
 * - selectable + selectedKeys + onSelectionChange(keys[]): cột checkbox.
 * - mobileLayout: 'cards' (mặc định, mỗi dòng thành 1 thẻ) | 'scroll' (cuộn ngang).
 * - rowClassName(row, index): thêm class cho từng dòng (vd tô nền dòng cha).
 * - showIndex: cột STT ở đầu bảng (mặc định bật, đánh số liên tục qua các trang).
 *   indexOffset: cộng thêm vào STT khi phân trang phía server.
 */
export default function DataTable({
  columns,
  data = [],
  rowKey = 'id',
  loading = false,
  emptyTitle = 'Chưa có dữ liệu',
  emptyDescription,
  emptyAction,
  onRowClick,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  pageSize,
  defaultSort,
  stickyHeader = false,
  dense = false,
  striped = false,
  mobileLayout = 'cards',
  caption,
  toolbar,
  footer,
  rowClassName,
  showIndex = true,
  indexOffset = 0,
  className,
}) {
  const isMobile = useIsMobile();
  const [sort, setSort] = useState(defaultSort || null); // { key, direction: 'asc' | 'desc' }
  // Trang gắn với mảng data: khi data đổi (lọc, tải lại) tự về trang 1.
  const [pager, setPager] = useState({ data, page: 1 });
  const pageState = pager.data === data ? pager.page : 1;
  const setPage = (page) => setPager({ data, page });
  const getKey = (row, index) => (typeof rowKey === 'function' ? rowKey(row, index) : row[rowKey] ?? index);

  const sorted = useMemo(() => {
    if (!sort) return data;
    const column = columns.find(col => col.key === sort.key);
    if (!column) return data;
    const factor = sort.direction === 'desc' ? -1 : 1;
    return [...data].sort((a, b) => factor * compareValues(readCell(a, column), readCell(b, column)));
  }, [data, sort, columns]);

  const pageCount = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const page = Math.min(pageState, pageCount);
  const rows = pageSize ? sorted.slice((page - 1) * pageSize, page * pageSize) : sorted;
  const rowNumber = (index) => indexOffset + (pageSize ? (page - 1) * pageSize : 0) + index + 1;

  const toggleSort = (column) => {
    if (!column.sortable) return;
    setSort(current => {
      if (!current || current.key !== column.key) return { key: column.key, direction: 'asc' };
      if (current.direction === 'asc') return { key: column.key, direction: 'desc' };
      return null;
    });
  };

  const selectedSet = new Set(selectedKeys.map(String));
  const pageKeys = rows.map(getKey);
  const allOnPageSelected = pageKeys.length > 0 && pageKeys.every(key => selectedSet.has(String(key)));
  const someOnPageSelected = pageKeys.some(key => selectedSet.has(String(key)));

  const toggleRow = (key) => {
    const next = selectedSet.has(String(key))
      ? selectedKeys.filter(item => String(item) !== String(key))
      : [...selectedKeys, key];
    onSelectionChange?.(next);
  };
  const togglePage = () => {
    const next = allOnPageSelected
      ? selectedKeys.filter(item => !pageKeys.some(key => String(key) === String(item)))
      : [...selectedKeys, ...pageKeys.filter(key => !selectedSet.has(String(key)))];
    onSelectionChange?.(next);
  };

  const renderCell = (row, column, index) => (column.render ? column.render(row, index) : readCell(row, column) ?? '—');
  const interactiveRow = (row) => (onRowClick ? {
    onClick: (event) => {
      if (event.target.closest('button, a, input, label, [role="combobox"]')) return;
      onRowClick(row);
    },
    onKeyDown: (event) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onRowClick(row); }
    },
    tabIndex: 0,
  } : {});

  const isEmpty = !loading && rows.length === 0;
  const useCards = isMobile && mobileLayout === 'cards';
  const visibleColumns = isMobile ? columns.filter(col => !col.hideOnMobile) : columns;

  const checkbox = (checked, onChange, labelText, indeterminate = false) => (
    <input
      type="checkbox"
      className="ui-checkbox"
      checked={checked}
      ref={(node) => { if (node) node.indeterminate = indeterminate; }}
      onChange={onChange}
      aria-label={labelText}
    />
  );

  let body;
  if (useCards) {
    const primary = visibleColumns.find(col => col.mobilePrimary) || visibleColumns[0];
    body = (
      <ul className="ui-table-cards">
        {loading && Array.from({ length: 3 }, (_, i) => <li key={`sk-${i}`} className="ui-table-card is-skeleton"><span /><span /><span /></li>)}
        {!loading && rows.map((row, index) => {
          const key = getKey(row, index);
          return (
            <li key={key} className={cx('ui-table-card', onRowClick && 'is-clickable', selectedSet.has(String(key)) && 'is-selected', rowClassName?.(row, index))} {...interactiveRow(row)}>
              <div className="ui-table-card__head">
                {selectable && checkbox(selectedSet.has(String(key)), () => toggleRow(key), 'Chọn dòng')}
                <div className="ui-table-card__title">{renderCell(row, primary, index)}</div>
              </div>
              <dl className="ui-table-card__fields">
                {visibleColumns.filter(col => col !== primary).map(col => (
                  <div key={col.key} className={cx('ui-table-card__field', col.align === 'right' && 'is-actions')}>
                    {col.title && <dt>{col.title}</dt>}
                    <dd>{renderCell(row, col, index)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
    );
  } else {
    body = (
      <div className={cx('ui-table-scroll', stickyHeader && 'is-sticky')}>
        <table className={cx('ui-table', dense && 'ui-table--dense', striped && 'ui-table--striped')} aria-busy={loading || undefined}>
          {caption && <caption className="ui-visually-hidden">{caption}</caption>}
          <thead>
            <tr>
              {selectable && (
                <th className="ui-table__select" scope="col">
                  {checkbox(allOnPageSelected, togglePage, 'Chọn tất cả trên trang', someOnPageSelected && !allOnPageSelected)}
                </th>
              )}
              {showIndex && <th scope="col" className="ui-table__index">STT</th>}
              {visibleColumns.map(col => {
                const sortedBy = sort?.key === col.key ? sort.direction : null;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={{ width: col.width, textAlign: col.align }}
                    className={cx(col.sortable && 'is-sortable', col.className)}
                    aria-sort={sortedBy ? (sortedBy === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {col.sortable ? (
                      <button type="button" className="ui-table__sort" onClick={() => toggleSort(col)}>
                        {col.title}
                        <Icon name={sortedBy === 'asc' ? 'chevronUp' : sortedBy === 'desc' ? 'chevronDown' : 'sort'} size={14} className={cx('ui-table__sort-icon', sortedBy && 'is-active')} />
                      </button>
                    ) : col.title}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading && Array.from({ length: Math.min(pageSize || 5, 6) }, (_, i) => (
              <tr key={`sk-${i}`} className="is-skeleton">
                {selectable && <td />}
                {showIndex && <td />}
                {visibleColumns.map(col => <td key={col.key}><span className="ui-skeleton" /></td>)}
              </tr>
            ))}
            {!loading && rows.map((row, index) => {
              const key = getKey(row, index);
              const selected = selectedSet.has(String(key));
              return (
                <tr key={key} className={cx(onRowClick && 'is-clickable', selected && 'is-selected', rowClassName?.(row, index))} aria-selected={selectable ? selected : undefined} {...interactiveRow(row)}>
                  {selectable && <td className="ui-table__select">{checkbox(selected, () => toggleRow(key), 'Chọn dòng')}</td>}
                  {showIndex && <td className="ui-table__index">{rowNumber(index)}</td>}
                  {visibleColumns.map(col => (
                    <td key={col.key} style={{ textAlign: col.align }} className={col.className}>{renderCell(row, col, index)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className={cx('ui-table-wrap', useCards && 'ui-table-wrap--cards', className)}>
      {toolbar && <div className="ui-table-toolbar">{toolbar}</div>}
      {isEmpty ? <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} /> : body}
      {(pageSize || footer) && !isEmpty && (
        <div className="ui-table-footer">
          {footer}
          {pageSize && <Pagination page={page} pageCount={pageCount} onChange={setPage} total={sorted.length} pageSize={pageSize} />}
        </div>
      )}
    </div>
  );
}
