import { request } from '../../utils/request';
import { getUser, isLoggedIn } from '../../utils/auth';

Page({
  data: {
    content: '',
    records: [],
    loading: false,
    current: 1,
    pageSize: 10,
    total: 0,
    totalPages: 1,
    user: null
  },

  onShow() {
    if (!isLoggedIn()) {
      this.setData({
        records: [],
        total: 0,
        current: 1,
        totalPages: 1,
        user: null
      });
      return;
    }

    const user = getUser();
    if (user) {
      this.setData({ user });
      this.loadRecords();
    }
  },

  onContentChange(e) {
    this.setData({
      content: e.detail.value
    });
  },

  onPullDownRefresh() {
    this.loadRecords();
  },

  async loadRecords() {
    if (!this.data.user) return;
    
    this.setData({ loading: true });
    try {
      const res = await request({
        url: `/records?page=${this.data.current}&page_size=${this.data.pageSize}`,
        method: 'GET'
      });
      
      if (res.error_code === 0) {
        const totalPages = Math.ceil(res.data.total / this.data.pageSize);
        this.setData({
          records: res.data.records.map(record => ({
            ...record,
            showTranslation: false
          })),
          total: res.data.total,
          totalPages
        });
      } else {
        console.error('加载记录失败:', res.error_info);
        wx.showToast({
          title: res.error_info || '加载失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('加载记录失败:', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
      wx.stopPullDownRefresh();
    }
  },

  async handleAddRecord() {
    if (!this.data.content.trim()) {
      wx.showToast({
        title: '请输入内容',
        icon: 'none'
      });
      return;
    }

    try {
      const res = await request({
        url: '/records',
        method: 'POST',
        data: {
          content: this.data.content
        }
      });

      if (res.error_code === 0) {
        wx.showToast({
          title: '添加成功',
          icon: 'success'
        });
        this.setData({ 
          content: '',
          current: 1  // 重置到第一页
        });
        this.loadRecords();
      }
    } catch (err) {
      console.error('添加记录失败:', err);
      wx.showToast({
        title: '添加失败',
        icon: 'none'
      });
    }
  },

  async handleTranslate(e) {
    const { id } = e.currentTarget.dataset;
    const record = this.data.records.find(r => r.id === id);
    
    if (record.translation) {
      // 如果已有翻译，则切换显示状态
      this.toggleTranslation(id);
      return;
    }

    try {
      const res = await request({
        url: `/records/${id}/translations?lang=zh`,
        method: 'GET'
      });

      if (res.error_code === 0) {
        // 先获取翻译内容
        const translationContent = res.data?.zh || '';
        
        const records = this.data.records.map(r => {
          if (r.id === id) {
            return {
              ...r,
              translation: translationContent,
              showTranslation: Boolean(translationContent)
            };
          }
          return r;
        });
        
        this.setData({ records });
        
        // 移到这里判断翻译内容
        if (!translationContent) {
          wx.showToast({
            title: '暂无翻译结果',
            icon: 'none'
          });
        }
      }
    } catch (err) {
      console.error('翻译失败:', err);
      wx.showToast({
        title: '翻译失败',
        icon: 'none'
      });
    }
  },

  toggleTranslation(id) {
    const records = this.data.records.map(r => {
      if (r.id === id) {
        return { ...r, showTranslation: !r.showTranslation };
      }
      return r;
    });
    this.setData({ records });
  },

  handleDelete(e) {
    const { id } = e.currentTarget.dataset;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条记录吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            const res = await request({
              url: `/records/${id}`,
              method: 'DELETE'
            });

            if (res.error_code === 0) {
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              });
              this.loadRecords();
            }
          } catch (err) {
            console.error('删除失败:', err);
            wx.showToast({
              title: '删除失败',
              icon: 'none'
            });
          }
        }
      }
    });
  },

  handlePrevPage() {
    if (this.data.current > 1) {
      this.setData({
        current: this.data.current - 1
      }, () => {
        this.loadRecords();
      });
    }
  },

  handleNextPage() {
    if (this.data.current < this.data.totalPages) {
      this.setData({
        current: this.data.current + 1
      }, () => {
        this.loadRecords();
      });
    }
  }
}); 