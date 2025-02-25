import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Card, Input, Button, Space, message, Modal, Spin, Pagination } from 'antd';
import { CloseCircleOutlined, TranslationOutlined } from '@ant-design/icons';
import styled from 'styled-components';
import { request } from '../utils/request';
import { getToken } from '../utils/auth';

const API_BASE_URL = 'http://localhost:10089/api';

const StyledCard = styled(Card)`
  margin-bottom: 20px;
`;

const RecordItem = styled.div`
  padding: 12px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  margin-bottom: 8px;
  position: relative;

  .record-content {
    font-size: 14px;
    margin-bottom: 4px;
    padding-right: 48px;
  }

  .record-translation {
    font-size: 12px;
    color: #6b7280;
    margin-top: 4px;
    padding-top: 4px;
    border-top: 1px dashed #e5e7eb;
  }

  .action-buttons {
    position: absolute;
    top: 8px;
    right: 8px;
    display: flex;
    gap: 8px;
  }

  .action-icon {
    color: #999;
    cursor: pointer;
    font-size: 16px;
    transition: color 0.3s;

    &:hover {
      color: #1890ff;
    }

    &.delete-button:hover {
      color: #ff4d4f;
    }
  }
`;

const HomePage = forwardRef((props, ref) => {
  const [content, setContent] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // 暴露方法给父组件
  useImperativeHandle(ref, () => ({
    clearData: () => {
      setContent('');
      setRecords([]);
      setPagination({
        current: 1,
        pageSize: 10,
        total: 0,
      });
    },
    loadData: () => {
      loadRecentRecords();
    }
  }));

  // 获取最近记录
  const loadRecentRecords = async () => {
    try {
      if (!getToken()) {
        return;
      }

      setLoading(true);
      const response = await request(
        `${API_BASE_URL}/records?page=${pagination.current}&page_size=${pagination.pageSize}`
      );

      if (response.error_code === 0) {
        const { records, total, page, page_size, page_count } = response.data;
        // 直接使用返回的记录数据
        setRecords(records.map(record => ({
          id: record.id,
          content: record.content,
          translation: null,
          showTranslation: false,
          translating: false,
        })));
        setPagination({
          current: page,
          pageSize: page_size,
          total: total,
        });
      } else {
        message.error(response.error_info || '获取记录列表失败');
      }
    } catch (error) {
      console.error('获取记录列表失败:', error);
      message.error('获取记录列表失败');
    } finally {
      setLoading(false);
    }
  };

  // 处理翻译请求
  const handleTranslate = async (recordId) => {
    try {
      // 更新记录的翻译状态
      setRecords(prevRecords => 
        prevRecords.map(record => 
          record.id === recordId 
            ? { ...record, translating: true }
            : record
        )
      );

      // 获取翻译
      const translationData = await request(
        `${API_BASE_URL}/records/${recordId}/translations?lang=zh`
      );

      // 更新记录的翻译内容和状态
      setRecords(prevRecords =>
        prevRecords.map(record =>
          record.id === recordId
            ? {
                ...record,
                translation: translationData.error_code === 0 ? translationData.data.zh : null,
                showTranslation: true,
                translating: false,
              }
            : record
        )
      );
    } catch (error) {
      console.error('获取翻译失败:', error);
      message.error('获取翻译失败');
      
      // 重置翻译状态
      setRecords(prevRecords =>
        prevRecords.map(record =>
          record.id === recordId
            ? { ...record, translating: false }
            : record
        )
      );
    }
  };

  // 处理翻译显示切换
  const toggleTranslation = (recordId) => {
    setRecords(prevRecords =>
      prevRecords.map(record =>
        record.id === recordId
          ? { ...record, showTranslation: !record.showTranslation }
          : record
      )
    );
  };

  // 处理分页变化
  const handleTableChange = (newPagination) => {
    setPagination(newPagination);
  };

  // 当分页参数改变时重新加载数据
  useEffect(() => {
    loadRecentRecords();
  }, [pagination.current, pagination.pageSize]);

  // 添加新记录
  const handleAddRecord = async () => {
    if (!content.trim()) {
      message.warning('请输入内容！');
      return;
    }

    try {
      const data = await request(`${API_BASE_URL}/records`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: content.trim()
        }),
      });

      if (data.error_code !== 0) {
        throw new Error(data.message || '保存失败');
      }

      message.success('保存成功！');
      setContent('');
      loadRecentRecords();
    } catch (error) {
      console.error('保存记录失败:', error);
      message.error('保存失败，请重试！');
    }
  };

  // 添加删除记录的函数
  const handleDeleteRecord = async (recordId) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这条记录吗？',
      okText: '确定',
      cancelText: '取消',
      okButtonProps: {
        danger: true,
      },
      onOk: async () => {
        try {
          const response = await request(`${API_BASE_URL}/records`, {
            method: 'DELETE',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              ids: [recordId]
            }),
          });

          if (response.error_code === 0) {
            message.success('删除成功');
            loadRecentRecords();  // 重新加载记录列表
          } else {
            message.error(response.error_info || '删除失败');
          }
        } catch (error) {
          console.error('删除记录失败:', error);
          message.error('删除失败，请重试');
        }
      },
    });
  };

  return (
    <div id="homePage">
      <StyledCard title="添加记录">
        <Space direction="vertical" style={{ width: '100%' }}>
          <Input.TextArea 
            rows={4}
            placeholder="输入英文内容..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <Button type="primary" onClick={handleAddRecord}>
            保存
          </Button>
        </Space>
      </StyledCard>

      <StyledCard title="最近记录">
        <Spin spinning={loading}>
          {records.length === 0 ? (
            <p>暂无记录</p>
          ) : (
            <>
              {records.map(record => (
                <RecordItem key={record.id}>
                  <div className="action-buttons">
                    {!record.translation ? (
                      <TranslationOutlined
                        className="action-icon"
                        spin={record.translating}
                        onClick={() => handleTranslate(record.id)}
                      />
                    ) : (
                      <TranslationOutlined
                        className="action-icon"
                        style={{ color: record.showTranslation ? '#1890ff' : '#999' }}
                        onClick={() => toggleTranslation(record.id)}
                      />
                    )}
                    <CloseCircleOutlined 
                      className="action-icon delete-button"
                      onClick={() => handleDeleteRecord(record.id)}
                    />
                  </div>
                  <div className="record-content">{record.content}</div>
                  {record.showTranslation && record.translation && (
                    <div className="record-translation">{record.translation}</div>
                  )}
                </RecordItem>
              ))}
              <Pagination
                style={{ marginTop: '16px', textAlign: 'right' }}
                current={pagination.current}
                pageSize={pagination.pageSize}
                total={pagination.total}
                showSizeChanger
                showQuickJumper
                showTotal={(total) => `共 ${total} 条记录`}
                onChange={(page, pageSize) => 
                  setPagination({
                    current: page,
                    pageSize: pageSize,
                    total: pagination.total,
                  })
                }
              />
            </>
          )}
        </Spin>
      </StyledCard>
    </div>
  );
});

export default HomePage; 