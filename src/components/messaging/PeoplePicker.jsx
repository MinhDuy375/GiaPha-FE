import { useMemo, useState } from 'react';
import { normalizeText } from '../ui/internal/utils';
import { Checkbox, EmptyState, Icon, Spinner } from '../ui';
import { Avatar, PersonName } from './messagingUi';

// Danh sách thành viên có tài khoản trong dòng họ, tìm theo tên. multiple=false -> bấm chọn 1 người.
export default function PeoplePicker({ people, loading, selected = [], onToggle, onPick, multiple = true, excludeIds = [], emptyText = 'Không tìm thấy thành viên phù hợp' }) {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => {
    const needle = normalizeText(query.trim());
    return (people || [])
      .filter(p => !excludeIds.includes(p.userId))
      .filter(p => !needle || normalizeText(`${p.fullName} ${p.memberName || ''} ${p.generation ? `doi ${p.generation}` : ''}`).includes(needle));
  }, [people, query, excludeIds]);

  return (
    <div className="msg-picker">
      <label className="msg-search">
        <Icon name="search" size={16} />
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm theo tên, đời..." aria-label="Tìm thành viên" autoFocus />
      </label>
      <div className="msg-picker-list">
        {loading ? <div className="msg-center"><Spinner label="Đang tải danh sách thành viên..." /></div>
          : visible.length === 0 ? <EmptyState compact title={emptyText} />
            : visible.map(person => {
              const checked = selected.includes(person.userId);
              const body = (
                <>
                  <Avatar name={person.fullName} src={person.avatarUrl} size={36} />
                  <span className="msg-picker-text">
                    <PersonName person={person} />
                    {person.memberName && person.memberName !== person.fullName && <span className="msg-picker-sub">Gia phả: {person.memberName}</span>}
                  </span>
                </>
              );
              return multiple ? (
                <div key={person.userId} className={`msg-picker-row ${checked ? 'is-checked' : ''}`}>
                  <Checkbox checked={checked} onChange={() => onToggle(person.userId)} label={<span className="msg-picker-label">{body}</span>} />
                </div>
              ) : (
                <button key={person.userId} type="button" className="msg-picker-row msg-picker-row--button" onClick={() => onPick(person)}>
                  {body}
                  <Icon name="chevronRight" size={16} />
                </button>
              );
            })}
      </div>
    </div>
  );
}
