// pages/wordbook/wordbook.js
import { request } from '../../utils/request';
import { getUser, isLoggedIn } from '../../utils/auth';

Page({

  /**
   * 页面的初始数据
   */
  data: {
    words: [],
    loading: false,
    current: 1,
    pageSize: 10,
    total: 0,
    totalPages: 1,
    user: null
  },

  // 添加记录缓存对象
  recordsCache: {},

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    const user = getUser();
    this.setData({ user });
    if (user) {
      this.loadWords();
    }
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {

  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {
    if (!isLoggedIn()) {
      this.setData({
        words: [],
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
      this.loadWords();
    }
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {
    this.loadWords();
  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {

  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {

  },

  async loadWords() {
    if (!this.data.user) return;
    
    this.setData({ loading: true });
    try {
      const res = await request({
        url: `/words?page=${this.data.current}&page_size=${this.data.pageSize}`,
        method: 'GET'
      });
      
      if (res.error_code === 0) {
        const totalPages = Math.ceil(res.data.total / this.data.pageSize);
        const words = res.data.words.map(word => ({
          ...word,
          explanations: word.explanations || [],
          relationRecords: [],  // 初始化为空数组
          loadedRecordIds: new Set(),  // 记录已加载的关联记录ID
          translation: '',
          showTranslation: false,
          showRelations: false,
          currentRelationIndex: 0
        }));

        this.setData({
          words,
          total: res.data.total,
          totalPages
        });
      } else {
        console.error('加载单词失败:', res.error_info);
        wx.showToast({
          title: res.error_info || '加载失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('加载单词失败:', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
      wx.stopPullDownRefresh();
    }
  },

  async handleToggleExplanations(e) {
    const { id } = e.currentTarget.dataset;
    const word = this.data.words.find(w => w.id === id);
    
    if (word.translation) {
      // 如果已有翻译，则切换显示状态
      const words = this.data.words.map(w => {
        if (w.id === id) {
          return { 
            ...w, 
            showTranslation: !w.showTranslation,
            showRelations: false
          };
        }
        return w;
      });
      this.setData({ words });
      return;
    }

    // 获取单词详情（包含翻译）
    try {
      const res = await request({
        url: `/words/${id}`,
        method: 'GET'
      });

      if (res.error_code === 0) {
        // 从每个解释中提取中文翻译
        const translations = res.data.explanations
          .map(exp => {
            // 找到中文翻译
            const zhTrans = exp.translations.find(t => t.language === 'zh');
            if (zhTrans) {
              return `${exp.class} ${zhTrans.content}`; // 包含词性的翻译
            }
            return null;
          })
          .filter(Boolean); // 过滤掉没有中文翻译的项

        const words = this.data.words.map(w => {
          if (w.id === id) {
            return {
              ...w,
              translation: translations.join('\n'),  // 多个翻译用换行符连接
              showTranslation: true,
              showRelations: false
            };
          }
          return w;
        });
        this.setData({ words });
      }
    } catch (err) {
      console.error('获取翻译失败:', err);
      wx.showToast({
        title: '翻译失败',
        icon: 'none'
      });
    }
  },

  // 获取记录的方法，优先从缓存获取
  async getRecord(recordId, word) {
    // 如果缓存中有，直接返回
    if (this.recordsCache[recordId]) {
      return {
        ...this.recordsCache[recordId],
        highlightedContent: this.highlightWord(this.recordsCache[recordId].content, word)
      };
    }

    // 缓存中没有，发起请求
    try {
      const res = await request({
        url: `/records/${recordId}`,
        method: 'GET'
      });

      if (res.error_code === 0) {
        // 保存到缓存
        this.recordsCache[recordId] = res.data;
        return {
          ...res.data,
          highlightedContent: this.highlightWord(res.data.content, word)
        };
      }
      return null;
    } catch (err) {
      console.error('获取记录失败:', err);
      return null;
    }
  },

  async handleToggleRelations(e) {
    const { id } = e.currentTarget.dataset;
    const word = this.data.words.find(w => w.id === id);
    
    // 如果是关闭关联记录，直接处理
    if (word.showRelations) {
      const words = this.data.words.map(w => {
        if (w.id === id) {
          return { 
            ...w, 
            showRelations: false,
            showExplanations: false
          };
        }
        return w;
      });
      this.setData({ words });
      return;
    }

    // 如果是打开关联记录，且有关联记录
    if (word.relation_records?.length > 0) {
      if (!word.loadedRecordIds.has(word.relation_records[0])) {
        // 获取第一条记录
        const record = await this.getRecord(word.relation_records[0], word.word);
        
        if (record) {
          const words = this.data.words.map(w => {
            if (w.id === id) {
              const loadedRecordIds = new Set(w.loadedRecordIds);
              loadedRecordIds.add(word.relation_records[0]);
              
              const relationRecords = new Array(w.relation_records.length).fill(null);
              relationRecords[0] = record;

              return {
                ...w,
                relationRecords,
                loadedRecordIds,
                showRelations: true,
                showExplanations: false,
                currentRelationIndex: 0
              };
            }
            return w;
          });
          this.setData({ words });
        }
      } else {
        // 已加载过记录，直接显示
        const words = this.data.words.map(w => {
          if (w.id === id) {
            let relationRecords = w.relationRecords;
            if (!relationRecords || relationRecords.length !== w.relation_records.length) {
              relationRecords = new Array(w.relation_records.length).fill(null);
              w.relationRecords.forEach((record, index) => {
                if (record) {
                  relationRecords[index] = record;
                }
              });
            }
            
            return { 
              ...w, 
              relationRecords,
              showRelations: true,
              showExplanations: false,
              currentRelationIndex: 0
            };
          }
          return w;
        });
        this.setData({ words });
      }
    }
  },

  handlePrevRelation(e) {
    const { id } = e.currentTarget.dataset;
    const words = this.data.words.map(w => {
      if (w.id === id && w.currentRelationIndex > 0) {
        return { ...w, currentRelationIndex: w.currentRelationIndex - 1 };
      }
      return w;
    });
    this.setData({ words });
  },

  async handleNextRelation(e) {
    const { id } = e.currentTarget.dataset;
    const word = this.data.words.find(w => w.id === id);
    const nextIndex = word.currentRelationIndex + 1;
    
    if (nextIndex >= word.relation_records.length) return;
    
    if (!word.loadedRecordIds.has(word.relation_records[nextIndex])) {
      const record = await this.getRecord(word.relation_records[nextIndex], word.word);
      
      if (record) {
        const words = this.data.words.map(w => {
          if (w.id === id) {
            const loadedRecordIds = new Set(w.loadedRecordIds);
            loadedRecordIds.add(word.relation_records[nextIndex]);
            const relationRecords = [...w.relationRecords];
            relationRecords[nextIndex] = record;
            return {
              ...w,
              relationRecords,
              loadedRecordIds,
              currentRelationIndex: nextIndex
            };
          }
          return w;
        });
        this.setData({ words });
      }
    } else {
      // 已加载过的记录，直接切换
      const words = this.data.words.map(w => {
        if (w.id === id) {
          return { ...w, currentRelationIndex: nextIndex };
        }
        return w;
      });
      this.setData({ words });
    }
  },

  handlePrevPage() {
    if (this.data.current > 1) {
      this.setData({
        current: this.data.current - 1
      }, () => {
        this.loadWords();
      });
    }
  },

  handleNextPage() {
    if (this.data.current < this.data.totalPages) {
      this.setData({
        current: this.data.current + 1
      }, () => {
        this.loadWords();
      });
    }
  },

  // 修改高亮处理函数
  highlightWord(content, word) {
    if (!content || !word) return '';
    
    // 不区分大小写的全局匹配
    const regex = new RegExp(`(${word})`, 'gi');
    return content.replace(regex, `<span style="color: #1890ff; font-weight: 500; padding: 0 2px;">$1</span>`);
  }
})