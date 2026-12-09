import { API_ORIGIN } from '../services/api';
import { Badge, Button, Icon, ModalShell } from './ui';

export function PersonAvatar({ person, size = 40 }) {
  if (!person) return <div style={{ width: size, height: size, borderRadius: '50%', background: 'var(--color-surface-2)', flexShrink: 0 }} />;
  const url = person.avatar_url || person.avatarUrl;
  const avatarSrc = url ? (url.startsWith('http') ? url : `${API_ORIGIN}${url}`) : null;
  const female = person.gender === 1 || person.gender === 'female';
  const defaultSrc = female ? '/women.jpg' : '/man.jpg';

  return (
    <div className={`mv-avatar${female ? ' is-female' : ''}`} style={{ width: size, height: size }}>
      <img src={avatarSrc || defaultSrc} alt="" onError={(e) => { e.currentTarget.src = defaultSrc; }} />
    </div>
  );
}

function PersonRow({ person, relation, onNodeClick, onRelationDelete, canManage }) {
  return (
    <div className="mv-person-row">
      <button type="button" className="mv-person" onClick={() => onNodeClick && onNodeClick(person || null)}>
        <PersonAvatar person={person} size={32} />
        <span>{person?.full_name || person?.fullName || 'Không rõ'}</span>
      </button>
      {canManage && onRelationDelete && <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa quan hệ" onClick={() => onRelationDelete(relation)} />}
    </div>
  );
}

/**
 * Popup xem nhanh thông tin thành viên (dùng trên cây gia phả).
 * Nhận dữ liệu snake_case (cây) hoặc camelCase (danh sách).
 */
export default function MemberViewModal({
  open,
  onClose,
  member,
  descendantStats,
  parents,
  spouses,
  nodeById,
  onNodeClick,
  onEdit,
  onDelete,
  onRelationDelete,
  onOpenProfile,
  hasManagePermission,
  showFamily = true,
}) {
  if (!open || !member) return null;

  const m = {
    id: member.id,
    fullName: member.full_name || member.fullName,
    gender: member.gender,
    isAlive: member.isAlive !== false && member.is_alive !== false,
    generation: member.generation || member.generationLevel || 1,
    birthYear: member.birth_year || member.birthYear,
    birthMonth: member.birth_month || member.birthMonth,
    birthDay: member.birth_day || member.birthDay,
    deathYear: member.death_year || member.deathYear,
    deathMonth: member.death_month || member.deathMonth,
    deathDay: member.death_day || member.deathDay,
    tabooName: member.taboo_name || member.tabooName,
    courtesyName: member.courtesy_name || member.courtesyName,
    birthOrder: member.birth_order || member.birthOrder,
    birthDateLunar: member.birth_date_lunar || member.birthDateLunar,
    deathDateLunar: member.death_date_lunar || member.deathDateLunar,
    note: member.note,
    biography: member.biography,
    phoneNumber: member.phone_number || member.phoneNumber,
    occupation: member.occupation,
    currentResidence: member.current_residence || member.currentResidence,
  };

  const isFemale = m.gender === 1 || m.gender === 'female';
  const genderText = isFemale ? 'Nữ' : (m.gender === 0 || m.gender === 'male' ? 'Nam' : 'Khác');
  const dateText = (d, mo, y) => [d, mo, y].filter(Boolean).join('/') || y || 'Chưa rõ';
  const nodeOf = id => nodeById?.get(String(id)) || nodeById?.get(id);

  const facts = [
    ['Giới tính', genderText],
    ['Tên húy', m.tabooName || null],
    ['Tên tự / khác', m.courtesyName || null],
    ['Thứ tự sinh', m.birthOrder ? `Con thứ ${m.birthOrder}` : null],
    ['Ngày sinh ÂL', m.birthDateLunar || null],
    ['Ngày mất ÂL', !m.isAlive ? (m.deathDateLunar || null) : null],
  ].filter(([, value]) => value != null);

  const contact = [
    ['Số điện thoại', m.phoneNumber && <a href={`tel:${m.phoneNumber}`}>{m.phoneNumber}</a>],
    ['Nghề nghiệp', m.occupation],
    ['Nơi ở hiện tại', m.currentResidence],
  ];

  return (
    <ModalShell
      open
      onClose={onClose}
      size="lg"
      mobileSheet
      className="mv-modal"
      aria-label={m.fullName}
      showClose={false}
      footer={(onEdit || onDelete || onOpenProfile) && <>
        {onDelete && <Button variant="text" color="danger" icon={<Icon name="trash" />} onClick={() => onDelete(member)} style={{ marginRight: 'auto' }}>Xóa</Button>}
        {onOpenProfile && <Button variant="outline" color="neutral" icon={<Icon name="user" />} onClick={() => onOpenProfile(member)}>Xem hồ sơ</Button>}
        {onEdit && <Button icon={<Icon name="edit" />} onClick={() => onEdit(member)}>Sửa thông tin</Button>}
      </>}
    >
      <div className="mv-head">
        <PersonAvatar person={member} size={56} />
        <div className="mv-head__info">
          <div className="mv-head__name">
            <strong>{m.fullName}</strong>
            {!m.isAlive && <Badge size="sm" color="neutral">Đã mất</Badge>}
            <Badge size="sm" color="primary">Đời thứ {m.generation}</Badge>
          </div>
          <div className="mv-head__dates">
            <span>Sinh: {dateText(m.birthDay, m.birthMonth, m.birthYear)}</span>
            {!m.isAlive && <span>Mất: {dateText(m.deathDay, m.deathMonth, m.deathYear)}</span>}
          </div>
        </div>
        <button type="button" className="ui-icon-close" onClick={onClose} aria-label="Đóng"><Icon name="close" size={18} /></button>
      </div>

      <div className="mv-body">
        <div className="mv-main">
          {showFamily && descendantStats && descendantStats.totalChildren > 0 && (
            <div>
              <div className="mv-label">Hậu duệ</div>
              <div className="mv-stats">
                <div><span>Con ruột</span><strong>{descendantStats.totalChildren}</strong><small>♂ {descendantStats.sonCount} · ♀ {descendantStats.daughterCount}</small></div>
                <div><span>Dâu / Rể</span><small>Dâu {descendantStats.daughtersInLaw}</small><small>Rể {descendantStats.sonsInLaw}</small></div>
                <div><span>Cháu</span><small>Nội {descendantStats.paternalGrandchildren}</small><small>Ngoại {descendantStats.maternalGrandchildren}</small></div>
              </div>
            </div>
          )}

          <dl className="mv-facts">
            {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>

          <div>
            <div className="mv-label">Ghi chú</div>
            <div className={`mv-note${m.note || m.biography ? '' : ' is-empty'}`}>{m.note || m.biography || 'Chưa có ghi chú.'}</div>
          </div>

          {showFamily && (
            <div className="ui-stack" style={{ gap: 12 }}>
              <div className="mv-label">Gia đình</div>
              <div>
                <div className="mv-sublabel">Bố / Mẹ</div>
                {(!parents || parents.length === 0) && <div className="mv-empty">Chưa có thông tin.</div>}
                {parents?.map(relation => <PersonRow key={relation.id} relation={relation} person={nodeOf(relation.person_a)} onNodeClick={onNodeClick} onRelationDelete={onRelationDelete} canManage={hasManagePermission} />)}
              </div>
              <div>
                <div className="mv-sublabel">Vợ / Chồng</div>
                {(!spouses || spouses.length === 0) && <div className="mv-empty">Chưa có thông tin.</div>}
                {spouses?.map(relation => <PersonRow key={relation.id} relation={relation} person={nodeOf(relation.person_a === m.id ? relation.person_b : relation.person_a)} onNodeClick={onNodeClick} onRelationDelete={onRelationDelete} canManage={hasManagePermission} />)}
              </div>
            </div>
          )}
        </div>

        <aside className="mv-side">
          <div className="mv-side__title">Liên hệ</div>
          {contact.map(([label, value]) => (
            <div key={label}>
              <div className="mv-side__label">{label}</div>
              <div className={`mv-side__value${value ? '' : ' is-empty'}`}>{value || 'Chưa cập nhật'}</div>
            </div>
          ))}
        </aside>
      </div>
    </ModalShell>
  );
}
