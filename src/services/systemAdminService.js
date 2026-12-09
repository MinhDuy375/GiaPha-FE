import api from './api';

const systemAdminService = {
  getDashboard: async () => (await api.get('/system-admin/dashboard')).data,
  getAccounts: async () => (await api.get('/system-admin/accounts')).data,
  createAccount: async account => (await api.post('/system-admin/accounts', account)).data,
  updateAccount: async (id, account) => (await api.put(`/system-admin/accounts/${id}`, account)).data,
  getFamilies: async () => (await api.get('/system-admin/families')).data,
  getFamilyRoleGroups: async id => (await api.get(`/system-admin/families/${id}/role-groups`)).data,
  getPermissionMatrix: async () => (await api.get('/system-admin/permission-matrix')).data,
  getMenus: async () => (await api.get('/system-admin/menus')).data,
  getMenuModules: async () => (await api.get('/system-admin/menu-modules')).data,
  createMenu: async menu => (await api.post('/system-admin/menus', menu)).data,
  updateMenu: async (id, menu) => (await api.put(`/system-admin/menus/${id}`, menu)).data,
  deleteMenu: async id => (await api.delete(`/system-admin/menus/${id}`)).data,
  updateFamilyRolePermissions: async (familyId, groupId, permissionCodes) =>
    (await api.put(`/system-admin/families/${familyId}/role-groups/${groupId}/permissions`, { permissionCodes })).data,
  getMasterData: async () => (await api.get('/system-admin/master-data')).data,
  createMasterDataType: async type => (await api.post('/system-admin/master-data/types', type)).data,
  renameMasterDataType: async (key, typeName) =>
    (await api.put(`/system-admin/master-data/types/${encodeURIComponent(key)}`, { typeName })).data,
  deleteMasterDataType: async key =>
    (await api.delete(`/system-admin/master-data/types/${encodeURIComponent(key)}`)).data,
  createMasterDataValue: async (key, value) =>
    (await api.post(`/system-admin/master-data/types/${encodeURIComponent(key)}/values`, value)).data,
  updateMasterDataValue: async (id, value) =>
    (await api.put(`/system-admin/master-data/values/${id}`, value)).data,
  deleteMasterDataValue: async id => (await api.delete(`/system-admin/master-data/values/${id}`)).data,
};

export default systemAdminService;
