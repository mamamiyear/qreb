const API_BASE_URL = 'http://localhost:10089/api';

document.addEventListener('DOMContentLoaded', function() {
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

// 获取最近记录
async function loadRecentRecords() {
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
    
    // 3. 更新显示
    const recordsList = document.getElementById('recordsList');
    if (recentRecords.length === 0) {
      recordsList.innerHTML = '<p>暂无记录</p>';
      return;
    }
    
    recordsList.innerHTML = recentRecords.map(record => `
      <div class="record-item">
        <div class="record-content">${record.content}</div>
        ${record.translation ? `<div class="record-translation">${record.translation}</div>` : ''}
      </div>
    `).join('');
  } catch (error) {
    console.error('加载记录失败:', error);
    recordsList.innerHTML = '<p>加载失败，请重试</p>';
  }
}

// 添加新记录
async function addRecord(content) {
  const response = await fetch(`${API_BASE_URL}/records`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      content: content
    }),
  });

  if (!response.ok) {
    throw new Error('Failed to add record');
  }

  return response.json();
} 