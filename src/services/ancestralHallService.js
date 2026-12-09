import api from './api';

const ancestralHallService = {
  getHalls: async () => (await api.get('/ancestral-halls')).data,
  getHall: async id => (await api.get(`/ancestral-halls/${id}`)).data,
  getMembers: async () => (await api.get('/ancestral-halls/members')).data,
  createHall: async hall => (await api.post('/ancestral-halls', hall)).data,
  updateHall: async (id, hall) => api.put(`/ancestral-halls/${id}`, hall),
  deleteHall: async id => api.delete(`/ancestral-halls/${id}`),
  createHistory: async (id, history) => (await api.post(`/ancestral-halls/${id}/history`, history)).data,
  updateHistory: async (id, historyId, history) => api.put(`/ancestral-halls/${id}/history/${historyId}`, history),
  deleteHistory: async (id, historyId) => api.delete(`/ancestral-halls/${id}/history/${historyId}`),
  uploadImage: async (id, file, caption) => {
    const data = new FormData();
    data.append('file', file);
    if (caption) data.append('caption', caption);
    return (await api.post(`/ancestral-halls/${id}/images`, data, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  deleteImage: async (id, imageId) => api.delete(`/ancestral-halls/${id}/images/${imageId}`),
};

export default ancestralHallService;
