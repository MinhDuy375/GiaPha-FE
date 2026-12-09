import { memo } from 'react';
import { API_ORIGIN } from '../services/api';
import { useRasterImage } from '../utils/rasterImage';

function genderColors(gender) {
  if (gender === 'male' || gender === 0) return { bg: '#EFF6FF', border: '#BFDBFE', text: '#1E40AF' };
  if (gender === 'female' || gender === 1) return { bg: '#FDF2F8', border: '#FBCFE8', text: '#9D174D' };
  return { bg: '#F0FDF4', border: '#BBF7D0', text: '#166534' };
}

// Pha màu hex với màu nâu đậm để viền hoa văn nổi hơn trên nền sáng
function mixHex(hex, withHex, amount) {
  const parse = value => [1, 3, 5].map(index => parseInt(value.slice(index, index + 2), 16));
  const [a, b] = [parse(hex), parse(withHex)];
  return '#' + a.map((channel, index) => Math.round(channel * (1 - amount) + b[index] * amount).toString(16).padStart(2, '0')).join('');
}

// Khung hoa văn: 2 viền (viền ngoài của thẻ + đường chỉ trong), giữa hai viền là hàng chấm nhỏ;
// chấm điểm nhấn ở 4 góc và giữa 4 cạnh nằm trên dải giữa hai viền
function OrnateFrame({ color }) {
  const layer = `linear-gradient(${color}, ${color})`;
  // [vị trí, kích thước]: ô vuông 3px ở 4 góc, 2px ở giữa 4 cạnh
  const squares = [
    ['0 0', 3], ['100% 0', 3], ['0 100%', 3], ['100% 100%', 3],
    ['50% 0', 2], ['50% 100%', 2], ['0 50%', 2], ['100% 50%', 2],
  ];
  return (
    <>
      <div aria-hidden="true" style={{ position: 'absolute', inset: 3, pointerEvents: 'none', border: `1px solid ${color}` }} />
      <div aria-hidden="true" style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backgroundImage: squares.map(() => layer).join(','),
        backgroundPosition: squares.map(([position]) => position).join(','),
        backgroundSize: squares.map(([, size]) => `${size}px ${size}px`).join(','),
        backgroundRepeat: 'no-repeat',
      }} />
    </>
  );
}

// Viền góc hoa văn (cùng ảnh corner.png của khung phả đồ) thu nhỏ cho thẻ đời đầu.
// corner.png là góc TRÊN-PHẢI; lật gương cho các góc còn lại. Đỉnh góc đặt đúng mép thẻ, hai cánh tay chạy dọc hai cạnh.
const CARD_CORNER = 46;
function CardCorners() {
  const src = useRasterImage('/border/corner.png', 256);
  if (!src) return null;
  const corner = (right, bottom) => (
    <div key={`${right}-${bottom}`} aria-hidden="true" style={{
      position: 'absolute', width: CARD_CORNER, height: CARD_CORNER, pointerEvents: 'none',
      [right ? 'right' : 'left']: -CARD_CORNER * 0.3, [bottom ? 'bottom' : 'top']: -CARD_CORNER * 0.26,
      backgroundImage: `url("${src}")`, backgroundSize: '100% 100%',
      clipPath: 'polygon(0 0, 100% 0, 100% 84%, 84% 84%, 84% 100%, 0 100%)',
      transform: `scale(${right ? 1 : -1}, ${bottom ? -1 : 1})`,
    }} />
  );
  return <>{corner(true, false)}{corner(false, false)}{corner(true, true)}{corner(false, true)}</>;
}

function PersonAvatar({ person, size = 56 }) {
  const url = person.avatar_url || person.avatarUrl;
  const src = url ? (url.startsWith('http') ? url : `${API_ORIGIN}${url}`) : null;
  const c = genderColors(person.gender);

  // Default avatar by gender
  const isFemale = person.gender === 'female' || person.gender === 1;
  const defaultSrc = isFemale ? '/women.jpg' : '/man.jpg';

  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      border: `3px solid ${c.border}`,
      overflow: 'hidden',
      boxShadow: '0 2px 8px rgba(0,0,0,0.08)'
    }}>
      <img
        src={src || defaultSrc}
        alt=""
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        onError={(e) => { e.currentTarget.src = defaultSrc; }}
      />
    </div>
  );
}

