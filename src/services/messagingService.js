import api, { assetUrl } from './api';

// API phân hệ Nhắn tin nội bộ dòng họ (BE: MessagingController, api/messaging/*)
const messagingService = {
  getConversations: async () => (await api.get('/messaging/conversations')).data,
  getConversation: async (id) => (await api.get(`/messaging/conversations/${id}`)).data,
  getDetail: async (id) => (await api.get(`/messaging/conversations/${id}/detail`)).data,
  openDirect: async (userId) => (await api.post('/messaging/direct', { userId })).data,
  createGroup: async (data) => (await api.post('/messaging/groups', data)).data,
  updateConversation: async (id, data) => api.put(`/messaging/conversations/${id}`, data),
  addParticipants: async (id, userIds) => api.post(`/messaging/conversations/${id}/participants`, { userIds }),
  removeParticipant: async (id, userId) => api.delete(`/messaging/conversations/${id}/participants/${userId}`),
  setParticipantRole: async (id, userId, role) => api.put(`/messaging/conversations/${id}/participants/${userId}/role`, { role }),
  leave: async (id) => api.post(`/messaging/conversations/${id}/leave`),
  setMuted: async (id, muted) => api.put(`/messaging/conversations/${id}/mute`, { muted }),
  markRead: async (id, seq) => (await api.post(`/messaging/conversations/${id}/read`, { seq })).data,

  getMessages: async (id, params = {}) => (await api.get(`/messaging/conversations/${id}/messages`, { params })).data,
  sendMessage: async (id, { content, replyToMessageId, clientMessageId, isImportant, files = [] }) => {
    const form = new FormData();
    if (content) form.append('content', content);
    if (replyToMessageId) form.append('replyToMessageId', replyToMessageId);
    if (clientMessageId) form.append('clientMessageId', clientMessageId);
    if (isImportant) form.append('isImportant', 'true');
    files.forEach(file => form.append('files', file));
    return (await api.post(`/messaging/conversations/${id}/messages`, form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  search: async (id, q) => (await api.get(`/messaging/conversations/${id}/search`, { params: { q } })).data,
  getMedia: async (id, kind, offset = 0) => (await api.get(`/messaging/conversations/${id}/media`, { params: { kind, offset } })).data,
  recall: async (messageId) => (await api.post(`/messaging/messages/${messageId}/recall`)).data,
  remove: async (messageId) => (await api.post(`/messaging/messages/${messageId}/remove`)).data,
  hide: async (messageId) => api.post(`/messaging/messages/${messageId}/hide`),
  setPinned: async (messageId, pinned) => (await api.put(`/messaging/messages/${messageId}/pin`, { pinned })).data,

  getContacts: async () => (await api.get('/messaging/contacts')).data,
  getBranchSuggestions: async (memberId) => (await api.get(`/messaging/branch-suggestions/${memberId}`)).data,

  // Thông báo dùng chung (chuông) — đã có API, chưa nối vào NotificationBell
  getNotifications: async (limit = 30) => (await api.get('/notifications', { params: { limit } })).data,
  markNotificationRead: async (id) => api.put(`/notifications/${id}/read`),
  markAllNotificationsRead: async () => api.put('/notifications/read-all'),
};

// URL tệp đính kèm (đã có chữ ký từ BE) -> URL đầy đủ; download=true để tải về đúng tên tệp
export const attachmentUrl = (attachment, download = false) =>
  assetUrl(download ? `${attachment.url}&download=true` : attachment.url);

// Dòng xem trước tin nhắn trong danh sách hội thoại
export const previewText = (message) => {
  if (!message) return '';
  if (message.recalledAt) return 'Tin nhắn đã được thu hồi';
  if (message.removedAt) return 'Tin nhắn đã bị quản trị viên gỡ';
  if (message.content) return message.content.replace(/\s+/g, ' ').slice(0, 120);
  if (message.attachments?.some(a => a.kind === 'image')) return '[Hình ảnh]';
  if (message.attachments?.length) return '[Tệp đính kèm]';
  return '';
};

export const RECALL_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_FILES = 10;
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
export const MAX_DOCUMENT_SIZE = 20 * 1024 * 1024;
export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
export const DOCUMENT_EXTENSIONS = ['.pdf', '.docx', '.xlsx'];
export const ACCEPT_ATTRIBUTE = [...IMAGE_EXTENSIONS, ...DOCUMENT_EXTENSIONS].join(',');

export const messageErrorText = (error, fallback = 'Có lỗi xảy ra, vui lòng thử lại.') =>
  error?.response?.data?.message || (typeof error?.response?.data === 'string' ? error.response.data : null) || fallback;

export default messagingService;
