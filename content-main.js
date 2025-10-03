/**
 * AI简历智能填写插件 - Content Script 主入口
 * 整合所有模块，提供完整的表单分析和填写功能
 */

class AIResumePlugin {
  constructor() {
    this.isInitialized = false;
    this.eventBus = null;
    this.configManager = null;
    this.visualAnalyzer = null;
    this.fieldMatcher = null;
    this.statusPanel = null;

    this.currentWebsite = null;
    this.analysisInProgress = false;
    this.lastAnalysisResult = null;

    console.log('🚀 AI简历填写插件启动');
  }

  /**
   * 初始化插件
   */
  async initialize() {
    if (this.isInitialized) {
      return;
    }

    console.log('🔧 初始化AI简历填写插件');

    try {
      // 初始化核心模块
      await this.initializeCore();

      // 检测当前网站
      await this.detectWebsite();

      // 设置事件监听
      this.setupEventListeners();

      // 初始化UI
      await this.initializeUI();

      // 自动分析检查
      this.checkAutoAnalysis();

      this.isInitialized = true;
      console.log('✅ AI简历填写插件初始化完成');

    } catch (error) {
      console.error('❌ 插件初始化失败:', error);
      this.showError('插件初始化失败: ' + error.message);
    }
  }

  /**
   * 初始化核心模块
   */
  async initializeCore() {
    console.log('📦 初始化核心模块');

    // 获取模块实例
    this.eventBus = EventBus.getInstance();
    this.configManager = ConfigManager.getInstance();
    this.visualAnalyzer = VisualAnalyzer.getInstance();
    this.fieldMatcher = FieldMatcher.getInstance();

    // 初始化配置管理器
    await this.configManager.initialize();

    console.log('✅ 核心模块初始化完成');
  }

  /**
   * 检测当前网站
   */
  async detectWebsite() {
    this.currentWebsite = this.getCurrentWebsite();

    console.log('🔍 网站检测结果:', this.currentWebsite);

    // 监听页面变化
    this.observePageChanges();
  }

  /**
   * 获取当前网站信息 (简化版)
   */
  getCurrentWebsite() {
    return {
      hostname: window.location.hostname,
      pathname: window.location.pathname,
      url: window.location.href,
      name: window.location.hostname,
      type: 'general',
      supported: true
    };
  }

  /**
   * 检测表单 (简化版)
   */
  detectForms() {
    const forms = document.querySelectorAll('form');
    const inputs = document.querySelectorAll('input, textarea, select');

    return {
      formCount: forms.length,
      inputCount: inputs.length,
      forms: Array.from(forms)
    };
  }

  /**
   * 获取分析建议 (简化版)
   */
  getAnalysisRecommendation() {
    const forms = this.detectForms();

    if (forms.inputCount === 0) {
      return {
        shouldAnalyze: false,
        confidence: 0,
        reason: '当前页面未发现可填写的表单'
      };
    }

    if (forms.inputCount >= 3) {
      return {
        shouldAnalyze: true,
        confidence: 0.8,
        reason: `检测到表单（${forms.inputCount}个字段），建议进行AI分析`
      };
    }

    return {
      shouldAnalyze: true,
      confidence: 0.5,
      reason: `检测到少量表单字段（${forms.inputCount}个），可以尝试分析`
    };
  }