function PersonCard({ person, isSelected, onSelect, searchTerm, minimal, isHighlightedNode, settings }) {
  const name = person.full_name || person.fullName || '(Chưa rõ)';
  const c = genderColors(person.gender);
  const isDeceased = person.isAlive === false || person.is_deceased;
  const generation = Number(person.generation ?? person.generationLevel ?? 1);
  const firstGeneration = generation <= 1;
  const showAvatar = settings.nodes.showAvatar && (!firstGeneration || settings.nodes.firstGenerationShowAvatar);
  const avatarPosition = firstGeneration ? settings.nodes.firstGenerationAvatarPosition : settings.nodes.avatarPosition;
  // Tên dọc: mỗi chữ của tên một dòng -> thẻ hẹp, tiết kiệm chiều ngang (ảnh luôn ở trên / dưới)
  // Tên dọc áp dụng cả ở chế độ tối giản (chỉ hiện tên)
  const vertical = (firstGeneration ? settings.nodes.firstGenerationNameLayout : settings.nodes.nameLayout) === 'vertical';
  const sideAvatar = !vertical && (avatarPosition === 'left' || avatarPosition === 'right');
  const cardDirection = minimal || !sideAvatar ? 'column' : 'row';
  const avatarOrder = avatarPosition === 'bottom' || (!vertical && avatarPosition === 'right') ? 1 : 0;
  const birthYear = person.birth_year || person.birthYear;
  const deathYear = person.death_year || person.deathYear;
  const years = [birthYear, deathYear].filter(Boolean).join(' – ');
  const subFontSize = Math.max(9, settings.nodes.fontSize - 2);
  const male = person.gender === 'male' || person.gender === 0;
  const female = person.gender === 'female' || person.gender === 1;
  const background = isSelected ? '#FEF3ED' : (isHighlightedNode ? '#FEFCE8' : (male ? settings.nodes.maleBackground : female ? settings.nodes.femaleBackground : '#FFFFFF'));
  const borderColor = male ? settings.nodes.maleBorder : female ? settings.nodes.femaleBorder : c.border;
  const frameColor = mixHex(isSelected ? '#B84D20' : borderColor, '#5B2C1A', 0.55);
  const nameLine = settings.nodes.fontSize * 1.2;
  const verticalHeight = vertical
    ? Math.ceil((minimal ? 0 : (showAvatar ? 44 + 6 : 0)) + nameLine * 4 + (settings.nodes.showGeneration ? subFontSize * 1.3 + 3 : 0) + (settings.nodes.showYears ? subFontSize * 1.3 : 0))
    : undefined;
  const highlight = (searchTerm && name.toLowerCase().includes(searchTerm.toLowerCase())) || isHighlightedNode;

  return (
    <div
      onClick={() => onSelect(person)}
      data-member-id={String(person.id)}
      className="ft-person-card"
      style={{
        display: 'flex', flexDirection: cardDirection, alignItems: 'center', justifyContent: 'center', gap: minimal ? 2 : vertical ? 6 : 8,
        padding: minimal ? (vertical ? '18px 10px' : '18px 16px') : vertical ? '16px 11px 14px' : '16px 18px 14px',
        borderRadius: 3,
        background,
        border: `2px solid ${highlight && !isSelected ? '#F59E0B' : frameColor}`,
        cursor: 'pointer',
        boxShadow: isSelected
          ? '0 4px 16px rgba(184,77,32,0.22)'
          : (isHighlightedNode ? '0 0 0 4px #FDE68A' : '0 2px 10px rgba(43,33,27,0.07)'),
        transition: 'all 0.18s ease',
        width: vertical ? (minimal ? 66 : 84) : 'max-content',
        // Thẻ dọc: chiều cao cố định đủ chỗ cho tên 4 chữ để mọi thẻ bằng nhau
        height: vertical ? verticalHeight : undefined,
        minWidth: vertical ? undefined : (minimal ? 90 : sideAvatar ? 150 : 110),
        boxSizing: 'content-box',
        opacity: isDeceased ? 0.72 : 1,
        position: 'relative', flexShrink: 0,
        userSelect: 'none',
        fontFamily: settings.nodes.fontFamily,
      }}
    >
      <OrnateFrame color={frameColor} />
      {firstGeneration && <CardCorners />}
      {!minimal && showAvatar && <div style={{ order: avatarOrder, flexShrink: 0, position: 'relative' }}><PersonAvatar person={person} size={vertical ? 44 : 54} /></div>}
      <div style={{ minWidth: 0, width: '100%', textAlign: 'center', order: avatarOrder === 1 ? 0 : 1, position: 'relative' }}>
        <div style={{
          fontSize: settings.nodes.fontSize, fontWeight: 700, color: '#2B211B',
          textAlign: 'center', lineHeight: vertical ? 1.2 : 1.3, wordBreak: 'break-word', whiteSpace: vertical ? undefined : 'nowrap',
        }}>
          {vertical ? name.split(/\s+/).map((word, index) => <div key={index}>{word}</div>) : name}
        </div>
        {settings.nodes.showGeneration && <div style={{ fontSize: subFontSize, color: '#756A61', marginTop: vertical ? 3 : 0 }}>Đời {generation}</div>}
        {settings.nodes.showYears && years && <div style={{ fontSize: subFontSize, color: '#756A61', whiteSpace: 'nowrap' }}>{years}</div>}
      </div>
    </div>
  );
}

