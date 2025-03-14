import {
  BookOutlined,
  CameraOutlined,
  HomeOutlined,
  LoginOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  UserAddOutlined,
  UserOutlined,
  UserSwitchOutlined
} from '@ant-design/icons';
import { Avatar, Button, Dropdown, Layout, Menu, message, Modal } from 'antd';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import { Route, HashRouter as Router, Routes, useLocation, useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import LoginModal from './components/LoginModal';
import RegisterModal from './components/RegisterModal';
import HomePage from './pages/HomePage';
import WordbookPage from './pages/WordbookPage';
import { clearAuth, getToken, getUser, setToken, setUser } from './utils/auth';
import { API_BASE_URL, request } from "./utils/request";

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

const UserAvatar = styled(Avatar)`
  cursor: pointer;
  &:hover {
    opacity: 0.8;
  }
`;

const HiddenInput = styled.input`
  display: none;
`;

const CropContainer = styled.div`
  position: relative;
  width: 100%;
  height: 300px;
  background: #333;
`;

const CropControls = styled.div`
  margin-top: 16px;
  text-align: center;
`;

const MainLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedKey, setSelectedKey] = useState('home');
  const [loginVisible, setLoginVisible] = useState(false);
  const [registerVisible, setRegisterVisible] = useState(false);
  const [user, setCurrentUser] = useState(getUser());
  const [avatarUrl, setAvatarUrl] = useState('');
  const fileInputRef = useRef(null);
  const homePageRef = useRef(null);
  const wordbookRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState(false);
  const [cropModalVisible, setCropModalVisible] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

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

  // 在组件加载和用户变化时获取头像
  useEffect(() => {
    if (user) {
      setAvatarUrl(`${API_BASE_URL}/users/avatar/${user.avatar}`);
    } else {
      setAvatarUrl(''); // 清除头像URL
    }
  }, [user]);

  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  const createImage = (url) =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener('load', () => resolve(image));
      image.addEventListener('error', (error) => reject(error));
      image.src = url;
    });

  const getCroppedImg = async (imageSrc, pixelCrop) => {
    const image = await createImage(imageSrc);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    // 设置画布大小为裁切后的圆形区域
    const size = Math.min(pixelCrop.width, pixelCrop.height);
    canvas.width = size;
    canvas.height = size;

    // 绘制圆形裁切区域
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, 2 * Math.PI);
    ctx.clip();

    // 绘制图片
    ctx.drawImage(
      image,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      0,
      0,
      size,
      size
    );

    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(blob);
      }, 'image/jpeg');
    });
  };

  const onCropComplete = useCallback((croppedArea, croppedAreaPixels) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  // 处理头像上传
  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(URL.createObjectURL(file));
    setCropModalVisible(true);
    event.target.value = '';
  };

  const handleCropCancel = () => {
    setCropModalVisible(false);
    setSelectedFile(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };

  const handleCropConfirm = async () => {
    try {
      if (!croppedAreaPixels || !selectedFile) return;

      const croppedImage = await getCroppedImg(selectedFile, croppedAreaPixels);
      const formData = new FormData();
      formData.append('avatar', croppedImage, 'avatar.jpg');

      const response = await request(`${API_BASE_URL}/users/avatar`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getToken()}`
        },
        body: formData
      });

      if (response.error_code === 0) {
        message.success('头像更新成功');
        let avatar = response.data?.avatar;
        let u = getUser();
        if (u !== undefined) {
          u.avatar = avatar;
          setUser(u);
          setCurrentUser(u);
        }
        handleCropCancel();
      } else {
        message.error('头像更新失败');
      }
    } catch (error) {
      console.error('上传头像失败:', error);
      message.error('上传头像失败');
    }
  };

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
      <Menu.Item key="updateAvatar" icon={<CameraOutlined />} onClick={handleFileSelect}>
        更新头像
      </Menu.Item>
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
    return (
      <UserArea>
        {user ? (
          <>
            <Dropdown overlay={userMenu} placement="bottomRight" trigger={['click']}>
              <div style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <UserAvatar
                  size="large"
                  icon={<UserOutlined />}
                  src={avatarUrl}
                />
                <span className="username" style={{ marginLeft: 8 }}>
                  {user.username}
                </span>
              </div>
            </Dropdown>
            <HiddenInput
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleAvatarUpload}
            />
            <Modal
              title="裁切头像"
              visible={cropModalVisible}
              onCancel={handleCropCancel}
              onOk={handleCropConfirm}
              width={500}
              destroyOnClose
            >
              {selectedFile && (
                <>
                  <CropContainer>
                    <Cropper
                      image={selectedFile}
                      crop={crop}
                      zoom={zoom}
                      aspect={1}
                      cropShape="round"
                      showGrid={false}
                      onCropChange={setCrop}
                      onZoomChange={setZoom}
                      onCropComplete={onCropComplete}
                    />
                  </CropContainer>
                  <CropControls>
                    <Button.Group>
                      <Button onClick={() => setZoom(Math.max(1, zoom - 0.1))}>缩小</Button>
                      <Button onClick={() => setZoom(Math.min(3, zoom + 0.1))}>放大</Button>
                    </Button.Group>
                  </CropControls>
                </>
              )}
            </Modal>
          </>
        ) : (
          isMobile ? (
            <Dropdown overlay={guestMenu} trigger={['click']} placement="bottomRight">
              <Avatar 
                icon={<UserSwitchOutlined />} 
                style={{ 
                  cursor: 'pointer',
                  backgroundColor: '#d9d9d9'
                }} 
              />
            </Dropdown>
          ) : (
            <>
              <Button type="text" icon={<LoginOutlined />} onClick={() => setLoginVisible(true)}>
                登录
              </Button>
              <Button type="primary" icon={<UserAddOutlined />} onClick={() => setRegisterVisible(true)}>
                注册
              </Button>
            </>
          )
          
        )}
      </UserArea>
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
          {renderUserArea()}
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