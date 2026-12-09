// Dựng quan hệ cha mẹ - con / vợ chồng và tìm gốc cây (dùng cho RecursiveTree và khung xem trước)
export function buildTreeAdj(members, relationships) {
  const spousesByPersonId = new Map();
  const childrenByPersonId = new Map();
  const parentsByPersonId = new Map();
  const adoptedChildIds = new Set();
  const seenMarriage = new Set();

  for (const rel of relationships || []) {
    if (!rel?.person_a || !rel?.person_b) continue;

    if (rel.type === 'marriage') {
      const key = [rel.person_a, rel.person_b].sort().join('|');
      if (seenMarriage.has(key)) continue;
      seenMarriage.add(key);
      if (!spousesByPersonId.has(String(rel.person_a))) spousesByPersonId.set(String(rel.person_a), []);
      if (!spousesByPersonId.has(String(rel.person_b))) spousesByPersonId.set(String(rel.person_b), []);
      spousesByPersonId.get(String(rel.person_a)).push({ spouseId: rel.person_b, note: rel.note });
      spousesByPersonId.get(String(rel.person_b)).push({ spouseId: rel.person_a, note: rel.note });
    }

    const isParentChild = rel.type === 'parent' || rel.type === 'biological_child' || rel.type === 'adopted_child';
    if (isParentChild) {
      if (!childrenByPersonId.has(String(rel.person_a))) childrenByPersonId.set(String(rel.person_a), []);
      childrenByPersonId.get(String(rel.person_a)).push(String(rel.person_b));
      if (rel.type === 'adopted_child') adoptedChildIds.add(String(rel.person_b));
      if (!parentsByPersonId.has(String(rel.person_b))) parentsByPersonId.set(String(rel.person_b), []);
      parentsByPersonId.get(String(rel.person_b)).push(String(rel.person_a));
    }
  }
  return { spousesByPersonId, childrenByPersonId, parentsByPersonId, adoptedChildIds };
}

export function findRoots(members, adj) {
  const { parentsByPersonId, childrenByPersonId, spousesByPersonId } = adj;

  // People with no parents
  const noParentIds = new Set(
    members.filter(m => (parentsByPersonId.get(String(m.id)) || []).length === 0).map(m => String(m.id))
  );

  const excludedFromRoot = new Set();

  // Rule 1: If person X has no parents, but is married to person Y who HAS parents
  //         → X is "married-in" and should NOT be a root (they appear inside Y's node)
  for (const id of noParentIds) {
    const spouses = spousesByPersonId.get(id) || [];
    for (const s of spouses) {
      const spouseId = String(s.spouseId);
      if (!noParentIds.has(spouseId)) {
        excludedFromRoot.add(id);
        break;
      }
    }
  }

  // Rule 2: For couples where BOTH have no parents → pick one as primary by children count or lower ID
  const seenPairs = new Set();
  for (const id of noParentIds) {
    if (excludedFromRoot.has(id)) continue;
    const spouses = spousesByPersonId.get(id) || [];
    for (const s of spouses) {
      const spouseId = String(s.spouseId);
      if (!noParentIds.has(spouseId) || excludedFromRoot.has(spouseId)) continue;
      const pairKey = [id, spouseId].sort().join('|');
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);
      const aChildren = (childrenByPersonId.get(id) || []).length;
      const bChildren = (childrenByPersonId.get(spouseId) || []).length;
      let secondary;
      if (aChildren > bChildren) secondary = spouseId;
      else if (bChildren > aChildren) secondary = id;
      else secondary = Number(id) <= Number(spouseId) ? spouseId : id;
      excludedFromRoot.add(secondary);
    }
  }

  const roots = members.filter(m => {
    const id = String(m.id);
    return noParentIds.has(id) && !excludedFromRoot.has(id);
  });

  if (roots.length === 0 && members.length > 0) return members.slice(0, 1);
  return roots;
}
