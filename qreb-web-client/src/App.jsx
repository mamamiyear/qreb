import React, { useState, useRef, useEffect } from 'react';
import { Layout, Menu, Button, Avatar, Dropdown, message } from 'antd';
import { 
  MenuFoldOutlined, 
  MenuUnfoldOutlined, 
  HomeOutlined, 
  BookOutlined,
  UserOutlined,
  LogoutOutlined,
  LoginOutlined,
  UserAddOutlined,
  UserSwitchOutlined
} from '@ant-design/icons';
import styled from 'styled-components';
import HomePage from './pages/HomePage';
import WordbookPage from './pages/WordbookPage';
import LoginModal from './components/LoginModal';
import RegisterModal from './components/RegisterModal';
import { getToken, getUser, clearAuth, setToken, setUser } from './utils/auth';
import { HashRouter as Router, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {API_BASE_URL} from "./utils/request";

const { Header, Sider, Content } = Layout;

const StyledLayout = styled(Layout)`
  min-height: 100vh;
  
  @media (max-width: 768px) {
    .ant-layout-sider {
      position: fixed;
      height: 100vh;
      z-index: 999;
      left: ${props => props.$collapsed ? '-200px' : '0'};
      transition: all 0.2s;
    }
    
    .ant-layout-sider-children {
      background: #001529;
    }

    .ant-layout-has-sider {
      flex: 1;
      min-width: 0;
    }

    > .ant-layout {
      margin-left: 0 !important;
    }
  }
`;

const Logo = styled.div`
  height: 32px;
  margin: 16px;
  color: white;
  font-size: 20px;
  font-weight: bold;
  text-align: center;
  
  @media (max-width: 768px) {
    display: none;
  }
`;

const MobileLogo = styled.div`
  display: none;
  color: rgba(0, 0, 0, 0.85);
  font-size: 18px;
  font-weight: bold;
  
  @media (max-width: 768px) {
    display: block;
    text-align: center;
    flex: 1;
  }
`;

const MenuToggle = styled.div`
  padding: 0 24px;
  font-size: 18px;
  line-height: 64px;
  cursor: pointer;
  transition: color 0.3s;
  
  &:hover {
    color: #1890ff;
  }
`;

const HeaderWrapper = styled(Header)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 !important;
  background: #fff;
  
  @media (max-width: 768px) {
    position: fixed;
    width: 100%;
    top: 0;
    z-index: 998;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  }
`;

const LeftSection = styled.div`
  display: flex;
  align-items: center;
`;

const UserArea = styled.div`
  display: flex;
  align-items: center;
  padding-right: 24px;
  gap: 8px;
  
  @media (max-width: 768px) {
    .username {
      display: none;
    }
    
    button {
      display: none;
    }
  }
`;

const MobileContentWrapper = styled.div`
  @media (max-width: 768px) {
    margin-top: 64px;
    
    .ant-layout-content {
      margin: 8px !important;
      padding: 12px !important;
    }
  }
`;

const Mask = styled.div`
  display: none;
  
  @media (max-width: 768px) {
    display: ${props => props.$visible ? 'block' : 'none'};
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.45);
    z-index: 998;
  }
