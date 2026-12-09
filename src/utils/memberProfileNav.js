// Mở trang hồ sơ thành viên và nhớ trang đang đứng để nút "Quay lại" mở lại đúng trang gần nhất.
// Dùng ngăn xếp trong sessionStorage để đi hồ sơ A -> B -> C rồi quay lại lần lượt C -> B -> A -> trang danh sách.
const STACK_KEY = 'memberProfileReturnStack';
const isProfilePath = path => /^\/members\/[^/]+$/.test(path);

const readStack = () => {
  try { return JSON.parse(sessionStorage.getItem(STACK_KEY)) || []; } catch { return []; }
};
const writeStack = stack => sessionStorage.setItem(STACK_KEY, JSON.stringify(stack.slice(-30)));

// options.edit: mở sẵn chế độ sửa thông tin. memberId = 'new' để mở trang thêm thành viên.
export function openMemberProfile(navigate, location, memberId, options = {}) {
  const from = `${location.pathname}${location.search || ''}`;
  if (location.pathname === `/members/${memberId}`) return;
  // Mở từ một trang thường (danh sách, phả hệ...) thì bắt đầu chuỗi mới.
  writeStack(isProfilePath(location.pathname) ? [...readStack(), from] : [from]);
  navigate(`/members/${memberId}${options.edit ? '?edit=1' : ''}`);
}

export function goBackFromProfile(navigate) {
  const stack = readStack();
  const target = stack.pop() || '/members';
  writeStack(stack);
  navigate(target);
}
