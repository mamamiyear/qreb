import styled from 'styled-components';
import { Card } from 'antd';

export const StyledCard = styled(Card)`
  margin-bottom: 20px;

  @media (max-width: 768px) {
    margin-bottom: 12px;
    
    // 减小卡片内边距
    .ant-card-body {
      padding: 12px;
    }
    
    // 减小卡片头部边距
    .ant-card-head {
      padding: 0 12px;
      min-height: 40px;
      
      .ant-card-head-title {
        padding: 8px 0;
      }
    }
  }
`; 