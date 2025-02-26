import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Card, Table, Typography, Spin, message, Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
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

const WordbookPage = forwardRef((props, ref) => {
  const [loading, setLoading] = useState(false);
  const [words, setWords] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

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
      render: (text) => <Text strong>{text}</Text>,
    },
    {
      title: '解释',
      dataIndex: 'explanations',
      key: 'explanations',
      render: (explanations) => {
        console.log('渲染解释:', explanations);
        return (
          <ExplanationList>
            {(explanations || []).map((exp, index) => (
              <li key={index}>
                <Text type="secondary" style={{ marginRight: 8 }}>
                  [{exp.class}]
                </Text>
                <Text>{exp.explanation}</Text>
              </li>
            ))}
          </ExplanationList>
        );
      },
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