  /**
   * 监听页面变化 (简化版)
   */
  observePageChanges() {
    let currentUrl = window.location.href;

    // URL变化监听
    setInterval(() => {
      if (window.location.href !== currentUrl) {
        const oldUrl = currentUrl;
        currentUrl = window.location.href;

        this.handlePageChange('url_change', {
          oldUrl,
          newUrl: currentUrl,
          website: this.getCurrentWebsite()
        });
      }
    }, 1000);

    // DOM变化监听
    const observer = new MutationObserver((mutations) => {
      let hasFormChanges = false;

      mutations.forEach((mutation) => {
        if (mutation.type === 'childList') {
          const addedNodes = Array.from(mutation.addedNodes);
          const removedNodes = Array.from(mutation.removedNodes);

          const hasFormElements = [...addedNodes, ...removedNodes].some(node =>
            node.nodeType === Node.ELEMENT_NODE &&
            (node.tagName === 'FORM' || node.querySelector && node.querySelector('form, input, textarea, select'))
          );

          if (hasFormElements) {
            hasFormChanges = true;
          }
        }
      });

      if (hasFormChanges) {
        this.handlePageChange('form_change', {
          forms: this.detectForms()
        });
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  /**
   * 设置事件监听
   */
  setupEventListeners() {
    console.log('📡 设置事件监听器');

    // 分析相关事件
    this.eventBus.on('analysis-started', this.handleAnalysisStarted.bind(this));
    this.eventBus.on('analysis-completed', this.handleAnalysisCompleted.bind(this));
    this.eventBus.on('analysis-failed', this.handleAnalysisFailed.bind(this));

    // 填写相关事件
    this.eventBus.on('fill-execution-started', this.handleFillStarted.bind(this));
    this.eventBus.on('fill-execution-completed', this.handleFillCompleted.bind(this));
    this.eventBus.on('fill-action-completed', this.handleFillActionCompleted.bind(this));

    // 配置变更事件
    this.eventBus.on('user-preferences-updated', this.handleConfigUpdated.bind(this));

    // 监听来自popup的消息
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // 异步响应
    });

    // 页面卸载时清理
    window.addEventListener('beforeunload', () => {
      this.cleanup();
    });
  }

  /**
   * 初始化UI
   */
  async initializeUI() {
    // UI组件将在后续创建
    console.log('🎨 UI组件准备就绪');
  }

  /**
   * 检查是否自动分析
   */
  checkAutoAnalysis() {
    const recommendation = this.getAnalysisRecommendation();

    if (recommendation.shouldAnalyze && recommendation.confidence > 0.7) {
      console.log('💡 建议自动分析:', recommendation);

      // 延迟一段时间后提示用户
      setTimeout(() => {
        this.showAnalysisRecommendation(recommendation);
      }, 3000);
    }
  }

  /**
   * 显示分析建议
   */
  showAnalysisRecommendation(recommendation) {
    // 创建推荐提示UI
    const notification = this.createNotification({
      type: 'recommendation',
      title: '🤖 AI分析建议',
      message: recommendation.reason,
      actions: [
        {
          text: '立即分析',
          primary: true,
          callback: () => this.startAnalysis()
        },
        {
          text: '忽略',
          callback: () => notification.remove()
        }
      ],
      duration: 10000
    });
  }

  /**
   * 开始表单分析
   */
  async startAnalysis(options = {}) {
    if (this.analysisInProgress) {
      console.warn('⚠️ 分析正在进行中');
      return;
    }

    try {
      console.log('🔍 开始表单分析');
      this.analysisInProgress = true;

      // 显示进度提示
      const progressNotification = this.createNotification({
        type: 'progress',
        title: '🔍 正在分析表单',
        message: '请稍候，AI正在分析页面结构...',
        persistent: true
      });

      // 执行分析
      const result = await this.visualAnalyzer.analyzeForm(options);

      // 移除进度提示
      progressNotification.remove();

      // 处理分析结果
      this.lastAnalysisResult = result;

      if (result.success && result.fields.length > 0) {
        this.showAnalysisResults(result);
      } else {
        this.showAnalysisError(result.error || '未找到可填写的字段');
      }

    } catch (error) {
      console.error('❌ 分析失败:', error);
      this.showAnalysisError(error.message);
    } finally {
      this.analysisInProgress = false;
    }
  }

  /**
   * 显示分析结果
   */
  showAnalysisResults(result) {
    const message = `找到 ${result.fields.length} 个可填写字段，匹配率 ${(result.stats.success_rate * 100).toFixed(1)}%`;

    const notification = this.createNotification({
      type: 'success',
      title: '✅ 分析完成',
      message,
      actions: [
        {
          text: '开始填写',
          primary: true,
          callback: () => this.startAutoFill()
        },
        {
          text: '查看详情',
          callback: () => this.showAnalysisDetails(result)
        }
      ],
      duration: 15000
    });
  }

  /**
   * 开始自动填写
   */
  async startAutoFill() {
    if (!this.lastAnalysisResult || !this.lastAnalysisResult.fillActions) {
      this.showError('没有可用的填写数据，请先进行分析');
      return;
    }

    try {
      console.log('📝 开始自动填写');

      const progressNotification = this.createNotification({
        type: 'progress',
        title: '📝 正在填写表单',
        message: '请稍候，正在自动填写字段...',
        persistent: true
      });

      // 执行填写
      const fillResult = await this.fieldMatcher.executeFillActions(
        this.lastAnalysisResult.fillActions,
        {
          delay: 200,
          scrollToElement: true,
          highlightElement: true,
          skipOnError: true
        }
      );

      progressNotification.remove();

      // 显示填写结果
      this.showFillResults(fillResult);

    } catch (error) {
      console.error('❌ 填写失败:', error);
      this.showError('填写失败: ' + error.message);
    }
  }

  /**
   * 显示填写结果
   */
  showFillResults(fillResult) {
    const message = `成功填写 ${fillResult.successful}/${fillResult.total} 个字段`;

    const notification = this.createNotification({
      type: fillResult.successRate > 0.8 ? 'success' : 'warning',
      title: fillResult.success ? '✅ 填写完成' : '⚠️ 部分完成',
      message,
      actions: [
        {
          text: '查看详情',
          callback: () => this.showFillDetails(fillResult)
        }
      ],
      duration: 8000
    });
  }

  /**
   * 处理页面变化
   */
  handlePageChange(changeType, data) {
    console.log(`🔄 页面变化: ${changeType}`, data);

    if (changeType === 'url_change') {
      // URL变化，重新检测网站
      this.currentWebsite = data.website;
      this.lastAnalysisResult = null;

      // 检查新页面是否需要分析
      setTimeout(() => {
        this.checkAutoAnalysis();
      }, 2000);
    }

    if (changeType === 'form_change') {
      // 表单变化，清除之前的分析结果
      this.lastAnalysisResult = null;
    }
  }

  /**
   * 处理分析开始事件
   */
  handleAnalysisStarted(data) {
    console.log('📊 分析开始:', data);
  }

  /**
   * 处理分析完成事件
   */
  handleAnalysisCompleted(data) {
    console.log('✅ 分析完成:', data);
  }

  /**
   * 处理分析失败事件
   */
  handleAnalysisFailed(data) {
    console.log('❌ 分析失败:', data);
  }

  /**
   * 处理填写开始事件
   */
  handleFillStarted(data) {
    console.log('📝 填写开始:', data);
  }

  /**
   * 处理填写完成事件
   */
  handleFillCompleted(data) {
    console.log('✅ 填写完成:', data);
  }

  /**
   * 处理单个填写操作完成
   */
  handleFillActionCompleted(data) {
    console.log(`📝 字段填写完成 [${data.index + 1}/${data.action.length}]:`, data.result);
  }

  /**
   * 处理配置更新
   */
  handleConfigUpdated(data) {
    console.log('⚙️ 配置已更新:', data);
  }

  /**
   * 处理来自popup的消息
   */
  async handleMessage(message, sender, sendResponse) {
    console.log('📨 收到消息:', message);

    try {
      switch (message.action) {
        case 'get_status':
          sendResponse(await this.getPluginStatus());
          break;

        case 'start_analysis':
          await this.startAnalysis(message.options);
          sendResponse({ success: true });
          break;

        case 'start_fill':
          await this.startAutoFill();
          sendResponse({ success: true });
          break;

        case 'get_analysis_result':
          sendResponse({
            success: true,
            result: this.lastAnalysisResult
          });
          break;

        case 'clear_history':
          await this.visualAnalyzer.clearAnalysisHistory();
          await this.fieldMatcher.clearFillResults();
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ success: false, error: '未知操作' });
      }
    } catch (error) {
      console.error('❌ 处理消息失败:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  /**
   * 获取插件状态
   */
  async getPluginStatus() {
    return {
      initialized: this.isInitialized,
      website: this.currentWebsite,
      analysisInProgress: this.analysisInProgress,
      hasAnalysisResult: !!this.lastAnalysisResult,
      analyzerStatus: this.visualAnalyzer.getStatus(),
      matcherStatus: this.fieldMatcher.getStatus(),
      forms: this.detectForms()
    };
  }

  /**
   * 创建通知
   */
  createNotification(options) {
    const notification = document.createElement('div');
    notification.className = 'ai-resume-notification';
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: white;
      border: 1px solid #ddd;
      border-radius: 8px;
      padding: 16px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 10000;
      max-width: 350px;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 14px;
    `;

    const title = document.createElement('div');
    title.textContent = options.title;
    title.style.cssText = `
      font-weight: bold;
      margin-bottom: 8px;
      color: #333;
    `;

    const message = document.createElement('div');
    message.textContent = options.message;
    message.style.cssText = `
      color: #666;
      margin-bottom: 12px;
      line-height: 1.4;
    `;

    notification.appendChild(title);
    notification.appendChild(message);

    // 添加操作按钮
    if (options.actions) {
      const actionsContainer = document.createElement('div');
      actionsContainer.style.cssText = `
        display: flex;
        gap: 8px;
        justify-content: flex-end;
      `;

      options.actions.forEach(action => {
        const button = document.createElement('button');
        button.textContent = action.text;
        button.style.cssText = `
          padding: 6px 12px;
          border: 1px solid ${action.primary ? '#1890ff' : '#ddd'};
          background: ${action.primary ? '#1890ff' : 'white'};
          color: ${action.primary ? 'white' : '#333'};
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
        `;

        button.onclick = () => {
          action.callback();
          if (!options.persistent) {
            notification.remove();
          }
        };

        actionsContainer.appendChild(button);
      });

      notification.appendChild(actionsContainer);
    }

    document.body.appendChild(notification);

    // 自动隐藏
    if (!options.persistent && options.duration) {
      setTimeout(() => {
        if (notification.parentNode) {
          notification.remove();
        }
      }, options.duration);
    }

    return notification;
  }

  /**
   * 显示错误消息
   */
  showError(message) {
    this.createNotification({
      type: 'error',
      title: '❌ 错误',
      message,
      duration: 5000
    });
  }

  /**
   * 显示分析错误
   */
  showAnalysisError(error) {
    this.createNotification({
      type: 'error',
      title: '❌ 分析失败',
      message: error,
      actions: [
        {
          text: '重试',
          primary: true,
          callback: () => this.startAnalysis()
        }
      ],
      duration: 8000
    });
  }

  /**
   * 显示分析详情
   */
  showAnalysisDetails(result) {
    console.log('📊 分析详情:', result);
    // 这里可以创建详细的分析结果界面
  }

  /**
   * 显示填写详情
   */
  showFillDetails(fillResult) {
    console.log('📝 填写详情:', fillResult);
    // 这里可以创建详细的填写结果界面
  }

  /**
   * 清理资源
   */
  cleanup() {
    console.log('🧹 清理插件资源');

    // 移除事件监听器
    this.eventBus?.clear();

    // 清理UI元素
    const notifications = document.querySelectorAll('.ai-resume-notification');
    notifications.forEach(notification => notification.remove());
  }
}

// 等待DOM加载完成后初始化插件
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializePlugin);
} else {
  initializePlugin();
}

function initializePlugin() {
  // 创建全局插件实例
  window.aiResumePlugin = new AIResumePlugin();

  // 延迟初始化，确保所有模块都已加载
  setTimeout(() => {
    window.aiResumePlugin.initialize();
  }, 1000);
}

// 导出插件类（用于调试）
window.AIResumePlugin = AIResumePlugin;
