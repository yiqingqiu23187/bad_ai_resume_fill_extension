/**
 * FieldMatcher - 字段匹配器
 * 负责处理表单字段的智能匹配和自动填写
 */
class FieldMatcher {
  constructor() {
    this.fillHistory = [];
    this.fillResults = new Map();
    this.eventBus = EventBus.getInstance();
    this.configManager = ConfigManager.getInstance();
  }

  /**
   * 单例模式
   */
  static getInstance() {
    if (!FieldMatcher.instance) {
      FieldMatcher.instance = new FieldMatcher();
    }
    return FieldMatcher.instance;
  }

  /**
   * 执行填写操作
   */
  async executeFillActions(fillActions, options = {}) {
    console.log('📝 开始执行表单填写', { actionsCount: fillActions.length });

    const defaultOptions = {
      delay: 200,
      scrollToElement: true,
      highlightElement: true,
      skipOnError: true,
      retryAttempts: 2
    };

    const opts = { ...defaultOptions, ...options };

    // 准备填写结果统计
    const fillResult = {
      startTime: Date.now(),
      endTime: null,
      total: fillActions.length,
      successful: 0,
      failed: 0,
      errors: [],
      results: [],
      success: false,
      successRate: 0
    };

    // 发布填写开始事件
    this.eventBus.emit('fill-execution-started', {
      actions: fillActions,
      options: opts
    });

    try {
      // 逐个执行填写操作
      for (let i = 0; i < fillActions.length; i++) {
        const action = fillActions[i];
        console.log(`📝 填写字段 ${i + 1}/${fillActions.length}:`, action);

        try {
          const actionResult = await this.executeSingleFillAction(action, opts);

          fillResult.results.push({
            index: i,
            action,
            success: actionResult.success,
            error: actionResult.error,
            duration: actionResult.duration
          });

          if (actionResult.success) {
            fillResult.successful++;
          } else {
            fillResult.failed++;
            fillResult.errors.push({
              index: i,
              action,
              error: actionResult.error
            });
          }

          // 发布单个操作完成事件
          this.eventBus.emit('fill-action-completed', {
            index: i,
            action,
            result: actionResult,
            progress: {
              completed: i + 1,
              total: fillActions.length,
              percentage: Math.round(((i + 1) / fillActions.length) * 100)
            }
          });

          // 操作间延迟
          if (i < fillActions.length - 1 && opts.delay > 0) {
            await this.sleep(opts.delay);
          }

        } catch (error) {
          console.error(`❌ 填写字段失败 [${i + 1}]:`, error);

          fillResult.failed++;
          fillResult.errors.push({
            index: i,
            action,
            error: error.message
          });

          fillResult.results.push({
            index: i,
            action,
            success: false,
            error: error.message,
            duration: 0
          });

          // 如果配置为遇到错误跳过，继续执行
          if (!opts.skipOnError) {
            throw error;
          }
        }
      }

    } catch (error) {
      console.error('❌ 填写执行过程中发生严重错误:', error);
      fillResult.errors.push({
        type: 'execution_error',
        error: error.message
      });
    } finally {
      // 完成填写统计
      fillResult.endTime = Date.now();
      fillResult.duration = fillResult.endTime - fillResult.startTime;
      fillResult.successRate = fillResult.total > 0 ? fillResult.successful / fillResult.total : 0;
      fillResult.success = fillResult.successRate > 0.5; // 超过50%成功率认为整体成功

      // 保存填写历史
      this.saveFillResult(fillResult);

      // 发布填写完成事件
      this.eventBus.emit('fill-execution-completed', fillResult);

      console.log('✅ 表单填写完成', {
        successful: fillResult.successful,
        failed: fillResult.failed,
        successRate: `${(fillResult.successRate * 100).toFixed(1)}%`,
        duration: `${fillResult.duration}ms`
      });
    }

    return fillResult;
  }

  /**
   * 执行单个填写操作
   */
  async executeSingleFillAction(action, options = {}) {
    const startTime = Date.now();

    try {
      console.log(`🎯 执行填写操作:`, action);

      // 查找目标元素
      const element = await this.findTargetElement(action.selector, options);
      if (!element) {
        throw new Error(`未找到目标元素: ${action.selector}`);
      }

      // 滚动到元素
      if (options.scrollToElement) {
        DOMUtils.scrollToElement(element);
        await this.sleep(100); // 等待滚动完成
      }

      // 高亮元素
      let removeHighlight = null;
      if (options.highlightElement) {
        removeHighlight = DOMUtils.highlightElement(element, {
          duration: 2000,
          color: '#00b894'
        });
      }

      // 执行填写
      const fillSuccess = await this.fillElement(element, action.value, action.type);

      if (!fillSuccess) {
        throw new Error('字段填写失败');
      }

      // 验证填写结果
      const verification = await this.verifyFillResult(element, action.value);
      if (!verification.success) {
        console.warn('⚠️ 填写验证失败:', verification.message);
      }

      const duration = Date.now() - startTime;

      console.log(`✅ 字段填写成功: ${action.label} = "${action.value}" (${duration}ms)`);

      return {
        success: true,
        duration,
        element,
        verification
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`❌ 字段填写失败:`, error);

      return {
        success: false,
        duration,
        error: error.message
      };
    }
  }

