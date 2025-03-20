import { CloseCircleOutlined, TranslationOutlined } from '@ant-design/icons';
import { Button, Input, message, Modal, Pagination, Space, Spin } from 'antd';
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import styled from 'styled-components';
import { StyledCard } from '../styles/commonStyles';
import { getToken } from '../utils/auth';
import { API_BASE_URL, request } from '../utils/request';
import { initSwipeHandler, isMobileDevice } from '../utils/swipeHandler';

const RecordItem = styled.div`
  padding: 12px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  margin-bottom: 8px;
  position: relative;
  overflow: hidden; /* 确保滑动按钮不会溢出 */

  @media (max-width: 768px) {
    padding: 8px;
    margin-bottom: 6px;
  }

  .record-content {
    font-size: 14px;
    margin-bottom: 4px;
    padding-right: 48px;

    @media (max-width: 768px) {
      font-size: 13px;
      padding-right: 0; /* 移动端不需要右侧padding，因为按钮会通过滑动显示 */
    }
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
    
    @media (max-width: 768px) {
      top: 0;
      right: -80px; /* 默认隐藏在右侧 */
      height: 100%;
      width: 80px;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      background-color: #f5f5f5;
      transition: right 0.3s ease;
    }
  }

  &.swiped-left .action-buttons {
    @media (max-width: 768px) {
      right: 0; /* 左滑时显示操作按钮 */
    }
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
    
    @media (max-width: 768px) {
      font-size: 20px; /* 移动端增大图标尺寸，便于触控 */
      padding: 8px;
    }
  }
  
  .record-content-wrapper {
    @media (max-width: 768px) {
      transform: translateX(0);
      transition: transform 0.3s ease;
    }
  }
  
  &.swiped-left .record-content-wrapper {
    @media (max-width: 768px) {
      transform: translateX(-80px); /* 左滑时内容也向左移动 */
    }
  }
`;

const HomePage = forwardRef((props, ref) => {
  const swipeHandlersRef = useRef({});
  const [content, setContent] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // 暴露方法给父组件
  useImperativeHandle(ref, () => ({
    clearData: () => {
      setContent('');
      setRecords([]);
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
      loadRecentRecords();
    }
  }));

  // 获取最近记录
  const loadRecentRecords = useCallback(async () => {
    try {
      if (!getToken()) {
        return;
      }

      setLoading(true);
      const response = await request(
        `${API_BASE_URL}/records?page=${current}&page_size=${pageSize}`
      );

      if (response.error_code === 0) {
        const { records, total: newTotal, page, page_size } = response.data;
        setRecords(records.map(record => ({
          id: record.id,
          content: record.content,
          translation: null,
          showTranslation: false,
          translating: false,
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
        message.error(response.error_info || '获取记录列表失败');
      }
    } catch (error) {
      console.error('获取记录列表失败:', error);
      message.error('获取记录列表失败');
    } finally {
      setLoading(false);
    }
  }, [current, pageSize, total]);

  const setRecordSwiped = (recordId, swiped) => {
    // 重置滑动状态，使其回位
    setRecords(prevRecords =>
      prevRecords.map(record =>
        record.id === recordId
          ? { ...record, swiped: swiped }
          : record
      )
    );
  }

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

  // 当分页参数改变时重新加载数据
  useEffect(() => {
    loadRecentRecords();

    // 组件卸载时清理所有滑动处理器
    return () => {
      Object.values(swipeHandlersRef.current).forEach(handler => {
        if (handler && handler.cleanup) {
          handler.cleanup();
        }
      });
    };
  }, [loadRecentRecords]);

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
              {records.map(record => {
                // 使用ref回调函数来获取DOM元素并设置滑动处理
                const setupSwipeHandlers = (element) => {
                  if (element && isMobileDevice()) {
                    // 如果已经有处理器，先清理
                    if (swipeHandlersRef.current[record.id]) {
                      swipeHandlersRef.current[record.id].cleanup();
                    }

                    // 设置新的滑动处理器
                    swipeHandlersRef.current[record.id] = initSwipeHandler(
                      element,
                      // 左滑显示操作按钮
                      () => {
                        setRecordSwiped(record.id, true);
                      },
                      // 右滑隐藏操作按钮
                      () => {
                        setRecordSwiped(record.id, false);
                      }
                    );
                  }
                };

                return (
                  <RecordItem
                    key={record.id}
                    ref={setupSwipeHandlers}
                    className={record.swiped ? 'swiped-left' : ''}
                  >
                    <div className="action-buttons">
                      {!record.translation ? (
                        <TranslationOutlined
                          className="action-icon"
                          spin={record.translating}
                          onClick={() => {
                            handleTranslate(record.id);
                            setRecordSwiped(record.id, false);
                          }}
                        />
                      ) : (
                        <TranslationOutlined
                          className="action-icon"
                          style={{ color: record.showTranslation ? '#1890ff' : '#999' }}
                          onClick={() => {
                            toggleTranslation(record.id);
                            setRecordSwiped(record.id, false);
                          }}
                        />
                      )}
                      <CloseCircleOutlined
                        className="action-icon delete-button"
                        onClick={() => handleDeleteRecord(record.id)}
                      />
                    </div>
                    <div className="record-content-wrapper">
                      <div className="record-content">{record.content}</div>
                      {record.showTranslation && record.translation && (
                        <div className="record-translation">{record.translation}</div>
                      )}
                    </div>
                  </RecordItem>
                );
              })}
              <Pagination
                style={{ marginTop: '16px', textAlign: 'right' }}
                current={current}
                pageSize={pageSize}
                total={total}
                showSizeChanger
                showQuickJumper
                showTotal={(total) => `共 ${total} 条记录`}
                onChange={(page, size) => {
                  setCurrent(page);
                  setPageSize(size);
                }}
              />
            </>
          )}
        </Spin>
      </StyledCard>
    </div>
  );
});

export default HomePage;