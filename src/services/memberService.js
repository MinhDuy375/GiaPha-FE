import api from './api';

const memberService = {
  // Lấy dữ liệu đầy đủ để render cây gia phả
  getTreeData: async () => {
    const res = await api.get('/member/tree-data');
    return res.data;
  },

  // Danh sách phân trang cho trang xây dựng phả hệ (params: page, pageSize, search, gender, status, focusId)
  getBuilderList: async (params) => {
    const res = await api.get('/member/builder-list', { params });
    return res.data;
  },

  // Hồ sơ một thành viên cùng cha mẹ, vợ/chồng, con cái và quan hệ trực tiếp
  getBuilderFocus: async (id) => {
    const res = await api.get(`/member/builder-focus/${id}`);
    return res.data;
  },

  getBuilderData: async () => {
    const res = await api.get('/member/builder-data');
    return res.data;
  },

  // Số liệu tổng hợp cho trang chủ (mọi thành viên dòng họ đều xem được)
  getDashboardSummary: async () => {
    const res = await api.get('/member/dashboard-summary');
    return res.data;
  },

  // Dữ liệu cho màn Thống kê dòng họ (thành viên + quan hệ cha mẹ - con, vợ chồng)
  getStatistics: async () => {
    const res = await api.get('/member/statistics');
    return res.data;
  },

  // Lấy danh sách thành viên
  getMembers: async () => {
    const res = await api.get('/member');
    return res.data;
  },

  // Tạo thành viên mới
  createMember: async (data) => {
    const res = await api.post('/member', data);
    return res.data;
  },

  // Cập nhật thành viên
  updateMember: async (id, data) => {
    const res = await api.put(`/member/${id}`, data);
    return res.data;
  },

  uploadAvatar: async (id, file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post(`/member/${id}/avatar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },

  // Xóa thành viên
  deleteMember: async (id) => {
    const res = await api.delete(`/member/${id}`);
    return res.data;
  },

  // Tính danh xưng giữa 2 người
  getKinship: async (fromId, toId) => {
    const res = await api.get('/member/kinship', { params: { fromId, toId } });
    return res.data;
  }
};

export default memberService;
