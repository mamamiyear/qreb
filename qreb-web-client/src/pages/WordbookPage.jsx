import { LeftOutlined, LinkOutlined, RightOutlined, SearchOutlined, TranslationOutlined } from '@ant-design/icons';
import { Input, Pagination, Space, Spin, Table, Typography, message } from 'antd';
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import styled from 'styled-components';
import { StyledCard } from '../styles/commonStyles';
import { getToken } from '../utils/auth';
import { API_BASE_URL, request } from '../utils/request';
import { initSwipeHandler, isMobileDevice } from '../utils/swipeHandler';

const { Text } = Typography;

const ExplanationList = styled.ul`
  margin: 0;
  padding-left: 20px;
`;

const SearchWrapper = styled.div`
  margin-bottom: 16px;
  
  @media (max-width: 768px) {
    margin-bottom: 12px;
    
    .ant-input-affix-wrapper {
      padding: 4px 8px;
    }
  }
`;

const TranslationIcon = styled(TranslationOutlined)`
  margin-left: 8px;
  color: #999;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    color: #1890ff;
    transform: scale(1.1);
  }

  &.active {
    color: #1890ff;
  }
`;

const TranslationWrapper = styled.div`
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #e5e7eb;
  font-size: 12px;
  color: #666;
`;

const TranslationItem = styled.div`
  margin-top: 4px;
  padding-left: 8px;

  .language-tag {
    display: inline-block;
    padding: 0 4px;
    margin-right: 8px;
    background: #f0f0f0;
    border-radius: 2px;
    color: #666;
  }
`;

// 修改 MobileWordItem 组件的样式
const MobileWordItem = styled.div`
  display: none;
  position: relative;
  overflow: hidden; /* 确保滑动按钮不会溢出 */
  
  @media (max-width: 768px) {
    display: block;
    padding: 8px;
    border-bottom: 1px solid #f0f0f0;
    
    .word-header {
      display: flex;
      align-items: center;
      margin-bottom: 6px;
      
      .word-text {
        font-size: 15px;
        margin-right: 8px;
        font-weight: 600;  // 添加字体加粗
      }
    }
    
    .word-content-wrapper {
      transform: translateX(0);
      transition: transform 0.3s ease;
    }
    
    &.swiped-left .word-content-wrapper {
      transform: translateX(-80px); /* 左滑时内容向左移动 */
    }
    
    .action-buttons {
      position: absolute;
      top: 0;
      right: -80px; /* 默认隐藏在右侧 */
      height: 100%;
      width: 80px;
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      background-color: #f5f5f5;
      transition: right 0.3s ease;
    }
    
    &.swiped-left .action-buttons {
      right: 0; /* 左滑时显示操作按钮 */
    }
    
    .action-icon {
      font-size: 20px; /* 移动端增大图标尺寸，便于触控 */
      padding: 8px;
      color: #999;
      cursor: pointer;
      transition: color 0.3s;
      
      &:hover {
        color: #1890ff;
      }
      
      /* 移除删除按钮样式 */
    }
  }
`;

const DesktopTable = styled(Table)`
  @media (max-width: 768px) {
    display: none;
  }
`;

const MobileWordList = styled.div`
  display: none;
  
  @media (max-width: 768px) {
    display: block;
  }
`;

const RelatedRecordIcon = styled(LinkOutlined)`
  margin-left: 8px;
  color: #999;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    color: #1890ff;
    transform: scale(1.1);
  }

  &.active {
    color: #1890ff;
  }
`;

const RelatedRecordSection = styled.div`
  margin-top: 12px;
  padding: 12px;
  background: #f9fafb;
  border-radius: 4px;

  .record-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;

    .navigation {
      display: flex;
      gap: 8px;
      align-items: center;

      .nav-button {
        cursor: pointer;
        color: #666;
        
        &:hover {
          color: #1890ff;
        }

        &.disabled {
          color: #d9d9d9;
          cursor: not-allowed;
        }
      }

      .record-index {
        font-size: 12px;
        color: #666;
      }
    }
  }

  .record-content {
    font-size: 14px;
    line-height: 1.6;
    
    mark {
      background-color: #fef08a;
      padding: 0 2px;
      border-radius: 2px;
    }
  }
`;