// Couple wrapper — bọc vợ chồng trong 1 thẻ chung để nhánh cây nối vào chính giữa
function FamilyUnit({ person, spouses, isSelected, selectedId, onSelect, searchTerm, minimal, ctx }) {
  const hasCouples = spouses.length > 0;

  return (
    <div style={{
      display: 'inline-flex', alignItems: 'stretch',
      background: 'transparent',
      border: hasCouples ? '1.5px dashed #E7DED4' : 'none',
      borderRadius: hasCouples ? 8 : 0,
      padding: hasCouples ? '3px 4px' : 0,
      gap: 0,
    }}>
      <PersonCard person={person} isSelected={isSelected} onSelect={onSelect} searchTerm={searchTerm} minimal={minimal} settings={ctx.settings} isHighlightedNode={ctx?.highlightNodes?.includes(String(person.id))} />
      {spouses.map((sp, idx) => (
        <div key={sp.person.id ?? idx} style={{ display: 'flex', alignItems: 'stretch' }}>
          {/* Kết nối vợ chồng */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', alignSelf: 'center', padding: '0 2px' }}>
            <div style={{ width: 1, height: minimal ? 10 : 20, background: ctx.settings.canvas.connectorColor }} />
            <svg role="img" aria-label="Vợ chồng" width="16" height="16" viewBox="0 0 16 16" style={{ display: 'block', flex: '0 0 16px', width: 16, height: 16 }}>
              <circle cx="8" cy="8" r="6.5" fill="none" stroke="rgb(237 217 15)" strokeWidth="3" />
              <circle cx="8" cy="8" r="5" fill="none" stroke="rgba(255,246,190,0.8)" strokeWidth="1" />
            </svg>
            <div style={{ width: 1, height: minimal ? 10 : 20, background: ctx.settings.canvas.connectorColor }} />
          </div>
          <PersonCard person={sp.person} isSelected={selectedId === sp.person.id || selectedId === String(sp.person.id)} onSelect={onSelect} searchTerm={searchTerm} minimal={minimal} settings={ctx.settings} isHighlightedNode={ctx?.highlightNodes?.includes(String(sp.person.id))} />
        </div>
      ))}
    </div>
  );
}

const generationOf = (person) => Number(person.generation ?? person.generationLevel ?? 1);

// Xem riêng 1 đời: xếp toàn bộ thành viên của đời đó thành một hàng cách đều, không vẽ đường nối.
// order: thứ tự duyệt cây (cha mẹ trước) để anh em và gia đình cùng nhánh đứng cạnh nhau.
export const GenerationRow = memo(function GenerationRow({ generation, members, order, ctx }) {
  const { personsMap, adj, filters, selectedId, onSelect, searchTerm } = ctx;
  const isMale = person => person.gender === 'male' || person.gender === 0;
  const isFemale = person => person.gender === 'female' || person.gender === 1;
  const allowed = person => generationOf(person) === generation
    && !(filters.hideMale && isMale(person)) && !(filters.hideFemale && isFemale(person))
    && !(filters.hideInLaw && (person.isInLaw || person.is_in_law))
    && !(filters.hideAdopted && adj.adoptedChildIds.has(String(person.id)));

  const rank = person => order.get(String(person.id)) ?? Number.MAX_SAFE_INTEGER;
  const people = members.filter(allowed)
    // Người của dòng họ đứng trước, dâu / rể chỉ làm bạn đời đi kèm
    .sort((a, b) => (Number(!!(a.isInLaw || a.is_in_law)) - Number(!!(b.isInLaw || b.is_in_law))) || rank(a) - rank(b));

  const used = new Set();
  const units = [];
  for (const person of people) {
    if (used.has(String(person.id))) continue;
    used.add(String(person.id));
    const spouses = (filters.hideInLaw ? [] : adj.spousesByPersonId.get(String(person.id)) || [])
      .map(item => ({ person: personsMap.get(String(item.spouseId)) }))
      .filter(item => item.person && allowed(item.person) && !used.has(String(item.person.id)));
    spouses.forEach(item => used.add(String(item.person.id)));
    units.push({ person, spouses });
  }

  return (
    <div className="ft-generation-row" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 14 }}>
      {units.map(({ person, spouses }) => (
        <FamilyUnit
          key={person.id}
          person={person}
          spouses={spouses}
          isSelected={selectedId === person.id || selectedId === String(person.id)}
          selectedId={selectedId}
          onSelect={onSelect}
          searchTerm={searchTerm}
          minimal={filters.minimalView}
          ctx={ctx}
        />
      ))}
    </div>
  );
});

