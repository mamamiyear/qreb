import { getToken, clearAuth } from './auth';

export const API_BASE_URL = 'http://localhost:10089/api';

export const request = (options) => {
  const token = getToken();
  
  if (!token && !options.url.includes('/login') && !options.url.includes('/register')) {
    // 未登录且不是登录/注册请求，直接返回
    return Promise.reject(new Error('未登录'));
  }

  return new Promise((resolve, reject) => {
    wx.request({
      ...options,
      url: `${API_BASE_URL}${options.url}`,
      header: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
        ...options.header
      },
      success: (res) => {
        // 处理 HTTP 状态码
        if (res.statusCode === 401) {
          clearAuth();
          wx.showToast({ title: '登录已过期，请重新登录', icon: 'none' });
          reject(new Error('登录已过期'));
          return;
        }
        
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP错误: ${res.statusCode}`));
          return;
        }

        // 返回响应数据
        resolve(res.data);
      },
      fail: (err) => {
        console.error('请求失败:', err);
        wx.showToast({ title: '网络错误', icon: 'none' });
        reject(err);
      }
    });
  });
}; 