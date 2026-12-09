import api from './api';

const deceasedProfileService = {
  getProfiles: async () => (await api.get('/deceased-profiles')).data,
  getAvailableMembers: async () => (await api.get('/deceased-profiles/available-members')).data,
  getFamilyMembers: async () => (await api.get('/deceased-profiles/family-members')).data,
  getProfile: async id => (await api.get(`/deceased-profiles/${id}`)).data,
  createProfile: async profile => (await api.post('/deceased-profiles', profile)).data,
  updateProfile: async (id, profile) => (await api.put(`/deceased-profiles/${id}`, profile)).data,
  deleteProfile: async id => api.delete(`/deceased-profiles/${id}`),
  uploadImage: async (id, file, caption) => {
    const formData = new FormData();
    formData.append('file', file);
    if (caption) formData.append('caption', caption);
    return (await api.post(`/deceased-profiles/${id}/images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })).data;
  },
  deleteImage: async (id, imageId) => api.delete(`/deceased-profiles/${id}/images/${imageId}`),
  uploadAvatar: async (id, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return (await api.post(`/deceased-profiles/${id}/avatar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })).data;
  },
};

export default deceasedProfileService;
