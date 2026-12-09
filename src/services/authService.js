import api from './api';
import {
  clearAuthStorage,
  getAuthItem,
  setAuthItem
} from './authStorage';

const getLastFamilyTreeStorageKey = (user) => {
  const identity = user?.id || user?.userId || user?.email || user?.username;
  return identity ? `lastFamilyTreeId:${String(identity).trim().toLowerCase()}` : null;
};

const authService = {
  login: async (emailOrUsername, password, rememberLogin = true) => {
    const response = await api.post('/auth/login', { emailOrUsername, password });
    if (response.data.accessToken) {
      localStorage.removeItem('currentFamilyTreeId');
      localStorage.removeItem('currentFamilyTreeName');
      localStorage.removeItem('role');
      localStorage.removeItem('permissions');
      clearAuthStorage();
      setAuthItem('accessToken', response.data.accessToken, rememberLogin);
      setAuthItem('refreshToken', response.data.refreshToken, rememberLogin);
      setAuthItem('user', JSON.stringify(response.data.user), rememberLogin);
    }
    return response.data;
  },

  register: async (fullName, email, password) => {
    const response = await api.post('/auth/register', { fullName, email, password });
    return response.data;
  },

  forgotPassword: async (email) => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  },

  changePassword: async (oldPassword, newPassword) => {
    const response = await api.post('/auth/change-password', { oldPassword, newPassword });
    return response.data;
  },

  selectTree: async (familyTreeId, familyTreeName) => {
    const response = await api.post('/auth/select-tree', { familyTreeId });
    if (response.data.accessToken) {
      setAuthItem('accessToken', response.data.accessToken);
      localStorage.setItem('currentFamilyTreeId', familyTreeId);
      localStorage.setItem('role', response.data.role);
      localStorage.setItem('permissions', JSON.stringify(response.data.permissions));
      if (familyTreeName) localStorage.setItem('currentFamilyTreeName', familyTreeName);
    }
    return response.data;
  },

  logout: () => {
    clearAuthStorage();
    localStorage.removeItem('currentFamilyTreeId');
    localStorage.removeItem('currentFamilyTreeName');
    localStorage.removeItem('role');
    localStorage.removeItem('permissions');
  },

  getCurrentUser: () => {
    const userStr = getAuthItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },
  getStoredItem: getAuthItem,
  setStoredItem: setAuthItem,

  getLastFamilyTreeId: (user) => {
    const key = getLastFamilyTreeStorageKey(user);
    return key ? localStorage.getItem(key) : null;
  },

  rememberLastFamilyTree: (user, familyTreeId) => {
    const key = getLastFamilyTreeStorageKey(user);
    if (key && familyTreeId) localStorage.setItem(key, String(familyTreeId));
  },

  clearLastFamilyTree: (user) => {
    const key = getLastFamilyTreeStorageKey(user);
    if (key) localStorage.removeItem(key);
  },

  getRole: () => localStorage.getItem('role'),

  getPermissions: () => {
    const permsStr = localStorage.getItem('permissions');
    return permsStr ? JSON.parse(permsStr) : [];
  },

  hasPermission: (permissionCode) => {
    const perms = authService.getPermissions();
    return perms.includes(permissionCode);
  }
};

export default authService;