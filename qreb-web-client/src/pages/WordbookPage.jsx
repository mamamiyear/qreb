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
      width: '30%',
      render: (text) => <Text strong>{text}</Text>,
      filteredValue: [searchText],
      onFilter: (value, record) => 
        record.word.toLowerCase().includes(value.toLowerCase()) ||
        record.explanations.some(exp => 
          exp.explanation.toLowerCase().includes(value.toLowerCase())
        ),
    },
    {
      title: '解释',
      dataIndex: 'explanations',
      key: 'explanations',
      render: (explanations) => (
        <ExplanationList>
          {explanations.map((exp, index) => (
            <li key={index}>
              <Text type="secondary">[{exp.type}]</Text> {exp.explanation}
            </li>
          ))}
        </ExplanationList>
      ),
    },
  ];

  const fetchWords = async (page = 1, pageSize = 10) => {
    if (!getToken()) {
      return;
    }

    setLoading(true);
    try {
      const data = await request(
        `${API_BASE_URL}/words?page=${page}&page_size=${pageSize}`
      );
      
      if (data.error_code === 0) {
        setWords(data.data.words.map(word => ({
          key: word.id,
          word: word.word,
          explanations: word.explanations,
        })));
        
        setPagination({
          current: data.data.page,
          pageSize: data.data.page_size,
          total: data.data.total,
        });
      } else {
        message.error(data.error_info || '获取单词列表失败');
      }
    } catch (error) {
      console.error('获取单词列表失败:', error);
      message.error('获取单词列表失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWords();
  }, []);

  const handleTableChange = (pagination) => {
    fetchWords(pagination.current, pagination.pageSize);
  };

  const handleSearch = (value) => {
    setSearchText(value);
    setPagination(prev => ({
      ...prev,
      current: 1,
    }));
  };

  return (
    <div id="wordbook">
      <StyledCard title="单词本">
        <SearchWrapper>
          <Input.Search
            placeholder="搜索单词或解释..."
            allowClear
            enterButton={<SearchOutlined />}
            size="large"
            onSearch={handleSearch}
            onChange={e => handleSearch(e.target.value)}
            style={{ width: 300 }}
          />
        </SearchWrapper>
        <Spin spinning={loading}>
          <Table
            columns={columns}
            dataSource={words}
            pagination={pagination}
            onChange={handleTableChange}
          />
        </Spin>
      </StyledCard>
    </div>
  );
});

export default WordbookPage; 