const authKeys = ['accessToken', 'refreshToken', 'user'];

export const getAuthStorage = () => {
  if (localStorage.getItem('accessToken') || localStorage.getItem('refreshToken')) {
    return localStorage;
  }
  if (sessionStorage.getItem('accessToken') || sessionStorage.getItem('refreshToken')) {
    return sessionStorage;
  }
  return localStorage;
};

export const getAuthItem = (key) =>
  localStorage.getItem(key) ?? sessionStorage.getItem(key);

export const setAuthItem = (key, value, rememberLogin) => {
  const storage = typeof rememberLogin === 'boolean'
    ? rememberLogin ? localStorage : sessionStorage
    : getAuthStorage();
  const otherStorage = storage === localStorage ? sessionStorage : localStorage;

  otherStorage.removeItem(key);
  storage.setItem(key, value);
};

export const removeAuthItem = (key) => {
  localStorage.removeItem(key);
  sessionStorage.removeItem(key);
};

export const clearAuthStorage = () => {
  authKeys.forEach(removeAuthItem);
};
