import api from './api';

const galleryService = {
    getImages: async () => (await api.get('/gallery')).data,
    getQuota: async () => (await api.get('/gallery/quota')).data,
    upload: async data => (await api.post('/gallery', data, { headers: { 'Content-Type': 'multipart/form-data' } })).data,
    delete: async id => (await api.delete(`/gallery/${id}`)).data,
    // Bộ ảnh do người dùng tạo
    getAlbums: async () => (await api.get('/gallery/albums')).data,
    createAlbum: async data => (await api.post('/gallery/albums', data)).data,
    updateAlbum: async (id, data) => (await api.put(`/gallery/albums/${id}`, data)).data,
    deleteAlbum: async id => (await api.delete(`/gallery/albums/${id}`)).data,
    /** Chuyển ảnh vào bộ ảnh; albumId = null để đưa ra thành ảnh lẻ. */
    moveImages: async (imageIds, albumId) => (await api.post('/gallery/move', { imageIds, albumId: albumId || null })).data,
};

export default galleryService;
