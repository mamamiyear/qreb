export const processUrl = async (url) => {
  // 实现URL处理逻辑
  // 这里可以复用 chrome 插件中的处理逻辑
  try {
    // 基本的URL处理
    const processedUrl = new URL(url);
    
    // 移除不必要的参数
    const searchParams = new URLSearchParams(processedUrl.search);
    const unnecessaryParams = ['utm_source', 'utm_medium', 'utm_campaign'];
    
    unnecessaryParams.forEach(param => {
      searchParams.delete(param);
    });
    
    processedUrl.search = searchParams.toString();
    
    return processedUrl.toString();
  } catch (error) {
    throw new Error('无效的URL');
  }
}; 