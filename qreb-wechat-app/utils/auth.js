const TOKEN_KEY = 'qreb_token';
const USER_KEY = 'qreb_user';

export const getToken = () => wx.getStorageSync(TOKEN_KEY);
export const setToken = token => wx.setStorageSync(TOKEN_KEY, token);
export const removeToken = () => wx.removeStorageSync(TOKEN_KEY);

export const getUser = () => {
  const userStr = wx.getStorageSync(USER_KEY);
  return userStr ? JSON.parse(userStr) : null;
};
export const setUser = user => wx.setStorageSync(USER_KEY, JSON.stringify(user));
export const removeUser = () => wx.removeStorageSync(USER_KEY);

export const isLoggedIn = () => Boolean(getToken());

// 清除所有登录相关数据
export const clearAuth = () => {
  removeToken();
  removeUser();
};

export function clearUser() {
  wx.removeStorageSync('user');
  wx.removeStorageSync('token');
} 