const WordbookPage = forwardRef((props, ref) => {
  const swipeHandlersRef = useRef({});
  const [loading, setLoading] = useState(false);
  const [words, setWords] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [current, setCurrent] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [translatingWords, setTranslatingWords] = useState(new Set());
  const [wordTranslations, setWordTranslations] = useState({});
  const [expandedWordId, setExpandedWordId] = useState(null);
  const [relatedRecords, setRelatedRecords] = useState({});
  const [currentRecordIndex, setCurrentRecordIndex] = useState(0);

  // 暴露方法给父组件
  useImperativeHandle(ref, () => ({
    clearData: () => {
      setWords([]);
      setSearchText('');
      setCurrent(1);
      setPageSize(10);
      setTotal(0);

      // 清理所有滑动处理器
      Object.values(swipeHandlersRef.current).forEach(handler => {
        if (handler && handler.cleanup) {
          handler.cleanup();
        }
      });
      swipeHandlersRef.current = {};
    },
    loadData: () => {
      fetchWords();
    }
  }));

  const columns = [
    {
      title: '单词',
      dataIndex: 'word',
      key: 'word',
      width: 'auto',
      ellipsis: false,
      render: (text, record) => (
        <Space size="small" style={{
          whiteSpace: 'nowrap',
          minWidth: '150px'
        }}>
          <Text strong>{text}</Text>
          <TranslationIcon
            spin={translatingWords.has(record.id)}
            className={wordTranslations[record.id] ? 'active' : ''}
            onClick={() => handleTranslate(record.id)}
          />
          {record.relationRecords?.length > 0 && (
            <RelatedRecordIcon
              className={expandedWordId === record.id ? 'active' : ''}
              onClick={() => handleToggleRelatedRecords(record.id, text)}
            />
          )}
        </Space>
      ),
    },
    {
      title: '解释',
      dataIndex: 'explanations',
      key: 'explanations',
      render: (explanations, record) => (
        <div>
          <ExplanationList>
            {(explanations || []).map((exp, index) => (
              <li key={index}>
                <Text type="secondary" style={{ marginRight: 8 }}>
                  [{exp.class}]
                </Text>
                <Text>{exp.explanation}</Text>
                {wordTranslations[record.id] && wordTranslations[record.id][index]?.translations && (
                  <TranslationWrapper>
                    {wordTranslations[record.id][index].translations.map((trans, tIndex) => (
                      <TranslationItem key={tIndex}>
                        <span className="language-tag">{trans.language}</span>
                        {trans.content}
                      </TranslationItem>
                    ))}
                  </TranslationWrapper>
                )}
              </li>
            ))}
          </ExplanationList>
          {expandedWordId === record.id && renderRelatedRecord(record)}
        </div>
      ),
    },
  ];

  const handleSearch = (value) => {
    setSearchText(value);
    // 重置到第一页
    setCurrent(1);
  };

  const fetchWords = useCallback(async () => {
    if (!getToken()) {
      return;
    }

    setLoading(true);
    try {
      const url = `${API_BASE_URL}/words?page=${current}&page_size=${pageSize}${searchText ? `&keyword=${encodeURIComponent(searchText.trim())}` : ''}`;
      const response = await request(url);

      if (response.error_code === 0) {
        const { words, total: newTotal, page, page_size } = response.data;
        setWords(words.map(word => ({
          id: word.id,
          word: word.word,
          explanations: word.explanations || [],
          relationRecords: word.relation_records || [],
          swiped: false // 初始化滑动状态为false
        })));

        // 更新分页信息
        if (page !== current) {
          setCurrent(page);
        }
        if (page_size !== pageSize) {
          setPageSize(page_size);
        }
        if (newTotal !== total) {
          setTotal(newTotal);
        }
      } else {
        message.error(response.error_info || '获取单词列表失败');
      }
    } catch (error) {
      console.error('获取单词列表失败:', error);
      message.error('获取单词列表失败');
    } finally {
      setLoading(false);
    }
  }, [current, pageSize, total, searchText]);

  const setWordSwiped = (wordId, swiped) => {
    // 重置滑动状态，使其回位
    setWords(prevWords =>
      prevWords.map(word =>
        word.id === wordId
          ? { ...word, swiped: swiped }
          : word
      )
    );
  }

  // 单词本页面不需要删除功能

  const handleTranslate = async (wordId) => {
    try {
      if (wordTranslations[wordId]) {
        // 如果已有翻译，则切换显示/隐藏
        setWordTranslations(prev => ({
          ...prev,
          [wordId]: undefined
        }));
        return;
      }

      setTranslatingWords(prev => new Set(prev).add(wordId));

      const response = await request(
        `${API_BASE_URL}/words/${wordId}?lang=zh`
      );

      if (response.error_code === 0) {
        setWordTranslations(prev => ({
          ...prev,
          [wordId]: response.data.explanations
        }));
      } else {
        message.error('获取翻译失败');
      }
    } catch (error) {
      console.error('获取翻译失败:', error);
      message.error('获取翻译失败');
    } finally {
      setTranslatingWords(prev => {
        const next = new Set(prev);
        next.delete(wordId);
        return next;
      });
    }
  };

  const handleToggleRelatedRecords = async (wordId, word) => {
    if (expandedWordId === wordId) {
      setExpandedWordId(null);
      setCurrentRecordIndex(0);
      return;
    }

    setExpandedWordId(wordId);
    setCurrentRecordIndex(0);

    // 如果还没有获取过该单词的记录，则获取第一条
    if (!relatedRecords[wordId] || !relatedRecords[wordId][0]) {
      await fetchRelatedRecord(wordId, word, 0);
    }
  };

  const fetchRelatedRecord = async (wordId, word, index) => {
    try {
      const recordId = words.find(w => w.id === wordId)?.relationRecords[index];
      if (!recordId) return;

      // 如果已经缓存了这条记录，就不需要重新获取
      if (relatedRecords[wordId]?.[index]) return;

      const response = await request(`${API_BASE_URL}/records/${recordId}`);

      if (response.error_code === 0) {
        // 高亮单词
        const content = response.data.content.replace(
          new RegExp(`(${word})`, 'gi'),
          '<mark>$1</mark>'
        );

        setRelatedRecords(prev => ({
          ...prev,
          [wordId]: {
            ...(prev[wordId] || {}),
            [index]: {
              id: recordId,
              content: content
            }
          }
        }));
      }
    } catch (error) {
      console.error('获取关联记录失败:', error);
      message.error('获取关联记录失败');
    }
  };

  const renderRelatedRecord = (word) => {
    const records = word.relationRecords || [];
    if (records.length === 0) return null;

    const currentRecord = relatedRecords[word.id]?.[currentRecordIndex];

    return (
      <RelatedRecordSection>
        <div className="record-header">
          <span>关联记录</span>
          <div className="navigation">
            <LeftOutlined
              className={`nav-button ${currentRecordIndex === 0 ? 'disabled' : ''}`}
              onClick={() => {
                if (currentRecordIndex > 0) {
                  setCurrentRecordIndex(prev => prev - 1);
                  fetchRelatedRecord(word.id, word.word, currentRecordIndex - 1);
                }
              }}
            />
            <span className="record-index">
              {currentRecordIndex + 1} / {records.length}
            </span>
            <RightOutlined
              className={`nav-button ${currentRecordIndex === records.length - 1 ? 'disabled' : ''}`}
              onClick={() => {
                if (currentRecordIndex < records.length - 1) {
                  setCurrentRecordIndex(prev => prev + 1);
                  fetchRelatedRecord(word.id, word.word, currentRecordIndex + 1);
                }
              }}
            />
          </div>
        </div>
        <div
          className="record-content"
          dangerouslySetInnerHTML={{
            __html: currentRecord?.content || '加载中...'
          }}
        />
      </RelatedRecordSection>
    );
  };

  // 修改 renderMobileWordItem 函数中的单词渲染部分
  const renderMobileWordItem = (word) => {
    // 使用ref回调函数来获取DOM元素并设置滑动处理
    const setupSwipeHandlers = (element) => {
      if (element && isMobileDevice()) {
        // 如果已经有处理器，先清理
        if (swipeHandlersRef.current[word.id]) {
          swipeHandlersRef.current[word.id].cleanup();
        }

        // 设置新的滑动处理器
        swipeHandlersRef.current[word.id] = initSwipeHandler(
          element,
          // 左滑显示操作按钮
          () => { setWordSwiped(word.id, true) },
          // 右滑隐藏操作按钮
          () => { setWordSwiped(word.id, false) },
        );
      }
    };

    return (
      <MobileWordItem
        key={word.id}
        ref={setupSwipeHandlers}
        className={word.swiped ? 'swiped-left' : ''}
      >
        <div className="action-buttons">
          <TranslationIcon
            className="action-icon"
            spin={translatingWords.has(word.id)}
            onClick={() => {
              handleTranslate(word.id);
              setWordSwiped(word.id, false);
            }}
          />
          {word.relationRecords?.length > 0 && (
            <RelatedRecordIcon
              className={`action-icon ${expandedWordId === word.id ? 'active' : ''}`}
              onClick={() => {
                handleToggleRelatedRecords(word.id, word.word);
                setWordSwiped(word.id, false);
              }}
            />
          )}
        </div>
        <div className="word-content-wrapper">
          <div className="word-header">
            <Text strong className="word-text">{word.word}</Text>
          </div>
          <ExplanationList>
            {(word.explanations || []).map((exp, index) => (
              <li key={index}>
                <Text type="secondary" style={{ marginRight: 8 }}>
                  [{exp.class}]
                </Text>
                <Text>{exp.explanation}</Text>
                {wordTranslations[word.id] && wordTranslations[word.id][index]?.translations && (
                  <TranslationWrapper>
                    {wordTranslations[word.id][index].translations.map((trans, tIndex) => (
                      <TranslationItem key={tIndex}>
                        <span className="language-tag">{trans.language}</span>
                        {trans.content}
                      </TranslationItem>
                    ))}
                  </TranslationWrapper>
                )}
              </li>
            ))}
          </ExplanationList>
          {expandedWordId === word.id && renderRelatedRecord(word)}
        </div>
      </MobileWordItem>
    );
  };

  useEffect(() => {
    fetchWords();

    // 组件卸载时清理所有滑动处理器
    return () => {
      Object.values(swipeHandlersRef.current).forEach(handler => {
        if (handler && handler.cleanup) {
          handler.cleanup();
        }
      });
    };
  }, [fetchWords]);

  const StyledDesktopTable = styled(DesktopTable)`
    .ant-table-cell {
      vertical-align: top;
    }
    
    .ant-table-column-sort {
      background: transparent;
    }

    .ant-table-cell:first-child {
      white-space: nowrap;
      max-width: 30%;
    }
  `;

  return (
    <div id="wordbook">
      <StyledCard title="单词本">
        <SearchWrapper>
          <Input
            placeholder="搜索单词..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ width: 200 }}
          />
        </SearchWrapper>
        <Spin spinning={loading}>
          {/* 桌面端表格 */}
          <StyledDesktopTable
            columns={columns}
            dataSource={words}
            rowKey="id"
            pagination={{
              current,
              pageSize,
              total,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `共 ${total} 个单词`,
            }}
            onChange={({ current: newCurrent, pageSize: newSize }) => {
              setCurrent(newCurrent);
              setPageSize(newSize);
            }}
          />

          {/* 移动端列表 */}
          <MobileWordList>
            {words.map(renderMobileWordItem)}
            <Pagination
              style={{ marginTop: '16px', textAlign: 'center' }}
              current={current}
              pageSize={pageSize}
              total={total}
              showSizeChanger
              showQuickJumper={false}
              size="small"
              onChange={(page, size) => {
                setCurrent(page);
                setPageSize(size);
              }}
            />
          </MobileWordList>
        </Spin>
      </StyledCard>
    </div>
  );
});

export default WordbookPage;