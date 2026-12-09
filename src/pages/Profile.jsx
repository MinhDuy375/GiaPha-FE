import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import userService from '../services/userService';
import authService from '../services/authService';
import { assetUrl } from '../services/api';
import { Alert, Badge, Button, Icon, Select, Tabs, TextField, ThemePicker, useFeedback } from '../components/ui';
import Navbar from '../components/Navbar';
import { PasswordTextField, PasswordStrength, PasswordMatchHint } from '../components/PasswordInputs';
import { PASSWORD_RULE_TEXT, validatePassword } from '../utils/passwordRules';
import { useMasterOptions } from '../utils/masterOptions';

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const EMPTY_PASSWORDS = { oldPassword: '', newPassword: '', confirmPassword: '' };

// Giá trị form lấy từ dữ liệu user (gender dạng chuỗi cho thẻ <select>)
const toProfileForm = (u) => ({
  fullName: u?.fullName || '',
  phoneNumber: u?.phoneNumber || '',
  gender: u?.gender === null || u?.gender === undefined ? '' : String(u.gender),
});


export default function Profile() {
  const { user, updateUser } = useAuth();
  const genderOptions = useMasterOptions('GENDER');
  const GENDER_OPTIONS = [{ value: '', label: 'Chưa chọn' }, ...genderOptions.map(option => ({ value: option.dataValue, label: option.name }))];
  const { role, currentTreeName } = useFamilyTree();
  const { toast, confirm } = useFeedback();
  const fileInputRef = useRef(null);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('profile');
  const [activeTreeCount, setActiveTreeCount] = useState(null);

  // Thông tin chung: savedProfile là giá trị đã lưu, profileForm là giá trị đang sửa
  const [savedProfile, setSavedProfile] = useState(() => toProfileForm(user));
  const [profileForm, setProfileForm] = useState(() => toProfileForm(user));
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);

  const profileDirty = profileForm.fullName.trim() !== savedProfile.fullName.trim()
    || profileForm.phoneNumber.trim() !== savedProfile.phoneNumber.trim()
    || profileForm.gender !== savedProfile.gender;
  const fullNameEmpty = !profileForm.fullName.trim();
  const passwordDirty = Object.values(passwords).some(Boolean);
  const passwordRuleError = passwords.newPassword ? validatePassword(passwords.newPassword) : null;
  const passwordMismatch = !!passwords.confirmPassword && passwords.newPassword !== passwords.confirmPassword;
  const canChangePassword = passwords.oldPassword && passwords.newPassword && passwords.confirmPassword
    && !passwordRuleError && !passwordMismatch;
  const hasUnsaved = activeTab === 'profile' ? profileDirty : passwordDirty;

  const showToast = (msg, type = 'success') => (type === 'error' ? toast.error(msg) : toast.success(msg));

  // Lấy hồ sơ mới nhất từ server (SĐT, giới tính, ảnh, số dòng họ)
  useEffect(() => {
    userService.getCurrentUser().then(profile => {
      setActiveTreeCount(profile.activeTreeCount ?? null);
      const next = toProfileForm(profile);
      setSavedProfile(next);
      setProfileForm(next);
      updateUser({ fullName: profile.fullName, phoneNumber: profile.phoneNumber, gender: profile.gender, avatarUrl: profile.avatarUrl });
    }).catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cảnh báo khi đóng / tải lại trang lúc đang nhập dở
  useEffect(() => {
    if (!hasUnsaved) return undefined;
    const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsaved]);

  const switchTab = async (tab) => {
    if (tab === activeTab) return;
    if (hasUnsaved && !(await confirm({ variant: 'warning', title: 'Bỏ thay đổi chưa lưu?', message: 'Chuyển tab sẽ bỏ các thay đổi bạn vừa nhập.', confirmText: 'Bỏ thay đổi', cancelText: 'Ở lại' }))) return;
    if (activeTab === 'profile') setProfileForm(savedProfile);
    else setPasswords(EMPTY_PASSWORDS);
    setActiveTab(tab);
    setError('');
  };

  const setProfileField = (field) => (e) => setProfileForm(f => ({ ...f, [field]: e.target.value }));
  const setPasswordField = (field) => (e) => setPasswords(p => ({ ...p, [field]: e.target.value }));

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (fullNameEmpty) return setError('Họ tên không được để trống.');
    if (!profileDirty) return;

    setSaving(true);
    setError('');
    try {
      const res = await userService.updateProfile({
        fullName: profileForm.fullName.trim(),
        phoneNumber: profileForm.phoneNumber.trim() || null,
        gender: profileForm.gender === '' ? null : Number(profileForm.gender),
      });
      const next = toProfileForm(res.user);
      setSavedProfile(next);
      setProfileForm(next);
      updateUser({ fullName: res.user.fullName, phoneNumber: res.user.phoneNumber, gender: res.user.gender });
      showToast('Cập nhật hồ sơ thành công.');
    } catch (err) {
      setError(err.response?.data?.message || 'Có lỗi xảy ra khi cập nhật.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordRuleError) return setError(passwordRuleError);
    if (passwordMismatch) return setError('Mật khẩu xác nhận không khớp.');

    setSaving(true);
    setError('');
    try {
      await authService.changePassword(passwords.oldPassword, passwords.newPassword);
      showToast('Đổi mật khẩu thành công! Bạn có thể dùng mật khẩu mới từ lần đăng nhập sau.');
      setPasswords(EMPTY_PASSWORDS);
    } catch (err) {
      setError(err.response?.data?.message || 'Đổi mật khẩu thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) return showToast('Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.', 'error');
    if (file.size > AVATAR_MAX_BYTES) return showToast('Ảnh tối đa 5MB.', 'error');

    setUploading(true);
    try {
      const res = await userService.uploadAvatar(file);
      updateUser({ avatarUrl: res.avatarUrl });
      showToast('Đã cập nhật ảnh đại diện.');
    } catch (err) {
      showToast(err.response?.data?.message || 'Tải ảnh thất bại.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const displayName = user?.fullName || user?.username || '';
  const avatarSrc = assetUrl(user?.avatarUrl);
  const isSystemAdmin = user?.systemRole === 'system_admin';

  return (
    <div className="page">
      <Navbar />

      <main className="page-content profile-page">

        <header className="profile-header">
          <div className="profile-avatar-wrap">
            <div className="profile-avatar">
              {avatarSrc
                ? <img src={avatarSrc} alt={`Ảnh đại diện của ${displayName}`} />
                : <span aria-hidden="true">{displayName.charAt(0).toUpperCase()}</span>}
              {uploading && <span className="profile-avatar-loading" aria-label="Đang tải ảnh..." />}
            </div>
            <button
              type="button"
              className="profile-avatar-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="Đổi ảnh đại diện (JPG, PNG, WEBP · tối đa 5MB)"
              aria-label="Đổi ảnh đại diện"
            >
              <Icon name="camera" size={16} />
            </button>
            <input ref={fileInputRef} type="file" accept={AVATAR_TYPES.join(',')} hidden onChange={handleAvatarChange} />
          </div>
          <div className="profile-header-info">
            <h1 className="profile-title">{displayName || 'Hồ sơ cá nhân'}</h1>
            <p className="profile-email">{user?.email}</p>
            <div className="profile-badges" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {isSystemAdmin && <Badge color="primary" variant="solid" icon={<Icon name="shield" />}>Quản trị viên hệ thống</Badge>}
              {role && currentTreeName && <Badge color="primary" shape="rounded">{role} · Dòng họ {currentTreeName}</Badge>}
              {activeTreeCount !== null && (
                <Badge color="neutral" shape="rounded">{activeTreeCount > 0 ? `Đang tham gia ${activeTreeCount} dòng họ` : 'Chưa tham gia dòng họ nào'}</Badge>
              )}
            </div>
          </div>
        </header>

        {error && <Alert variant="error" style={{ marginBottom: 16 }} onClose={() => setError('')}>{error}</Alert>}

        <Tabs
          value={activeTab}
          onChange={switchTab}
          aria-label="Thông tin cá nhân"
          items={[
            { value: 'profile', label: activeTab === 'profile' && profileDirty ? 'Thông tin cá nhân •' : 'Thông tin cá nhân', icon: <Icon name="user" /> },
            { value: 'password', label: 'Đổi mật khẩu', icon: <Icon name="lock" /> },
            { value: 'appearance', label: 'Giao diện', icon: <Icon name="palette" /> },
          ]}
        />

        <div className="profile-tab-panel" role="tabpanel" style={{ marginTop: 16 }}>
          {activeTab === 'appearance' ? (
            <div className="card profile-card">
              <h2 className="profile-card-title">Bảng màu giao diện</h2>
              <p className="profile-card-hint">Áp dụng ngay và được lưu theo tài khoản, dùng chung trên mọi thiết bị bạn đăng nhập.</p>
              <ThemePicker />
            </div>
          ) : activeTab === 'profile' ? (
            <div className="card profile-card">
              <h2 className="profile-card-title">Thông tin chung</h2>
              <form onSubmit={handleUpdateProfile} noValidate className="ui-stack">
                <TextField
                  label="Họ và tên hiển thị"
                  required
                  icon={<Icon name="user" />}
                  value={profileForm.fullName}
                  onChange={setProfileField('fullName')}
                  placeholder="Nhập họ và tên..."
                  maxLength={150}
                  error={fullNameEmpty ? 'Họ và tên không được để trống.' : undefined}
                />
                <div className="ui-form-grid">
                  <TextField label="Số điện thoại" type="tel" inputMode="tel" icon={<Icon name="phone" />} value={profileForm.phoneNumber} onChange={setProfileField('phoneNumber')} placeholder="VD: 0912 345 678" maxLength={20} autoComplete="tel" />
                  <Select label="Giới tính" clearable placeholder="Chưa chọn" options={GENDER_OPTIONS.filter(o => o.value !== '')} value={profileForm.gender} onChange={value => setProfileForm(f => ({ ...f, gender: value === '' || value == null ? '' : String(value) }))} />
                </div>
                <TextField label="Tên đăng nhập / Email" icon={<Icon name="mail" />} value={user?.username || user?.email || ''} disabled helperText="Tên đăng nhập không thể thay đổi." />
                <div className="profile-actions">
                  <Button type="submit" icon={<Icon name="save" />} loading={saving} disabled={!profileDirty || fullNameEmpty}>Lưu thay đổi</Button>
                  {profileDirty && <Button variant="text" color="neutral" onClick={() => { setProfileForm(savedProfile); setError(''); }} disabled={saving}>Hoàn tác</Button>}
                  {!profileDirty && !fullNameEmpty && <span className="ui-muted" style={{ fontSize: '.85rem' }}>Chưa có thay đổi nào.</span>}
                </div>
              </form>
            </div>
          ) : (
            <div className="card profile-card">
              <h2 className="profile-card-title">Đổi mật khẩu</h2>
              <form onSubmit={handleChangePassword} noValidate className="ui-stack">
                <PasswordTextField label="Mật khẩu hiện tại" required value={passwords.oldPassword} onChange={setPasswordField('oldPassword')} placeholder="Nhập mật khẩu hiện tại" autoComplete="current-password" />
                <div className="ui-form-grid">
                  <div>
                    <PasswordTextField label="Mật khẩu mới" required value={passwords.newPassword} onChange={setPasswordField('newPassword')} placeholder="Nhập mật khẩu mới" autoComplete="new-password" helperText={passwords.newPassword ? undefined : PASSWORD_RULE_TEXT} />
                    {passwords.newPassword && <PasswordStrength password={passwords.newPassword} />}
                  </div>
                  <div>
                    <PasswordTextField label="Xác nhận mật khẩu mới" required value={passwords.confirmPassword} onChange={setPasswordField('confirmPassword')} placeholder="Nhập lại mật khẩu mới" autoComplete="new-password" />
                    <PasswordMatchHint id="pw-match" password={passwords.newPassword} confirm={passwords.confirmPassword} />
                  </div>
                </div>
                <div className="profile-actions">
                  <Button type="submit" icon={<Icon name="lock" />} loading={saving} disabled={!canChangePassword}>Đổi mật khẩu</Button>
                  {passwordDirty && <Button variant="text" color="neutral" onClick={() => setPasswords(EMPTY_PASSWORDS)} disabled={saving}>Xóa nhập</Button>}
                </div>
              </form>
            </div>
          )}
        </div>

      </main>
    </div>
  );
}
