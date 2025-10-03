/**
 * DOMUtils - DOM操作工具类
 * 提供常用的DOM操作和查询功能
 */
class DOMUtils {
  /**
   * 等待DOM就绪
   */
  static waitForDOM() {
    return new Promise(resolve => {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', resolve);
      } else {
        resolve();
      }
    });
  }

  /**
   * 等待元素出现
   */
  static waitForElement(selector, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const element = document.querySelector(selector);
      if (element) {
        resolve(element);
        return;
      }

      const observer = new MutationObserver((mutations, obs) => {
        const element = document.querySelector(selector);
        if (element) {
          obs.disconnect();
          resolve(element);
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true
      });

      // 超时处理
      setTimeout(() => {
        observer.disconnect();
        reject(new Error(`元素未找到: ${selector}`));
      }, timeout);
    });
  }

  /**
   * 安全查询选择器
   */
  static querySelector(selector, parent = document) {
    try {
      return parent.querySelector(selector);
    } catch (error) {
      console.warn(`⚠️ 无效的选择器: ${selector}`, error);
      return null;
    }
  }

  /**
   * 安全查询所有匹配元素
   */
  static querySelectorAll(selector, parent = document) {
    try {
      return Array.from(parent.querySelectorAll(selector));
    } catch (error) {
      console.warn(`⚠️ 无效的选择器: ${selector}`, error);
      return [];
    }
  }

  /**
   * 检查元素是否可见
   */
  static isVisible(element) {
    if (!element) return false;

    const style = window.getComputedStyle(element);
    return style.display !== 'none' &&
           style.visibility !== 'hidden' &&
           style.opacity !== '0' &&
           element.offsetWidth > 0 &&
           element.offsetHeight > 0;
  }

  /**
   * 检查元素是否在视口中
   */
  static isInViewport(element) {
    if (!element) return false;

    const rect = element.getBoundingClientRect();
    return rect.top >= 0 &&
           rect.left >= 0 &&
           rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
           rect.right <= (window.innerWidth || document.documentElement.clientWidth);
  }

  /**
   * 滚动到元素
   */
  static scrollToElement(element, options = {}) {
    if (!element) return;

    const defaultOptions = {
      behavior: 'smooth',
      block: 'center',
      inline: 'nearest'
    };

    element.scrollIntoView({ ...defaultOptions, ...options });
  }

  /**
   * 获取元素的绝对位置
   */
  static getElementPosition(element) {
    if (!element) return null;

    const rect = element.getBoundingClientRect();
    return {
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY,
      width: rect.width,
      height: rect.height,
      top: rect.top + window.scrollY,
      left: rect.left + window.scrollX,
      right: rect.right + window.scrollX,
      bottom: rect.bottom + window.scrollY
    };
  }

  /**
   * 创建元素
   */
  static createElement(tag, attributes = {}, content = '') {
    const element = document.createElement(tag);

    // 设置属性
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === 'className') {
        element.className = value;
      } else if (key === 'style' && typeof value === 'object') {
        Object.assign(element.style, value);
      } else {
        element.setAttribute(key, value);
      }
    });

    // 设置内容
    if (content) {
      if (typeof content === 'string') {
        element.innerHTML = content;
      } else if (content instanceof Node) {
        element.appendChild(content);
      }
    }

    return element;
  }

  /**
   * 安全移除元素
   */
  static removeElement(element) {
    if (element && element.parentNode) {
      element.parentNode.removeChild(element);
    }
  }

  /**
   * 高亮元素
   */
  static highlightElement(element, options = {}) {
    if (!element) return;

    const defaultOptions = {
      color: '#ff6b35',
      duration: 2000,
      className: 'ai-resume-highlight'
    };

    const opts = { ...defaultOptions, ...options };

    // 添加高亮样式
    element.classList.add(opts.className);

    // 如果没有样式，添加默认样式
    if (!document.querySelector(`.${opts.className}-style`)) {
      const style = document.createElement('style');
      style.className = `${opts.className}-style`;
      style.textContent = `
        .${opts.className} {
          outline: 2px solid ${opts.color} !important;
          outline-offset: 2px !important;
          transition: outline 0.3s ease !important;
          position: relative !important;
        }
        .${opts.className}::before {
          content: '';
          position: absolute;
          top: -4px;
          left: -4px;
          right: -4px;
          bottom: -4px;
          background: ${opts.color}20;
          pointer-events: none;
          z-index: 9999;
        }
      `;
      document.head.appendChild(style);
    }

    // 自动移除高亮
    if (opts.duration > 0) {
      setTimeout(() => {
        element.classList.remove(opts.className);
      }, opts.duration);
    }

    return () => element.classList.remove(opts.className);
  }

  /**
   * 获取表单字段信息
   */
  static getFormFieldInfo(element) {
    if (!element) return null;

    const info = {
      element,
      name: element.name || '',
      id: element.id || '',
      type: element.type || element.tagName.toLowerCase(),
      value: element.value || '',
      placeholder: element.placeholder || '',
      required: element.required || false,
      disabled: element.disabled || false,
      readonly: element.readOnly || false,
      labels: [],
      selector: this.generateSelector(element)
    };

    // 查找关联的label
    info.labels = this.findAssociatedLabels(element);

    return info;
  }

  /**
   * 查找关联的label元素
   */
  static findAssociatedLabels(element) {
    const labels = [];

    // 通过for属性关联的label
    if (element.id) {
      const labelsByFor = document.querySelectorAll(`label[for="${element.id}"]`);
      labels.push(...Array.from(labelsByFor));
    }

    // 父级label元素
    let parent = element.parentElement;
    while (parent) {
      if (parent.tagName === 'LABEL') {
        labels.push(parent);
        break;
      }
      parent = parent.parentElement;
    }

    // 临近的label元素
    const siblings = Array.from(element.parentElement?.children || []);
    const elementIndex = siblings.indexOf(element);

    // 查找前面的label
    for (let i = elementIndex - 1; i >= 0; i--) {
      const sibling = siblings[i];
      if (sibling.tagName === 'LABEL') {
        labels.push(sibling);
        break;
      }
      if (sibling.tagName !== 'BR' && sibling.textContent.trim()) {
        break; // 遇到其他内容就停止
      }
    }

    return labels.map(label => ({
      element: label,
      text: label.textContent.trim(),
      for: label.getAttribute('for')
    }));
  }

  /**
   * 生成元素选择器
   */
  static generateSelector(element) {
    if (!element) return '';

    // 优先使用ID
    if (element.id) {
      return `#${element.id}`;
    }

    // 使用name属性
    if (element.name) {
      return `${element.tagName.toLowerCase()}[name="${element.name}"]`;
    }

    // 使用类名
    if (element.className) {
      const classes = element.className.split(' ').filter(c => c.trim());
      if (classes.length > 0) {
        return `${element.tagName.toLowerCase()}.${classes.join('.')}`;
      }
    }

    // 使用结构路径
    const path = [];
    let current = element;

    while (current && current !== document.body) {
      let selector = current.tagName.toLowerCase();

      // 添加nth-child
      if (current.parentElement) {
        const siblings = Array.from(current.parentElement.children);
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-child(${index})`;
      }

      path.unshift(selector);
      current = current.parentElement;
    }

    return path.join(' > ');
  }

  /**
   * 检测表单元素
   */
  static detectFormElements(container = document) {
    const formElements = [];
    const selectors = [
      'input:not([type="hidden"]):not([type="submit"]):not([type="button"])',
      'textarea',
      'select'
    ];

    selectors.forEach(selector => {
      const elements = this.querySelectorAll(selector, container);
      elements.forEach(element => {
        if (this.isVisible(element)) {
          formElements.push(this.getFormFieldInfo(element));
        }
      });
    });

    return formElements;
  }

  /**
   * 设置表单字段值
   */
  static async setFieldValue(element, value, options = {}) {
    if (!element) return false;

    const defaultOptions = {
      triggerEvents: true,
      clearFirst: true,
      delay: 0
    };

    const opts = { ...defaultOptions, ...options };

    try {
      // 聚焦元素
      if (opts.triggerEvents) {
        element.focus();
      }

      // 清空现有值
      if (opts.clearFirst) {
        element.value = '';
      }

      // 延迟
      if (opts.delay > 0) {
        await new Promise(resolve => setTimeout(resolve, opts.delay));
      }

      // 设置值
      element.value = value;

      // 触发事件
      if (opts.triggerEvents) {
        const events = ['input', 'change', 'blur'];
        events.forEach(eventType => {
          element.dispatchEvent(new Event(eventType, { bubbles: true }));
        });
      }

      return true;

    } catch (error) {
      console.error('❌ 设置字段值失败:', error);
      return false;
    }
  }

  /**
   * 监听DOM变化
   */
  static observeDOM(callback, options = {}) {
    const defaultOptions = {
      childList: true,
      subtree: true,
      attributes: false,
      attributeOldValue: false,
      characterData: false,
      characterDataOldValue: false
    };

    const opts = { ...defaultOptions, ...options };

    const observer = new MutationObserver(callback);
    observer.observe(document.body, opts);

    return observer;
  }

  /**
   * 防抖函数
   */
  static debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  /**
   * 节流函数
   */
  static throttle(func, limit) {
    let inThrottle;
    return function executedFunction(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  }
}

// 导出全局实例
window.DOMUtils = DOMUtils;
