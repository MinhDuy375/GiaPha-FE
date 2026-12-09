// Quy tắc mật khẩu chung toàn hệ thống.
// BE kiểm tra cùng quy tắc tại LacVietGenealogy.API/Services/PasswordPolicy.cs.
export const PASSWORD_MIN_LENGTH = 8;

export const PASSWORD_RULE_TEXT = `Tối thiểu ${PASSWORD_MIN_LENGTH} ký tự; nên kết hợp chữ hoa và chữ số.`;

// Bắt buộc: độ dài. Chữ hoa / chữ số chỉ dùng để chấm độ mạnh.
export function getPasswordChecks(password = '') {
  return [
    { key: 'length', label: `Ít nhất ${PASSWORD_MIN_LENGTH} ký tự`, ok: password.length >= PASSWORD_MIN_LENGTH },
    { key: 'upper', label: 'Có chữ hoa', ok: /[A-ZÀ-Ỹ]/.test(password) },
    { key: 'digit', label: 'Có chữ số', ok: /[0-9]/.test(password) },
  ];
}

export function validatePassword(password = '') {
  if (password.length < PASSWORD_MIN_LENGTH) return `Mật khẩu phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự.`;
  return null;
}
