// 滑动手势处理工具
// 用于移动端实现左右滑动显示操作按钮的功能

/**
 * 初始化滑动手势处理
 * @param {HTMLElement} element - 需要添加滑动手势的元素
 * @param {Function} onSwipeLeft - 向左滑动的回调函数
 * @param {Function} onSwipeRight - 向右滑动的回调函数
 * @param {Object} options - 配置选项
 * @param {number} options.threshold - 滑动阈值，默认为50px
 * @param {boolean} options.preventScroll - 是否阻止页面滚动，默认为true
 * @returns {Object} - 包含清理函数的对象
 */
export const initSwipeHandler = (element, onSwipeLeft, onSwipeRight, options = {}) => {
  if (!element) return { cleanup: () => {} };
  
  const threshold = options.threshold || 50; // 滑动阈值，默认50px
  const preventScroll = options.preventScroll !== false; // 默认阻止页面滚动
  
  let startX = 0;
  let startY = 0;
  let currentX = 0;
  let currentY = 0;
  let isMoving = false;
  
  // 触摸开始事件处理函数
  const handleTouchStart = (e) => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    currentX = startX;
    currentY = startY;
    isMoving = true;
  };
  
  // 触摸移动事件处理函数
  const handleTouchMove = (e) => {
    if (!isMoving) return;
    
    currentX = e.touches[0].clientX;
    currentY = e.touches[0].clientY;
    
    // 计算水平和垂直方向的移动距离
    const diffX = currentX - startX;
    const diffY = currentY - startY;
    
    // 如果水平移动距离大于垂直移动距离，且水平移动距离超过阈值，则阻止页面滚动
    if (preventScroll && Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > threshold / 2) {
      e.preventDefault();
    }
  };
  
  // 触摸结束事件处理函数
  const handleTouchEnd = (e) => {
    if (!isMoving) return;
    
    const diffX = currentX - startX;
    const diffY = currentY - startY;
    
    // 如果水平移动距离大于垂直移动距离，且水平移动距离超过阈值，则触发滑动事件
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > threshold) {
      if (diffX > 0) {
        // 向右滑动
        onSwipeRight && onSwipeRight(element);
      } else {
        // 向左滑动
        onSwipeLeft && onSwipeLeft(element);
      }
    }
    
    isMoving = false;
  };
  
  // 添加事件监听器
  element.addEventListener('touchstart', handleTouchStart, { passive: false });
  element.addEventListener('touchmove', handleTouchMove, { passive: false });
  element.addEventListener('touchend', handleTouchEnd, { passive: false });
  
  // 返回清理函数
  return {
    cleanup: () => {
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
    }
  };
};

/**
 * 检测是否为移动设备
 * @returns {boolean} - 是否为移动设备
 */
export const isMobileDevice = () => {
  return window.innerWidth <= 768 || 
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
};