  /**
   * 查找目标元素
   */
  async findTargetElement(selector, options = {}) {
    try {
      // 首先尝试直接查找
      let element = DOMUtils.querySelector(selector);

      if (element && DOMUtils.isVisible(element)) {
        return element;
      }

      // 如果没找到，等待元素出现
      if (!element) {
        try {
          element = await DOMUtils.waitForElement(selector, 3000);
        } catch (error) {
          console.warn('⚠️ 等待元素超时:', selector);
        }
      }

      // 最后检查元素是否可见和可操作
      if (element) {
        if (!DOMUtils.isVisible(element)) {
          console.warn('⚠️ 元素不可见:', selector);
          return null;
        }

        if (element.disabled || element.readOnly) {
          console.warn('⚠️ 元素不可编辑:', selector);
          return null;
        }

        return element;
      }

      return null;

    } catch (error) {
      console.error('❌ 查找元素失败:', error);
      return null;
    }
  }

  /**
   * 填写元素值
   */
  async fillElement(element, value, type = 'input') {
    try {
      const tagName = element.tagName.toLowerCase();
      const inputType = element.type?.toLowerCase();

      console.log(`📝 填写 ${tagName}[${inputType}]: "${value}"`);

      switch (tagName) {
        case 'input':
          return await this.fillInputElement(element, value, inputType);

        case 'textarea':
          return await this.fillTextareaElement(element, value);

        case 'select':
          return await this.fillSelectElement(element, value);

        default:
          console.warn(`⚠️ 不支持的元素类型: ${tagName}`);
          return false;
      }

    } catch (error) {
      console.error('❌ 填写元素失败:', error);
      return false;
    }
  }

  /**
   * 填写input元素
   */
  async fillInputElement(element, value, inputType) {
    switch (inputType) {
      case 'text':
      case 'email':
      case 'tel':
      case 'password':
      case 'url':
      case 'search':
        return await DOMUtils.setFieldValue(element, value, {
          triggerEvents: true,
          clearFirst: true,
          delay: 50
        });

      case 'number':
        const numValue = parseFloat(value) || 0;
        return await DOMUtils.setFieldValue(element, numValue.toString(), {
          triggerEvents: true,
          clearFirst: true
        });

      case 'date':
        // 尝试格式化日期
        const dateValue = this.formatDateValue(value);
        return await DOMUtils.setFieldValue(element, dateValue, {
          triggerEvents: true,
          clearFirst: true
        });

      case 'checkbox':
        const isChecked = this.parseBooleanValue(value);
        element.checked = isChecked;
        element.dispatchEvent(new Event('change', { bubbles: true }));
        return true;

      case 'radio':
        if (this.parseBooleanValue(value)) {
          element.checked = true;
          element.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return true;

      default:
        console.warn(`⚠️ 不支持的input类型: ${inputType}`);
        return await DOMUtils.setFieldValue(element, value);
    }
  }

  /**
   * 填写textarea元素
   */
  async fillTextareaElement(element, value) {
    return await DOMUtils.setFieldValue(element, value, {
      triggerEvents: true,
      clearFirst: true,
      delay: 100
    });
  }

  /**
   * 填写select元素
   */
  async fillSelectElement(element, value) {
    try {
      // 首先尝试按值匹配
      let option = element.querySelector(`option[value="${value}"]`);

      if (!option) {
        // 按文本内容匹配
        const options = Array.from(element.querySelectorAll('option'));
        option = options.find(opt =>
          opt.textContent.trim() === value ||
          opt.textContent.trim().includes(value) ||
          value.includes(opt.textContent.trim())
        );
      }

      if (!option) {
        // 模糊匹配
        const options = Array.from(element.querySelectorAll('option'));
        option = options.find(opt => {
          const optText = opt.textContent.trim().toLowerCase();
          const valueText = value.toLowerCase();
          return optText.includes(valueText) || valueText.includes(optText);
        });
      }

      if (option) {
        element.value = option.value;
        element.dispatchEvent(new Event('change', { bubbles: true }));
        console.log(`✅ Select选择: "${option.textContent.trim()}"`);
        return true;
      } else {
        console.warn(`⚠️ 未找到匹配的选项: "${value}"`);
        return false;
      }

    } catch (error) {
      console.error('❌ 填写select失败:', error);
      return false;
    }
  }

  /**
   * 验证填写结果
   */
  async verifyFillResult(element, expectedValue) {
    try {
      await this.sleep(100); // 等待值更新

      const actualValue = element.value || '';
      const tagName = element.tagName.toLowerCase();
      const inputType = element.type?.toLowerCase();

      let isValid = false;
      let message = '';

      if (tagName === 'select') {
        const selectedOption = element.selectedOptions[0];
        if (selectedOption) {
          const optionText = selectedOption.textContent.trim();
          isValid = optionText === expectedValue ||
                   optionText.includes(expectedValue) ||
                   expectedValue.includes(optionText);
          message = isValid ? '选项匹配成功' : `期望: ${expectedValue}, 实际: ${optionText}`;
        } else {
          message = '未选择任何选项';
        }
      } else if (inputType === 'checkbox' || inputType === 'radio') {
        const expectedChecked = this.parseBooleanValue(expectedValue);
        isValid = element.checked === expectedChecked;
        message = isValid ? '状态匹配成功' : `期望: ${expectedChecked}, 实际: ${element.checked}`;
      } else {
        isValid = actualValue === expectedValue ||
                 actualValue.includes(expectedValue) ||
                 expectedValue.includes(actualValue);
        message = isValid ? '值匹配成功' : `期望: "${expectedValue}", 实际: "${actualValue}"`;
      }

      return {
        success: isValid,
        message,
        expected: expectedValue,
        actual: actualValue
      };

    } catch (error) {
      return {
        success: false,
        message: `验证失败: ${error.message}`,
        expected: expectedValue,
        actual: ''
      };
    }
  }

  /**
   * 解析布尔值
   */
  parseBooleanValue(value) {
    if (typeof value === 'boolean') {
      return value;
    }

    const strValue = String(value).toLowerCase().trim();
    return ['true', '1', 'yes', 'on', '是', '选中'].includes(strValue);
  }

  /**
   * 格式化日期值
   */
  formatDateValue(value) {
    try {
      const date = new Date(value);
      if (isNaN(date.getTime())) {
        return value; // 如果不是有效日期，返回原值
      }

      // 返回 YYYY-MM-DD 格式
      return date.toISOString().split('T')[0];
    } catch (error) {
      return value;
    }
  }

  /**
   * 保存填写结果
   */
  saveFillResult(fillResult) {
    const historyItem = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      url: window.location.href,
      hostname: window.location.hostname,
      ...fillResult
    };

    this.fillHistory.unshift(historyItem);

    // 限制历史记录数量
    const maxHistory = this.configManager.getUserPreference('max_history_items', 50);
    if (this.fillHistory.length > maxHistory) {
      this.fillHistory = this.fillHistory.slice(0, maxHistory);
    }

    // 保存到存储
    this.saveFillHistoryToStorage();
  }

