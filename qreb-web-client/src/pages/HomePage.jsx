import React, { useState, useEffect } from 'react';
import { Card, Input, Button, Space, message } from 'antd';
import styled from 'styled-components';

const API_BASE_URL = 'http://localhost:10089/api';

const StyledCard = styled(Card)`
  margin-bottom: 20px;
`;

const RecordItem = styled.div`
  padding: 12px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  margin-bottom: 8px;

  .record-content {
    font-size: 14px;
    margin-bottom: 4px;
  }

  .record-translation {
    font-size: 12px;
    color: #6b7280;
    margin-top: 4px;
    padding-top: 4px;
    border-top: 1px dashed #e5e7eb;
  }
`;

const HomePage = () => {
  const [content, setContent] = useState('');
  const [records, setRecords] = useState([]);

  useEffect(() => {
    loadRecentRecords();
  }, []);

  // 获取最近记录
  const loadRecentRecords = async () => {
    try {
      // 1. 获取记录ID列表
      const listResponse = await fetch(`${API_BASE_URL}/records`);
      const listData = await listResponse.json();
      if (!listResponse.ok || listData.error_code !== 0) {
        throw new Error('Failed to fetch record list');
      }
      
      const ids = listData.data.ids;
      
      // 2. 获取所有记录的详细内容和翻译
      const recentRecords = [];
      for (const id of ids) {
        // 获取记录内容
        const recordResponse = await fetch(`${API_BASE_URL}/records/${id}`);
        const recordData = await recordResponse.json();
        if (!recordResponse.ok || recordData.error_code !== 0) {
          continue;
        }

        // 获取中文翻译
        const translationResponse = await fetch(`${API_BASE_URL}/records/${id}/translations?lang=chinese`);
        const translationData = await translationResponse.json();
        
        const record = recordData.data;
        if (translationResponse.ok && translationData.error_code === 0) {
          record.translation = translationData.data.chinese;
        }
        
        recentRecords.push(record);
      }
      
      setRecords(recentRecords);
    } catch (error) {
      console.error('加载记录失败:', error);
      message.error('加载记录失败，请重试');
    }
  };

  // 添加新记录
  const handleAddRecord = async () => {
    if (!content.trim()) {
      message.warning('请输入内容！');
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/records`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: content.trim()
        }),
      });

      const data = await response.json();
      if (!response.ok || data.error_code !== 0) {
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

  return (
    <div>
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
        {records.length === 0 ? (
          <p>暂无记录</p>
        ) : (
          records.map(record => (
            <RecordItem key={record.id}>
              <div className="record-content">{record.content}</div>
              {record.translation && (
                <div className="record-translation">{record.translation}</div>
              )}
            </RecordItem>
          ))
        )}
      </StyledCard>
    </div>
  );
};

export default HomePage; 