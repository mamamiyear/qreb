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
        console.log('Words response:', res.data);
        
        const totalPages = Math.ceil(res.data.total / this.data.pageSize);
        const words = res.data.words.map(word => ({
          ...word,
          explanations: word.explanations || [],
          relationRecords: [],  // 先设为空数组，后面再获取详细内容
          translation: '',  // 添加翻译字段
          showTranslation: false,  // 控制翻译显示
          showRelations: false,
          currentRelationIndex: 0
        }));

        // 先设置基本数据
        this.setData({
          words,
          total: res.data.total,
          totalPages
        });

        // 获取每个单词的关联记录详情
        for (const word of words) {
          if (word.relation_records && word.relation_records.length > 0) {
            try {
              const recordPromises = word.relation_records.map(recordId => 
                request({
                  url: `/records/${recordId}`,
                  method: 'GET'
                })
              );
              const recordsRes = await Promise.all(recordPromises);
              
              // 更新这个单词的关联记录，并处理高亮
              const updatedWords = this.data.words.map(w => {
                if (w.id === word.id) {
                  return {
                    ...w,
                    relationRecords: recordsRes
                      .filter(res => res.error_code === 0)
                      .map(res => ({
                        ...res.data,
                        highlightedContent: this.highlightWord(res.data.content, word.word)
                      }))
                  };
                }
                return w;
              });
              this.setData({ words: updatedWords });
            } catch (err) {
              console.error('获取关联记录失败:', err);
            }
          }
        }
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

  handleToggleRelations(e) {
    const { id } = e.currentTarget.dataset;
    const words = this.data.words.map(w => {
      if (w.id === id) {
        return { 
          ...w, 
          showRelations: !w.showRelations,
          showExplanations: false
        };
      }
      return w;
    });
    this.setData({ words });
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

  handleNextRelation(e) {
    const { id } = e.currentTarget.dataset;
    const words = this.data.words.map(w => {
      if (w.id === id && w.currentRelationIndex < w.relationRecords.length - 1) {
        return { ...w, currentRelationIndex: w.currentRelationIndex + 1 };
      }
      return w;
    });
    this.setData({ words });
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