  /**
   * 保存填写历史到存储
   */
  async saveFillHistoryToStorage() {
    try {
      const saveHistory = this.configManager.getUserPreference('save_analysis_history', true);
      if (saveHistory) {
        await chrome.storage.local.set({
          ai_resume_fill_history: this.fillHistory
        });
      }
    } catch (error) {
      console.error('❌ 保存填写历史失败:', error);
    }
  }

  /**
   * 加载填写历史
   */
  async loadFillHistory() {
    try {
      const result = await chrome.storage.local.get(['ai_resume_fill_history']);
      this.fillHistory = result.ai_resume_fill_history || [];
      console.log(`📚 已加载 ${this.fillHistory.length} 条填写历史`);
    } catch (error) {
      console.error('❌ 加载填写历史失败:', error);
      this.fillHistory = [];
    }
  }

  /**
   * 清除填写历史
   */
  async clearFillHistory() {
    this.fillHistory = [];
    try {
      await chrome.storage.local.remove(['ai_resume_fill_history']);
      console.log('🗑️ 填写历史已清除');
    } catch (error) {
      console.error('❌ 清除填写历史失败:', error);
    }
  }

  /**
   * 获取填写历史
   */
  getFillHistory(limit = 10) {
    return this.fillHistory.slice(0, limit);
  }

  /**
   * 获取填写统计
   */
  getFillStatistics() {
    if (this.fillHistory.length === 0) {
      return {
        totalSessions: 0,
        totalFields: 0,
        successfulFields: 0,
        failedFields: 0,
        averageSuccessRate: 0,
        averageDuration: 0
      };
    }

    const stats = this.fillHistory.reduce((acc, session) => {
      acc.totalSessions++;
      acc.totalFields += session.total;
      acc.successfulFields += session.successful;
      acc.failedFields += session.failed;
      acc.totalDuration += session.duration;
      return acc;
    }, {
      totalSessions: 0,
      totalFields: 0,
      successfulFields: 0,
      failedFields: 0,
      totalDuration: 0
    });

    return {
      ...stats,
      averageSuccessRate: stats.totalFields > 0 ? stats.successfulFields / stats.totalFields : 0,
      averageDuration: stats.totalSessions > 0 ? stats.totalDuration / stats.totalSessions : 0
    };
  }

  /**
   * 清除填写结果
   */
  async clearFillResults() {
    this.fillResults.clear();
    await this.clearFillHistory();
  }

  /**
   * 获取状态信息
   */
  getStatus() {
    const stats = this.getFillStatistics();

    return {
      historyCount: this.fillHistory.length,
      statistics: stats,
      lastFill: this.fillHistory[0] || null
    };
  }

  /**
   * 睡眠函数
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 获取调试信息
   */
  getDebugInfo() {
    return {
      fillHistory: this.fillHistory.slice(0, 5), // 最近5条记录
      statistics: this.getFillStatistics(),
      status: this.getStatus()
    };
  }
}

// 导出全局实例
window.FieldMatcher = FieldMatcher;
