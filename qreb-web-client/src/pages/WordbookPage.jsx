import React, { useState, useEffect, forwardRef, useImperativeHandle, useCallback } from 'react';
import { Table, Typography, Spin, message, Input, Space, Pagination } from 'antd';
import { SearchOutlined, TranslationOutlined } from '@ant-design/icons';
import styled from 'styled-components';
import {API_BASE_URL, request} from '../utils/request';
import { getToken } from '../utils/auth';
import { StyledCard } from '../styles/commonStyles';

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

// 添加新的样式组件
const MobileWordItem = styled.div`
  display: none;
  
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
      }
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

const WordbookPage = forwardRef((props, ref) => {
  const [loading, setLoading] = useState(false);
  const [words, setWords] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [current, setCurrent] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [translatingWords, setTranslatingWords] = useState(new Set());
  const [wordTranslations, setWordTranslations] = useState({});

  // 暴露方法给父组件
  useImperativeHandle(ref, () => ({
    clearData: () => {
      setWords([]);
      setSearchText('');
      setCurrent(1);
      setPageSize(10);
      setTotal(0);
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
      render: (text, record) => (
        <Space>
          <Text strong>{text}</Text>
          <TranslationIcon 
            spin={translatingWords.has(record.id)}
            className={wordTranslations[record.id] ? 'active' : ''}
            onClick={() => handleTranslate(record.id)}
          />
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
      const url = `${API_BASE_URL}/words?page=${current}&page_size=${pageSize}${
        searchText ? `&keyword=${encodeURIComponent(searchText.trim())}` : ''
      }`;
      
      const response = await request(url);

      if (response.error_code === 0) {
        const { words, total: newTotal, page, page_size } = response.data;
        setWords(words.map(word => ({
          id: word.id,
          word: word.word,
          explanations: word.explanations || []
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

  useEffect(() => {
    fetchWords();
  }, [fetchWords]);

  // 渲染移动端单词项
  const renderMobileWordItem = (word) => (
    <MobileWordItem key={word.id}>
      <div className="word-header">
        <span className="word-text">{word.word}</span>
        <TranslationIcon 
          spin={translatingWords.has(word.id)}
          className={wordTranslations[word.id] ? 'active' : ''}
          onClick={() => handleTranslate(word.id)}
        />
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
    </MobileWordItem>
  );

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
          <DesktopTable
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