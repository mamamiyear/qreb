import { getUser, setToken, setUser, clearAuth, clearUser, isLoggedIn } from '../../utils/auth';
import { request } from '../../utils/request';

Page({
  data: {
    user: null,
    showRegister: false,
    // 登录表单数据
    loginForm: {
      username: '',
      password: ''
    },
    // 注册表单数据
    registerForm: {
      username: '',
      password: '',
      email: ''
    }
  },

  onLoad() {
    // 页面加载时也检查登录状态
    if (!isLoggedIn()) {
      this.setData({
        user: null,
        showRegister: false,
        loginForm: { username: '', password: '' },
        registerForm: { username: '', password: '', email: '' }
      });
      return;
    }
    
    const user = getUser();
    this.setData({ user });
  },

  onShow() {
    // 每次显示页面时检查登录状态
    if (!isLoggedIn()) {
      this.setData({
        user: null,
        showRegister: false,
        loginForm: { username: '', password: '' },
        registerForm: { username: '', password: '', email: '' }
      });
      return;
    }
    
    const user = getUser();
    this.setData({ user });
  },

  // 切换到注册界面
  toggleRegister() {
    this.setData({
      showRegister: !this.data.showRegister
    });
  },

  // 处理登录表单输入
  onLoginInput(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({
      [`loginForm.${field}`]: e.detail.value
    });
  },

  // 处理注册表单输入
  onRegisterInput(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({
      [`registerForm.${field}`]: e.detail.value
    });
  },

  // 登录处理
  async handleLogin() {
    const { username, password } = this.data.loginForm;
    if (!username || !password) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' });
      return;
    }

    try {
      const res = await request({
        url: '/users/login',
        method: 'POST',
        data: { username, password }
      });

      if (res.error_code === 0) {
        // 先保存登录状态
        setToken(res.data.token);
        setUser(res.data.user);
        
        this.setData({
          user: res.data.user,
          loginForm: { username: '', password: '' }
        });

        // 显示登录成功提示
        wx.showToast({
          title: '登录成功',
          icon: 'success'
        });

        // 等待 Token 和用户信息完全保存
        setTimeout(() => {
          // 先重新加载数据
          const pages = getCurrentPages();
          pages.forEach(page => {
            if (page.loadRecords) {
              page.loadRecords();
            }
            if (page.loadWords) {
              page.loadWords();
            }
          });

          // 再跳转到首页
          setTimeout(() => {
            wx.switchTab({
              url: '/pages/index/index'
            });
          }, 100);
        }, 500);
      } else {
        wx.showToast({
          title: res.error_info || '登录失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('登录失败:', err);
      wx.showToast({ title: '登录失败', icon: 'none' });
    }
  },

  // 注册处理
  async handleRegister() {
    const { username, password, email } = this.data.registerForm;
    if (!username || !password || !email) {
      wx.showToast({
        title: '请填写完整信息',
        icon: 'none'
      });
      return;
    }

    try {
      const res = await request({
        url: '/users/register',
        method: 'POST',
        data: { username, password, email }
      });

      if (res.error_code === 0) {
        wx.showToast({
          title: '注册成功',
          icon: 'success'
        });
        this.setData({
          showRegister: false,
          registerForm: { username: '', password: '', email: '' }
        });
      } else {
        wx.showToast({
          title: res.error_info || '注册失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('注册失败:', err);
      wx.showToast({
        title: '注册失败',
        icon: 'none'
      });
    }
  },

  // 退出登录
  handleLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除登录状态
          clearAuth();
          
          // 重置当前页面状态
          this.setData({ 
            user: null,
            showRegister: false,
            loginForm: { username: '', password: '' },
            registerForm: { username: '', password: '', email: '' }
          });

          wx.showToast({
            title: '已退出登录',
            icon: 'success'
          });
        }
      }
    });
  }
}); 