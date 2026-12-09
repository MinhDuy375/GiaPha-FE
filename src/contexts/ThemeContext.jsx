/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import userService from '../services/userService';
import { THEMES, applyTheme, getStoredTheme, isValidTheme } from '../theme/themes';

const ThemeContext = createContext(null);

// Thứ tự ưu tiên: lựa chọn vừa bấm trong phiên > lựa chọn lưu trên tài khoản (user.themePreference)
// > lựa chọn trên máy (localStorage) > mặc định.
export const ThemeProvider = ({ children }) => {
  const { user, isAuthenticated, updateUser } = useAuth();
  const [deviceTheme] = useState(getStoredTheme);
  const [choice, setChoice] = useState(null); // { userKey, theme }

  const userKey = user?.id ?? null;
  const accountTheme = isValidTheme(user?.themePreference) ? user.themePreference : null;
  const theme = choice && choice.userKey === userKey
    ? choice.theme
    : accountTheme ?? choice?.theme ?? deviceTheme;

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Đổi giao diện ngay; nếu đã đăng nhập thì lưu lên tài khoản để dùng trên mọi thiết bị.
  const setTheme = useCallback(async (nextTheme) => {
    if (!isValidTheme(nextTheme)) return;
    const previous = theme;
    setChoice({ userKey, theme: nextTheme });
    if (!isAuthenticated) return;
    try {
      await userService.updatePreferences({ theme: nextTheme });
      updateUser({ themePreference: nextTheme });
    } catch (error) {
      setChoice({ userKey, theme: previous });
      throw error;
    }
  }, [theme, userKey, isAuthenticated, updateUser]);

  const value = useMemo(() => ({ theme, themes: THEMES, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme phải được dùng bên trong <ThemeProvider>.');
  return context;
};
