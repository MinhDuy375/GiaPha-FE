import api from './api';

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };
// Bỏ tham số rỗng để không gửi ?fundId=&from= lên máy chủ.
const clean = params => Object.fromEntries(Object.entries(params || {}).filter(([, value]) => value !== '' && value !== null && value !== undefined));

const financeService = {
  // Dữ liệu chọn trong form (quỹ, danh mục, thành viên, sự kiện, nhà thờ, mộ phần, đợt thu, mốc khóa sổ)
  getLookups: async () => (await api.get('/finance/lookups')).data,

  // Quỹ
  getFunds: async () => (await api.get('/finance/funds')).data,
  createFund: async fund => (await api.post('/finance/funds', fund)).data,
  updateFund: async (id, fund) => api.put(`/finance/funds/${id}`, fund),
  deleteFund: async id => api.delete(`/finance/funds/${id}`),
  reconcileFund: async id => (await api.post(`/finance/funds/${id}/reconcile`)).data,

  // Phiếu thu / chi
  getTransactions: async params => (await api.get('/finance/transactions', { params: clean(params) })).data,
  getTransaction: async id => (await api.get(`/finance/transactions/${id}`)).data,
  createTransaction: async input => (await api.post('/finance/transactions', input)).data,
  updateTransaction: async (id, input) => (await api.put(`/finance/transactions/${id}`, input)).data,
  submitTransaction: async id => (await api.post(`/finance/transactions/${id}/submit`)).data,
  approveTransaction: async id => (await api.post(`/finance/transactions/${id}/approve`)).data,
  rejectTransaction: async (id, reason) => (await api.post(`/finance/transactions/${id}/reject`, { reason })).data,
  cancelTransaction: async (id, reason) => (await api.post(`/finance/transactions/${id}/cancel`, { reason })).data,
  deleteTransaction: async id => api.delete(`/finance/transactions/${id}`),
  uploadAttachments: async (id, files) => {
    const data = new FormData();
    files.forEach(file => data.append('files', file));
    return api.post(`/finance/transactions/${id}/attachments`, data, multipart);
  },
  getAttachment: async (id, inline = true) => (await api.get(`/finance/attachments/${id}/file`, { params: { inline }, responseType: 'blob' })).data,
  deleteAttachment: async id => api.delete(`/finance/attachments/${id}`),

  // Đợt thu
  getCampaigns: async () => (await api.get('/finance/campaigns')).data,
  getCampaign: async id => (await api.get(`/finance/campaigns/${id}`)).data,
  previewCampaign: async params => (await api.get('/finance/campaigns/preview', { params: clean(params) })).data,
  createCampaign: async input => (await api.post('/finance/campaigns', input)).data,
  updateCampaign: async (id, input) => api.put(`/finance/campaigns/${id}`, input),
  deleteCampaign: async id => api.delete(`/finance/campaigns/${id}`),
  closeCampaign: async id => api.post(`/finance/campaigns/${id}/close`),
  reopenCampaign: async id => api.post(`/finance/campaigns/${id}/reopen`),
  generatePledges: async id => (await api.post(`/finance/campaigns/${id}/generate`)).data,
  addPledges: async (id, memberIds, expectedAmount) => (await api.post(`/finance/campaigns/${id}/pledges`, { memberIds, expectedAmount })).data,
  updatePledge: async (id, pledgeId, input) => api.put(`/finance/campaigns/${id}/pledges/${pledgeId}`, input),
  deletePledge: async (id, pledgeId) => api.delete(`/finance/campaigns/${id}/pledges/${pledgeId}`),
  getPledgePayments: async (id, pledgeId) => (await api.get(`/finance/campaigns/${id}/pledges/${pledgeId}/payments`)).data,
  recordPayment: async (id, pledgeId, input) => (await api.post(`/finance/campaigns/${id}/pledges/${pledgeId}/payments`, input)).data,

  // Báo cáo & khóa sổ
  getLedger: async params => (await api.get('/finance/ledger', { params: clean(params) })).data,
  getSummary: async params => (await api.get('/finance/summary', { params: clean(params) })).data,
  getHonorBoard: async params => (await api.get('/finance/honor-board', { params: clean(params) })).data,
  getPeriods: async () => (await api.get('/finance/periods')).data,
  closePeriod: async (closeDate, note) => (await api.post('/finance/periods', { closeDate, note })).data,
  reopenPeriod: async (id, reason) => api.post(`/finance/periods/${id}/reopen`, { reason }),
};

export default financeService;
