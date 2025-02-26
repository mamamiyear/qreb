import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Card, Table, Typography, Spin, message, Input, Space } from 'antd';
import { SearchOutlined, TranslationOutlined } from '@ant-design/icons';
import styled from 'styled-components';
import { request } from '../utils/request';
import { getToken } from '../utils/auth';

const API_BASE_URL = 'http://localhost:10089/api';

const { Text } = Typography;

const StyledCard = styled(Card)`
  margin-bottom: 20px;
`;

const ExplanationList = styled.ul`
  margin: 0;
  padding-left: 20px;
`;

const SearchWrapper = styled.div`
  margin-bottom: 16px;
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

const WordbookPage = forwardRef((props, ref) => {
  const [loading, setLoading] = useState(false);
  const [words, setWords] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [translatingWords, setTranslatingWords] = useState(new Set());
  const [wordTranslations, setWordTranslations] = useState({});

  // 暴露方法给父组件
  useImperativeHandle(ref, () => ({
    clearData: () => {
      setWords([]);
      setSearchText('');
      setPagination({
        current: 1,
        pageSize: 10,
        total: 0,
      });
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
    setPagination({
      ...pagination,
      current: 1,
    });
  };

  const fetchWords = async () => {
    if (!getToken()) {
      return;
    }

    setLoading(true);
    try {
      // 添加搜索参数
      const url = `${API_BASE_URL}/words?page=${pagination.current}&page_size=${pagination.pageSize}${
        searchText ? `&keyword=${encodeURIComponent(searchText.trim())}` : ''
      }`;
      
      const response = await request(url);

      if (response.error_code === 0) {
        const { words, total, page, page_size, page_count } = response.data;
        console.log('返回的单词数据:', words);
        setWords(words.map(word => ({
          id: word.id,
          word: word.word,
          explanations: word.explanations || []
        })));
        setPagination({
          current: page,
          pageSize: page_size,
          total: total,
        });
      } else {
        message.error(response.error_info || '获取单词列表失败');
      }
    } catch (error) {
      console.error('获取单词列表失败:', error);
      message.error('获取单词列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleTableChange = (newPagination) => {
    setPagination(newPagination);
  };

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
  }, [pagination.current, pagination.pageSize, searchText]);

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
          <Table
            columns={columns}
            dataSource={words}
            rowKey="id"
            pagination={{
              ...pagination,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `共 ${total} 个单词`,
            }}
            onChange={handleTableChange}
          />
        </Spin>
      </StyledCard>
    </div>
  );
});

export default WordbookPage; 