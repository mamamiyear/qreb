import { getToken, getUser, setToken, setUser, clearAuth } from '../utils/auth.js';
import { request } from '../utils/request.js';

const API_BASE_URL = 'http://localhost:10089/api';

document.addEventListener('DOMContentLoaded', function() {
  const userArea = document.getElementById('userArea');
  const mainContent = document.getElementById('mainContent');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const records = document.getElementById('records');

  // 检查登录状态并更新UI
  function updateUI() {
    const user = getUser();
    if (user) {
      userArea.innerHTML = `
        <div class="user-info" id="userInfo">
          <div class="avatar">${user.username[0].toUpperCase()}</div>
          <span>${user.username}</span>
        </div>
      `;
      mainContent.style.display = 'block';
      records.style.display = 'block';
      loginForm.style.display = 'none';
      registerForm.style.display = 'none';
      
      // 加载记录
      loadRecentRecords();
    } else {
      userArea.innerHTML = `
        <button id="loginBtn" class="link-button">登录</button>
        <button id="registerBtn" class="link-button">注册</button>
      `;
      mainContent.style.display = 'none';
      records.style.display = 'none';
      loginForm.style.display = 'block';
      registerForm.style.display = 'none';
    }
  }

  // 初始化UI
  updateUI();

  // 使用事件委托处理动态生成的登录/注册按钮点击
  userArea.addEventListener('click', (e) => {
    if (e.target.id === 'loginBtn') {
      loginForm.style.display = 'block';
      registerForm.style.display = 'none';
    } else if (e.target.id === 'registerBtn') {
      loginForm.style.display = 'none';
      registerForm.style.display = 'block';
    }
  });

  // 切换表单显示
  document.getElementById('showRegister')?.addEventListener('click', () => {
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';
  });

  document.getElementById('showLogin')?.addEventListener('click', () => {
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
  });

  // 登录表单处理
  document.getElementById('loginButton')?.addEventListener('click', async () => {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    try {
      const data = await request(`${API_BASE_URL}/users/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      if (data.error_code === 0) {
        setToken(data.data.token);
        setUser(data.data.user);
        updateUI();
      } else {
        alert(data.error_info || '登录失败');
      }
    } catch (error) {
      console.error('登录失败:', error);
      alert('登录失败，请重试');
    }
  });

  // 注册表单处理
  document.getElementById('registerButton')?.addEventListener('click', async () => {
    const username = document.getElementById('regUsername').value;
    const password = document.getElementById('regPassword').value;
    const email = document.getElementById('regEmail').value;

    try {
      const data = await request(`${API_BASE_URL}/users/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password, email }),
      });

      if (data.error_code === 0) {
        alert('注册成功！请登录');
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
      } else {
        alert(data.error_info || '注册失败');
      }
    } catch (error) {
      console.error('注册失败:', error);
      alert('注册失败，请重试');
    }
  });

  // 用户信息点击处理（登出）
  document.getElementById('userInfo')?.addEventListener('click', async () => {
    if (confirm('确定要退出登录吗？')) {
      try {
        await request(`${API_BASE_URL}/users/logout`, {
          method: 'POST',
        });
        clearAuth();
        updateUI();
      } catch (error) {
        console.error('退出失败:', error);
      }
    }
  });

  const contentInput = document.getElementById('content');
  const submitButton = document.getElementById('submit');
  const recordsList = document.getElementById('recordsList');

  // 加载最近记录
  loadRecentRecords();

  // 提交表单
  submitButton.addEventListener('click', async () => {
    const content = contentInput.value.trim();

    if (!content) {
      alert('请输入内容！');
      return;
    }

    try {
      await addRecord(content);
      contentInput.value = '';
      loadRecentRecords();
    } catch (error) {
      console.error('保存记录失败:', error);
      alert('保存失败，请重试！');
    }
  });
});

// 添加分页状态
let currentPage = 1;
const pageSize = 10;
let totalRecords = 0;

