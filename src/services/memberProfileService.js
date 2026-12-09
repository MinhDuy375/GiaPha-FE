import api from './api';

const base = id => `/member-profiles/${id}`;

const memberProfileService = {
  getProfile: async id => (await api.get(base(id))).data,
  updateNames: async (id, data) => api.put(`${base(id)}/names`, data),
  updateContact: async (id, data) => api.put(`${base(id)}/contact`, data),
  updateNotes: async (id, data) => api.put(`${base(id)}/notes`, data),
  createCareer: async (id, data) => (await api.post(`${base(id)}/careers`, data)).data,
  updateCareer: async (id, careerId, data) => api.put(`${base(id)}/careers/${careerId}`, data),
  deleteCareer: async (id, careerId) => api.delete(`${base(id)}/careers/${careerId}`),
};

export default memberProfileService;
