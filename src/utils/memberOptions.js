// Chuyển danh sách thành viên thành options cho <Select />.
// Mô tả "Đời N · 1920–1990" giúp phân biệt người trùng tên.
export const memberDescription = (member) => {
  if (!member) return '';
  const parts = [];
  if (member.generationLevel) parts.push(`Đời ${member.generationLevel}`);
  const born = member.birthYear || member.birthLunarYear;
  const died = member.deathYear || member.deathLunarYear;
  if (born || died) parts.push(`${born || '?'}${died ? `–${died}` : ''}`);
  if (member.isInLaw) parts.push('Dâu/rể');
  return parts.join(' · ');
};

export const toMemberOptions = (members = [], { exclude = [], disabled = [] } = {}) => {
  const excluded = new Set(exclude.filter(Boolean).map(String));
  const disabledSet = new Set(disabled.filter(Boolean).map(String));
  return members
    .filter(member => !excluded.has(String(member.id)))
    .map(member => ({
      value: member.id,
      label: member.fullName || 'Chưa đặt tên',
      description: memberDescription(member),
      disabled: disabledSet.has(String(member.id)),
    }));
};
