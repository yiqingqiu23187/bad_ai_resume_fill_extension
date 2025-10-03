/**
 * EventBus - 事件总线
 * 提供模块间的解耦通信机制
 */
class EventBus {
  constructor() {
    this.events = new Map();
    this.maxListeners = 100; // 防止内存泄漏
  }

  /**
   * 单例模式
   */
  static getInstance() {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus();
    }
    return EventBus.instance;
  }

  /**
   * 注册事件监听器
   */
  on(event, callback) {
    if (typeof callback !== 'function') {
      throw new Error('事件回调必须是函数');
    }

    if (!this.events.has(event)) {
      this.events.set(event, []);
    }

    const listeners = this.events.get(event);

    if (listeners.length >= this.maxListeners) {
      console.warn(`⚠️ 事件 "${event}" 的监听器数量已达到最大值 ${this.maxListeners}`);
      return;
    }

    listeners.push(callback);

    // 返回取消监听的函数
    return () => this.off(event, callback);
  }

  /**
   * 注册一次性事件监听器
   */
  once(event, callback) {
    const onceCallback = (...args) => {
      this.off(event, onceCallback);
      callback(...args);
    };

    return this.on(event, onceCallback);
  }

  /**
   * 取消事件监听
   */
  off(event, callback) {
    if (!this.events.has(event)) {
      return;
    }

    const listeners = this.events.get(event);
    const index = listeners.indexOf(callback);

    if (index > -1) {
      listeners.splice(index, 1);
    }

    // 如果没有监听器了，删除事件
    if (listeners.length === 0) {
      this.events.delete(event);
    }
  }

  /**
   * 触发事件
   */
  emit(event, ...args) {
    if (!this.events.has(event)) {
      return false;
    }

    const listeners = this.events.get(event).slice(); // 复制数组避免在迭代中修改

    listeners.forEach(callback => {
      try {
        callback(...args);
      } catch (error) {
        console.error(`❌ 事件监听器执行失败 [${event}]:`, error);
      }
    });

    return true;
  }

  /**
   * 异步触发事件
   */
  async emitAsync(event, ...args) {
    if (!this.events.has(event)) {
      return false;
    }

    const listeners = this.events.get(event).slice();

    for (const callback of listeners) {
      try {
        await callback(...args);
      } catch (error) {
        console.error(`❌ 异步事件监听器执行失败 [${event}]:`, error);
      }
    }

    return true;
  }

  /**
   * 获取事件的监听器数量
   */
  listenerCount(event) {
    return this.events.has(event) ? this.events.get(event).length : 0;
  }

  /**
   * 获取所有事件名称
   */
  eventNames() {
    return Array.from(this.events.keys());
  }

  /**
   * 清除所有事件监听器
   */
  clear() {
    this.events.clear();
  }

  /**
   * 清除指定事件的所有监听器
   */
  removeAllListeners(event) {
    if (event) {
      this.events.delete(event);
    } else {
      this.clear();
    }
  }

  /**
   * 获取调试信息
   */
  getDebugInfo() {
    const info = {};
    for (const [event, listeners] of this.events.entries()) {
      info[event] = listeners.length;
    }
    return info;
  }
}

// 导出全局实例
window.EventBus = EventBus;
