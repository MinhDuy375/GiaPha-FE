import api from './api';

const toFormData = document => {
  const data = new FormData();
  data.append('title', document.title);
  data.append('description', document.description || '');
  data.append('externalUrl', document.externalUrl || '');
  data.append('isPublic', document.isPublic ? 'true' : 'false');
  data.append('removeFile', document.removeFile ? 'true' : 'false');
  if (document.file) data.append('file', document.file);
  return data;
};

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

const familyDocumentService = {
  getDocuments: async () => (await api.get('/family-documents')).data,
  create: async (document, onUploadProgress) => (await api.post('/family-documents', toFormData(document), { ...multipart, onUploadProgress })).data,
  update: async (id, document, onUploadProgress) => api.put(`/family-documents/${id}`, toFormData(document), { ...multipart, onUploadProgress }),
  remove: async id => api.delete(`/family-documents/${id}`),
  // File tư liệu chỉ lấy được qua API (kèm token) -> trả về Blob để xem / tải.
  getFile: async (id, inline = false) => (await api.get(`/family-documents/${id}/file`, { params: { inline }, responseType: 'blob' })).data,
};

export default familyDocumentService;
