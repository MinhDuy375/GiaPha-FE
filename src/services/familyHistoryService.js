import api from './api';

const familyHistoryService = {
  // Danh sách nhẹ (có thể lọc theo từ khóa) và chi tiết đầy đủ của một sự kiện
  getEntries: async search => (await api.get('/family-history', { params: search ? { search } : undefined })).data,
  getEntry: async id => (await api.get(`/family-history/${id}`)).data,
  create: async entry => (await api.post('/family-history', entry)).data,
  update: async (id, entry) => api.put(`/family-history/${id}`, entry),
  remove: async id => api.delete(`/family-history/${id}`),
  uploadImage: async (id, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return (await api.post(`/family-history/${id}/images`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  removeImage: async (id, imageId) => api.delete(`/family-history/${id}/images/${imageId}`),
};

export default familyHistoryService;