// 修改获取最近记录函数
async function loadRecentRecords() {
  try {
    // 1. 获取记录ID列表（带分页）
    const listData = await request(
      `${API_BASE_URL}/records?page=${currentPage}&page_size=${pageSize}`
    );
    
    if (listData.error_code !== 0) {
      throw new Error('Failed to fetch record list');
    }
    
    const { ids, total, page, page_size, page_count } = listData.data;
    totalRecords = total;
    
    // 2. 获取所有记录的详细内容和翻译
    const recentRecords = [];
    for (const id of ids) {
      const recordData = await request(`${API_BASE_URL}/records/${id}`);
      if (recordData.error_code !== 0) {
        continue;
      }

      // 获取中文翻译
      const translationData = await request(
        `${API_BASE_URL}/records/${id}/translations?lang=zh`
      );
      
      const record = recordData.data;
      if (translationData.error_code === 0) {
        record.translation = translationData.data.zh;
      }
      
      recentRecords.push(record);
    }
    
    // 3. 更新显示
    const recordsList = document.getElementById('recordsList');
    if (recentRecords.length === 0) {
      recordsList.innerHTML = '<p>暂无记录</p>';
      return;
    }
    
    // 渲染记录列表
    recordsList.innerHTML = recentRecords.map(record => `
      <div class="record-item">
        <div class="action-buttons">
          <button class="action-icon delete-button" data-id="${record.id}">×</button>
          <button class="action-icon translate-button" data-id="${record.id}">
            <svg viewBox="64 64 896 896" width="1em" height="1em" fill="currentColor">
              <path d="M140 188h584v164h76V144c0-17.7-14.3-32-32-32H96c-17.7 0-32 14.3-32 32v736c0 17.7 14.3 32 32 32h544v-76H140V188z"/>
              <path d="M414.3 256h-60.6c-3.4 0-6.4 2.2-7.6 5.4L219 629.4c-.3.8-.4 1.7-.4 2.6 0 4.4 3.6 8 8 8h55.1c3.4 0 6.4-2.2 7.6-5.4L322 540h196.2L550 634.6c1.2 3.2 4.2 5.4 7.6 5.4h55.1c4.4 0 8-3.6 8-8 0-.9-.1-1.8-.4-2.6L493.3 261.4c-1.2-3.2-4.2-5.4-7.6-5.4h-60.6c-3.4 0-6.4 2.2-7.6 5.4L387.7 370.2l-19.8-52.2c-1.2-3.2-4.2-5.4-7.6-5.4zm7.1 168h119.4l-59.7-160-59.7 160zM768 736h-76V344c0-4.4-3.6-8-8-8h-48c-4.4 0-8 3.6-8 8v392h-76c-6.7 0-10.5 7.8-6.3 13l112 141.9c3.2 4.1 9.4 4.1 12.6 0l112-141.9c4.1-5.2.4-13-6.3-13z"/>
            </svg>
          </button>
        </div>
        <div class="record-content">${record.content}</div>
        <div class="record-translation" style="display: none;"></div>
      </div>
    `).join('');

    // 添加分页控件
    const totalPages = Math.ceil(total / page_size);
    const paginationHtml = `
      <div class="pagination">
        <button 
          class="prev-page" 
          ${page <= 1 ? 'disabled' : ''}>上一页</button>
        <span class="pagination-info">第 ${page} 页，共 ${totalPages} 页</span>
        <button 
          class="next-page"
          ${page >= totalPages ? 'disabled' : ''}>下一页</button>
      </div>
    `;
    recordsList.insertAdjacentHTML('beforeend', paginationHtml);

    // 添加分页按钮的事件监听
    const prevButton = recordsList.querySelector('.prev-page');
    const nextButton = recordsList.querySelector('.next-page');

    if (prevButton) {
      prevButton.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage--;
          loadRecentRecords();
        }
      });
    }

    if (nextButton) {
      nextButton.addEventListener('click', () => {
        if (currentPage < totalPages) {
          currentPage++;
          loadRecentRecords();
        }
      });
    }

    // 为所有删除按钮添加点击事件
    const deleteButtons = document.querySelectorAll('.delete-button');
    deleteButtons.forEach(button => {
      button.addEventListener('click', async (e) => {
        const recordId = e.target.dataset.id;
        if (confirm('确定要删除这条记录吗？')) {
          try {
            await deleteRecord(recordId);
            // 删除成功后重新加载当前页
            loadRecentRecords();
          } catch (error) {
            console.error('删除记录失败:', error);
            alert('删除失败，请重试');
          }
        }
      });
    });

    // 添加翻译按钮的事件监听
    const translateButtons = document.querySelectorAll('.translate-button');
    translateButtons.forEach(button => {
      button.addEventListener('click', async (e) => {
        const recordId = e.target.closest('.translate-button').dataset.id;
        const recordItem = e.target.closest('.record-item');
        const translationDiv = recordItem.querySelector('.record-translation');
        const translateButton = recordItem.querySelector('.translate-button');

        try {
          // 如果已经有翻译，则切换显示/隐藏
          if (translationDiv.textContent) {
            const isVisible = translationDiv.style.display !== 'none';
            translationDiv.style.display = isVisible ? 'none' : 'block';
            translateButton.classList.toggle('active', !isVisible);
            return;
          }

          // 添加加载状态
          translateButton.classList.add('active');
          translateButton.style.opacity = '0.5';

          // 获取翻译
          const translationData = await request(
            `${API_BASE_URL}/records/${recordId}/translations?lang=zh`
          );

          if (translationData.error_code === 0) {
            translationDiv.textContent = translationData.data.zh;
            translationDiv.style.display = 'block';
          } else {
            alert('获取翻译失败');
          }
        } catch (error) {
          console.error('获取翻译失败:', error);
          alert('获取翻译失败，请重试');
        } finally {
          // 恢复按钮状态
          translateButton.style.opacity = '1';
        }
      });
    });
  } catch (error) {
    console.error('加载记录失败:', error);
    recordsList.innerHTML = '<p>加载失败，请重试</p>';
  }
}

// 添加页码切换函数
window.changePage = async (newPage) => {
  currentPage = newPage;
  await loadRecentRecords();
};

// 添加记录后跳转到第一页
async function addRecord(content) {
  const data = await request(`${API_BASE_URL}/records`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      content: content
    }),
  });

  if (data.error_code !== 0) {
    throw new Error(data.error_info || 'Failed to add record');
  }

  // 添加成功后重置到第一页
  currentPage = 1;
  await loadRecentRecords();
  return data;
}

// 添加删除记录函数
async function deleteRecord(id) {
  const data = await request(`${API_BASE_URL}/records`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'x-delete-none-existent-as-success': 'true'
    },
    body: JSON.stringify({
      ids: [parseInt(id)]
    }),
  });

  if (data.error_code !== 0) {
    throw new Error(data.error_info || 'Failed to delete record');
  }

  return data;
} 