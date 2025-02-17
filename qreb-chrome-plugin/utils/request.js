import { getToken, clearAuth } from './auth.js';

export const request = async (url, options = {}) => {
  const token = getToken();
  if (token) {
    options.headers = {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
    };
  }

  const response = await fetch(url, options);
  const data = await response.json();

  if (response.status === 401) {
    clearAuth();
    return { error_code: -1, error_info: '未登录，请先登录' };
  }

  return data;
}; 