`;

const MainLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedKey, setSelectedKey] = useState('home');
  const [loginVisible, setLoginVisible] = useState(false);
  const [registerVisible, setRegisterVisible] = useState(false);
  const [user, setCurrentUser] = useState(getUser());
  const homePageRef = useRef(null);
  const wordbookRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState(false);

  React.useEffect(() => {
    if (location.pathname === '/wordbook') {
      setSelectedKey('wordbook');
    } else {
      setSelectedKey('home');
    }
  }, [location]);

  React.useEffect(() => {
    if (!getToken()) {
      setLoginVisible(true);
    }
  }, []);

  useEffect(() => {
    const checkMobile = () => {
      const isMobileView = window.innerWidth <= 768;
      setIsMobile(isMobileView);
      if (isMobileView) {
        setCollapsed(true);
      }
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleLoginSuccess = (data) => {
    setToken(data.token);
    setUser(data.user);
    setCurrentUser(data.user);
    setLoginVisible(false);

    if (selectedKey === 'home' && homePageRef.current) {
      homePageRef.current.loadData();
    } else if (selectedKey === 'wordbook' && wordbookRef.current) {
      wordbookRef.current.loadData();
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE_URL}/users/logout`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getToken()}`,
        },
      });
      clearAuth();
      setCurrentUser(null);
      
      if (homePageRef.current) {
        homePageRef.current.clearData();
      }
      if (wordbookRef.current) {
        wordbookRef.current.clearData();
      }
      
      message.success('已退出登录');
      navigate('/login');
    } catch (error) {
      console.error('退出失败:', error);
    }
  };

  const userMenu = (
    <Menu>
      {isMobile && (
        <Menu.Item key="username" disabled>
          {user?.username}
        </Menu.Item>
      )}
      <Menu.Item key="logout" icon={<LogoutOutlined />} onClick={handleLogout}>
        退出登录
      </Menu.Item>
    </Menu>
  );

  const guestMenu = (
    <Menu>
      <Menu.Item key="login" icon={<LoginOutlined />} onClick={() => setLoginVisible(true)}>
        登录
      </Menu.Item>
      <Menu.Item key="register" icon={<UserAddOutlined />} onClick={() => setRegisterVisible(true)}>
        注册
      </Menu.Item>
    </Menu>
  );

  const renderUserArea = () => {
    if (user) {
      return (
        <Dropdown overlay={userMenu} trigger={['click']} placement="bottomRight">
          <span style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
            <Avatar icon={<UserOutlined />} />
            <span className="username" style={{ marginLeft: 8, display: isMobile ? 'none' : 'inline' }}>
              {user.username}
            </span>
          </span>
        </Dropdown>
      );
    }

    if (isMobile) {
      return (
        <Dropdown overlay={guestMenu} trigger={['click']} placement="bottomRight">
          <Avatar 
            icon={<UserSwitchOutlined />} 
            style={{ 
              cursor: 'pointer',
              backgroundColor: '#d9d9d9'
            }} 
          />
        </Dropdown>
      );
    }

    return (
      <>
        <Button type="link" onClick={() => setLoginVisible(true)}>
          登录
        </Button>
        <Button type="primary" onClick={() => setRegisterVisible(true)}>
          注册
        </Button>
      </>
    );
  };

  const renderContent = () => {
    if (location.pathname === '/wordbook') {
      return <WordbookPage ref={wordbookRef} />;
    }
    return <HomePage ref={homePageRef} />;
  };

  return (
    <StyledLayout $collapsed={collapsed}>
      <Sider trigger={null} collapsible collapsed={collapsed}>
        <Logo>QREB</Logo>
        <Menu 
          theme="dark" 
          mode="inline" 
          selectedKeys={[selectedKey]}
          onSelect={({key}) => {
            setSelectedKey(key);
            navigate(key === 'home' ? '/' : `/${key}`);
            isMobile && setCollapsed(true);
          }}
        >
          <Menu.Item key="home" icon={<HomeOutlined />}>
            首页
          </Menu.Item>
          <Menu.Item key="wordbook" icon={<BookOutlined />}>
            单词本
          </Menu.Item>
        </Menu>
      </Sider>
      <Layout>
        <HeaderWrapper>
          <LeftSection>
            <MenuToggle onClick={() => setCollapsed(!collapsed)}>
              {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            </MenuToggle>
          </LeftSection>
          <MobileLogo>QREB</MobileLogo>
          <UserArea>
            {renderUserArea()}
          </UserArea>
        </HeaderWrapper>
        <MobileContentWrapper>
          <Content style={{ margin: '24px 16px', padding: 24, background: '#fff' }}>
            {renderContent()}
          </Content>
        </MobileContentWrapper>
      </Layout>
      
      <Mask $visible={!collapsed && isMobile} onClick={() => setCollapsed(true)} />

      <LoginModal
        visible={loginVisible}
        onCancel={() => {
          setLoginVisible(false);
        }}
        onSuccess={handleLoginSuccess}
      />
      <RegisterModal
        visible={registerVisible}
        onCancel={() => setRegisterVisible(false)}
        onSuccess={() => {
          setRegisterVisible(false);
          setLoginVisible(true);
        }}
      />
    </StyledLayout>
  );
};

const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="*" element={<MainLayout />} />
      </Routes>
    </Router>
  );
};

export default App; 