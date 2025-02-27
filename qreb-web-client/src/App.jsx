import React, { useState, useRef } from 'react';
import { Layout, Menu, Button, Avatar, Dropdown, message } from 'antd';
import { 
  MenuFoldOutlined, 
  MenuUnfoldOutlined, 
  HomeOutlined, 
  BookOutlined,
  UserOutlined,
  LogoutOutlined
} from '@ant-design/icons';
import styled from 'styled-components';
import HomePage from './pages/HomePage';
import WordbookPage from './pages/WordbookPage';
import LoginModal from './components/LoginModal';
import RegisterModal from './components/RegisterModal';
import { getToken, getUser, clearAuth, setToken, setUser } from './utils/auth';
import { BrowserRouter as Router, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {API_BASE_URL} from "./utils/request";

const { Header, Sider, Content } = Layout;

const StyledLayout = styled(Layout)`
  min-height: 100vh;
`;

const Logo = styled.div`
  height: 32px;
  margin: 16px;
  color: white;
  font-size: 20px;
  font-weight: bold;
  text-align: center;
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
`;

const ContentWrapper = styled(Content)`
  padding: 24px;
  margin: 0;
  min-height: 280px;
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
      <Menu.Item key="logout" icon={<LogoutOutlined />} onClick={handleLogout}>
        退出登录
      </Menu.Item>
    </Menu>
  );

  const renderContent = () => {
    if (location.pathname === '/wordbook') {
      return <WordbookPage ref={wordbookRef} />;
    }
    return <HomePage ref={homePageRef} />;
  };

  return (
    <StyledLayout>
      <Sider trigger={null} collapsible collapsed={collapsed}>
        <Logo>QREB</Logo>
        <Menu 
          theme="dark" 
          mode="inline" 
          selectedKeys={[selectedKey]}
          onSelect={({key}) => {
            setSelectedKey(key);
            navigate(key === 'home' ? '/' : `/${key}`);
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
          <UserArea>
            {user ? (
              <Dropdown overlay={userMenu} trigger={['click']}>
                <span style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                  <Avatar icon={<UserOutlined />} />
                  <span style={{ marginLeft: 8 }}>{user.username}</span>
                </span>
              </Dropdown>
            ) : (
              <>
                <Button type="link" onClick={() => setLoginVisible(true)}>
                  登录
                </Button>
                <Button type="primary" onClick={() => setRegisterVisible(true)}>
                  注册
                </Button>
              </>
            )}
          </UserArea>
        </HeaderWrapper>
        <Content style={{ margin: '24px 16px', padding: 24, background: '#fff' }}>
          {renderContent()}
        </Content>
      </Layout>

      <LoginModal
        visible={loginVisible}
        onCancel={() => getToken() && setLoginVisible(false)}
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