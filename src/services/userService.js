import api from './api';

const userService = {
  // Lấy thông tin cá nhân hiện tại
  getCurrentUser: async () => {
    const res = await api.get('/user/me');
    return res.data;
  },

  // Cập nhật thông tin cá nhân: { fullName, phoneNumber, gender }
  updateProfile: async (data) => {
    const res = await api.put('/user/me', data);
    return res.data;
  },

  // Lưu tùy chọn giao diện của tài khoản: { theme }
  updatePreferences: async (data) => {
    const res = await api.put('/user/me/preferences', data);
    return res.data;
  },

  // Tải ảnh đại diện tài khoản
  uploadAvatar: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/user/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },

  // Lấy danh sách người dùng trong dòng họ hiện tại
  getUsers: async () => {
    const res = await api.get('/user');
    return res.data;
  },

  // Đổi nhóm quyền (theo membershipId)
  updateUserRole: async (membershipId, roleGroupId) => {
    const res = await api.put(`/user/${membershipId}/role`, { roleGroupId });
    return res.data;
  },

  // Kích hoạt / Khóa tài khoản (theo userId)
  updateUserStatus: async (userId, isActive) => {
    const res = await api.put(`/user/${userId}/status`, { isActive });
    return res.data;
  },

  // Xóa người dùng khỏi dòng họ (theo membershipId)
  removeUser: async (membershipId) => {
    const res = await api.delete(`/user/${membershipId}`);
    return res.data;
  },
};

export default userService;