export const FamilyNode = memo(function FamilyNode({ personId, level, ctx }) {
  const { personsMap, adj, filters, selectedId, onSelect, searchTerm } = ctx;
  const person = personsMap.get(String(personId));
  if (!person) return null;

  const { spousesByPersonId, childrenByPersonId } = adj;
  const rawSpouses = spousesByPersonId.get(String(personId)) || [];
  const spouseNodes = (filters.hideInLaw ? [] : rawSpouses)
    .map(s => ({ person: personsMap.get(String(s.spouseId)), note: s.note }))
    .filter(s => {
      if (!s.person) return false;
      if (filters.hideMale && (s.person.gender === 'male' || s.person.gender === 0)) return false;
      if (filters.hideFemale && (s.person.gender === 'female' || s.person.gender === 1)) return false;
      return true;
    });

  const selfChildIds = (childrenByPersonId.get(String(personId)) || []).map(c => String(c));
  const uniqueChildIds = [...new Set(selfChildIds)];
  const generation = Number(person.generation ?? person.generationLevel ?? 1);

  const visibleChildren = uniqueChildIds.filter(childId => {
    const child = personsMap.get(childId);
    if (!child) return false;
    if (filters.maxGeneration) {
      const gen = child.generation || child.generationLevel || 1;
      if (gen > filters.maxGeneration) return false;
    }
    if (filters.hideAdopted && adj.adoptedChildIds.has(childId)) return false;
    if (filters.hideInLaw && (child.isInLaw || child.is_in_law)) return false;
    if (filters.hideMale && (child.gender === 'male' || child.gender === 0)) return false;
    if (filters.hideFemale && (child.gender === 'female' || child.gender === 1)) return false;
    return true;
  });

  const hasChildren = visibleChildren.length > 0;
  const isMale = person.gender === 'male' || person.gender === 0;
  const isFemale = person.gender === 'female' || person.gender === 1;
  const visibleByGender = !(filters.hideMale && isMale) && !(filters.hideFemale && isFemale);
  const visibleByRelation = !(filters.hideInLaw && (person.isInLaw || person.is_in_law));
  const showCurrent = (!filters.minGeneration || generation >= filters.minGeneration) && visibleByGender && visibleByRelation;

  return (
    <div className="ft-node-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

      {/* Person + spouses in shared wrapper */}
      {showCurrent && <FamilyUnit
        person={person}
        spouses={spouseNodes}
        isSelected={selectedId === person.id || selectedId === String(person.id)}
        selectedId={selectedId}
        onSelect={onSelect}
        searchTerm={searchTerm}
        minimal={filters.minimalView}
        ctx={ctx}
      />}

      {/* Đường nối dọc từ cha mẹ xuống hàng con */}
      {hasChildren && showCurrent && (
        <div style={{ width: 2, height: 30, borderLeft: `2px ${ctx.settings.canvas.connectorStyle} ${ctx.settings.canvas.connectorColor}` }} />
      )}

      {/* Children row */}
      {hasChildren && (
        <div style={{ display: 'flex', justifyContent: 'center', position: 'relative' }}>
          {visibleChildren.map((childId, index) => (
            <div key={childId} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              position: 'relative', padding: '0 7px', paddingTop: 30
            }}>
              {/* Horizontal connector */}
              {visibleChildren.length === 1 ? (
                <div style={{ position: 'absolute', top: 0, left: '50%', width: 2, height: 30, background: ctx.settings.canvas.connectorColor, borderLeft: `2px ${ctx.settings.canvas.connectorStyle} ${ctx.settings.canvas.connectorColor}`, transform: 'translateX(-50%)' }} />
              ) : index === 0 ? (
                <div style={{ position: 'absolute', top: 0, left: '50%', width: '50%', height: 30, borderTop: `2px ${ctx.settings.canvas.connectorStyle} ${ctx.settings.canvas.connectorColor}`, borderLeft: `2px ${ctx.settings.canvas.connectorStyle} ${ctx.settings.canvas.connectorColor}`, borderTopLeftRadius: 16 }} />
              ) : index === visibleChildren.length - 1 ? (
                <div style={{ position: 'absolute', top: 0, left: 0, width: '50%', height: 30, borderTop: `2px ${ctx.settings.canvas.connectorStyle} ${ctx.settings.canvas.connectorColor}`, borderRight: `2px ${ctx.settings.canvas.connectorStyle} ${ctx.settings.canvas.connectorColor}`, borderTopRightRadius: 16 }} />
              ) : (
                <>
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, borderTop: `2px ${ctx.settings.canvas.connectorStyle} ${ctx.settings.canvas.connectorColor}` }} />
                  <div style={{ position: 'absolute', top: 0, left: '50%', width: 2, height: 30, borderLeft: `2px ${ctx.settings.canvas.connectorStyle} ${ctx.settings.canvas.connectorColor}`, transform: 'translateX(-50%)' }} />
                </>
              )}
              <FamilyNode personId={childId} level={level + 1} ctx={ctx} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
