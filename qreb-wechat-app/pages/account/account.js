import { clearAuth, getUser, isLoggedIn, setToken, setUser } from '../../utils/auth';
import { API_BASE_URL, request } from '../../utils/request';

// 新增：默认头像链接
const DEFAULT_AVATAR = '/assets/icons/user-avatar.png';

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
        registerForm: { username: '', password: '', email: '' },
        // 新增：设置默认头像
        avatar: DEFAULT_AVATAR
      });
      return;
    }
    
    const user = getUser();
    // 新增：获取用户头像链接
    const avatar = user.avatar ? `${API_BASE_URL}/users/avatar/${user.avatar}` : DEFAULT_AVATAR;
    this.setData({ user, avatar });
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
        
        // 新增：获取用户头像链接
        const user = res.data.user;
        const avatar = user.avatar ? `${API_BASE_URL}/users/avatar/${user.avatar}` : DEFAULT_AVATAR;
        console.log("user info:", user);
        console.log("avatar link:", avatar);
        this.setData({ 
          user,
          avatar, 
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
  },

  // 新增：点击头像更新功能
  async handleUpdateAvatar() {
    console.log("call update avatar")
    wx.chooseImage({
      count: 1,
      sizeType: ['original', 'compressed'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const tempFilePaths = res.tempFilePaths;
        // 新增：圆形裁切
        wx.navigateTo({
          url: `/pages/crop/crop?src=${tempFilePaths[0]}`,
          success: (res) => {
            // 监听裁切完成事件
            res.eventChannel.emit('cropComplete', { src: tempFilePaths[0] });
          }
        });
      }
    });
  },

  // 接收裁切完成事件
  onShow() {
    const eventChannel = this.getOpenerEventChannel();
    eventChannel.on('cropComplete', async (res) => {
      const tempFilePath = res.src;
      try {
        // 上传头像
        const res = await request({
          url: '/api/users/avatar',
          method: 'POST',
          filePath: tempFilePath,
          name: 'avatar'
        });

        if (res.error_code === 0) {
          // 更新成功，刷新用户信息和头像
          const user = getUser();
          user.avatar = res.data.avatar;
          setUser(user);
          const avatar = `${API_BASE_URL}/users/avatar/${user.avatar}`;
          this.setData({ user, avatar });
          wx.showToast({ title: '头像更新成功', icon: 'success' });
        } else {
          wx.showToast({ title: res.error_info || '头像更新失败', icon: 'none' });
        }
      } catch (err) {
        console.error('头像更新失败:', err);
        wx.showToast({ title: '头像更新失败', icon: 'none' });
      }
    });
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
});