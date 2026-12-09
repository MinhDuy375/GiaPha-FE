import React, { createContext, useState, useEffect, useContext } from 'react';
import authService from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkTokens = () => {
      const token = authService.getStoredItem('accessToken');
      const refresh = authService.getStoredItem('refreshToken');
      if (!token) return false;
      
      const parseJwt = (t) => {
        try { return JSON.parse(atob(t.split('.')[1])); }
        catch (e) { return null; }
      };
      
      const payload = parseJwt(token);
      const refPayload = parseJwt(refresh);
      const now = Date.now();
      
      if (payload && payload.exp * 1000 < now) {
        if (!refresh || (refPayload && refPayload.exp * 1000 < now)) {
          return false;
        }
      }
      return true;
    };

    if (!checkTokens()) {
      authService.logout();
      setUser(null);
    } else {
      const currentUser = authService.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
      }
    }
    setLoading(false);
  }, []);

  const login = async (emailOrUsername, password, rememberLogin = true) => {
    setLoading(true);
    try {
      const data = await authService.login(emailOrUsername, password, rememberLogin);
      setUser(data.user);
      return data;
    } finally {
      setLoading(false);
    }
  };

  const register = async (fullName, email, password) => {
    return await authService.register(fullName, email, password);
  };

  const forgotPassword = async (email) => {
    return await authService.forgotPassword(email);
  };

  const changePassword = async (oldPassword, newPassword) => {
    const result = await authService.changePassword(oldPassword, newPassword);
    // Cập nhật user trong state và localStorage bỏ cờ MustChangePassword
    const currentUser = authService.getCurrentUser();
    if (currentUser) {
      const updatedUser = { ...currentUser, mustChangePassword: false };
      authService.setStoredItem('user', JSON.stringify(updatedUser));
      setUser(updatedUser);
    }
    return result;
  };

  // Gộp thông tin mới vào user hiện tại (state + storage) để Navbar cập nhật ngay
  const updateUser = (changes) => {
    const currentUser = authService.getCurrentUser() || {};
    const updatedUser = { ...currentUser, ...changes };
    authService.setStoredItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
    return updatedUser;
  };

  const logout = () => {
    authService.logout();
    setUser(null);
  };

  const value = {
    user,
    isAuthenticated: !!user,
    loading,
    login,
    register,
    forgotPassword,
    changePassword,
    updateUser,
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);