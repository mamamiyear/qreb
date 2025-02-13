// 添加右键菜单选中文本功能
document.addEventListener('mouseup', function(event) {
  const selectedText = window.getSelection().toString().trim();
  if (selectedText) {
    // 可以在这里实现快捷添加功能
    // 比如发送消息给 popup 或直接调用 API
  }
}); 