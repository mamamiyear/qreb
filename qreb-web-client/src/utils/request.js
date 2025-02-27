import { getToken, clearAuth } from './auth';
import { message } from 'antd';

export const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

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
    // 处理未授权情况
    clearAuth();
    message.error('未登录，请先登录');
    // 不再自动刷新页面
    return { error_code: -1, error_info: '未登录，请先登录' };
  }

  return data;
}; 