/**
 * VisualAnalyzer - 视觉分析器
 * 负责与后端API通信，执行表单的视觉分析
 */
class VisualAnalyzer {
  constructor() {
    this.eventBus = EventBus.getInstance();
    this.configManager = ConfigManager.getInstance();
    this.analysisHistory = [];
    this.currentAnalysis = null;
    this.isAnalyzing = false;
  }

  /**
   * 单例模式
   */
  static getInstance() {
    if (!VisualAnalyzer.instance) {
      VisualAnalyzer.instance = new VisualAnalyzer();
    }
    return VisualAnalyzer.instance;
  }

  /**
   * 执行表单分析
   */
  async analyzeForm(options = {}) {
    if (this.isAnalyzing) {
      throw new Error('分析正在进行中，请等待完成');
    }

    console.log('🔍 开始视觉表单分析', options);

    const defaultOptions = {
      html_content: null,
      resume_id: null,
      website_url: window.location.href,
      config: null,
      use_cache: true
    };

    const opts = { ...defaultOptions, ...options };

    try {
      this.isAnalyzing = true;
      this.eventBus.emit('analysis-started', { options: opts });

      // 准备分析数据
      const analysisData = await this.prepareAnalysisData(opts);

      // 调用后端API
      const result = await this.callAnalysisAPI(analysisData);

      // 处理分析结果
      const processedResult = await this.processAnalysisResult(result);

      // 保存分析历史
      this.saveAnalysisResult(processedResult);

      // 发布分析完成事件
      this.eventBus.emit('analysis-completed', processedResult);

      console.log('✅ 表单分析完成', {
        success: processedResult.success,
        fieldsFound: processedResult.fields?.length || 0,
        analysisTime: processedResult.analysis_time
      });

      return processedResult;

    } catch (error) {
      console.error('❌ 表单分析失败:', error);

      const errorResult = {
        success: false,
        error: error.message,
        timestamp: Date.now(),
        website_url: opts.website_url
      };

      this.eventBus.emit('analysis-failed', errorResult);
      throw error;

    } finally {
      this.isAnalyzing = false;
    }
  }

  /**
   * 准备分析数据
   */
  async prepareAnalysisData(options) {
    console.log('📋 准备分析数据');

    const analysisData = {
      website_url: options.website_url,
      timestamp: Date.now()
    };

    // 获取HTML内容
    if (options.html_content) {
      analysisData.html_content = options.html_content;
    } else {
      analysisData.html_content = this.extractPageHTML();
    }

    // 获取简历数据 - 暂时返回空对象，简历数据由background获取
    analysisData.resume_data = {};

    // 获取网站特定配置
    if (options.config) {
      analysisData.config = options.config;
    } else {
      analysisData.config = {};
    }

    console.log('📋 分析数据准备完成', {
      htmlLength: analysisData.html_content?.length || 0,
      hasResume: !!analysisData.resume_data,
      config: Object.keys(analysisData.config || {})
    });

    return analysisData;
  }

  /**
   * 提取页面HTML
   */
  extractPageHTML() {
    try {
      // 获取完整的HTML
      const html = document.documentElement.outerHTML;

      // 可以在这里做一些清理，移除不必要的内容
      // 但为了保持完整性，暂时直接返回完整HTML
      return html;

    } catch (error) {
      console.error('❌ 提取HTML失败:', error);
      return document.body?.innerHTML || '';
    }
  }

  /**
   * 获取简历数据
   */
  async getResumeData(resumeId) {
    try {
      console.log('📄 获取简历数据:', resumeId);

      // 通过background script获取简历数据
      const response = await this.sendMessageToBackground({
        action: 'get_resume',
        resumeId: resumeId
      });

      if (response.success) {
        return response.data;
      } else {
        throw new Error(response.error || '获取简历数据失败');
      }

    } catch (error) {
      console.error('❌ 获取简历数据失败:', error);
      return null;
    }
  }

  /**
   * 获取默认简历数据
   */
  async getDefaultResumeData() {
    try {
      // 获取用户首选的简历ID
      const preferredResumeId = this.configManager.getUserPreference('preferred_resume_id');

      if (preferredResumeId) {
        return await this.getResumeData(preferredResumeId);
      }

      // 获取用户的简历列表，使用第一个
      const response = await this.sendMessageToBackground({
        action: 'get_resumes'
      });

      if (response.success && response.data.length > 0) {
        return response.data[0];
      }

      console.warn('⚠️ 未找到可用的简历数据');
      return null;

    } catch (error) {
      console.error('❌ 获取默认简历数据失败:', error);
      return null;
    }
  }

  /**
   * 调用分析API
   */
  async callAnalysisAPI(analysisData) {
    try {
      console.log('🌐 调用后端分析API');

      const response = await this.sendMessageToBackground({
        action: 'analyze_form',
        data: analysisData
      });

      if (!response.success) {
        throw new Error(response.error || 'API调用失败');
      }

      return response.data;

    } catch (error) {
      console.error('❌ API调用失败:', error);
      throw error;
    }
  }

  /**
   * 处理分析结果
   */
  async processAnalysisResult(rawResult) {
    try {
      console.log('🔄 处理分析结果');

      const result = {
        success: rawResult.success || false,
        website_url: rawResult.website_url || window.location.href,
        analysis_time: rawResult.analysis_time || 0,
        timestamp: Date.now(),
        fields: [],
        fillActions: [],
        stats: {
          total_fields: 0,
          matched_fields: 0,
          success_rate: 0
        },
        phases: rawResult.phase_status || {},
        error: rawResult.error || null
      };

      if (rawResult.success && rawResult.phase_results?.phase4_label_matching?.matching_results) {
        // 从新的4阶段API响应结构中提取匹配结果
        const matchingResults = rawResult.phase_results.phase4_label_matching.matching_results;

        // 处理匹配的字段
        result.fields = matchingResults.map((field, index) => ({
          index,
          label: field.form_field?.label || field.form_field?.name || `字段${index + 1}`,
          selector: field.selector || '',
          value: field.value || '',
          type: field.form_field?.type || field.type || 'input',
          confidence: field.confidence || 0,
          match_type: field.match_type || 'label_matching'
        }));

        // 生成填写操作
        result.fillActions = result.fields.map(field => ({
          selector: field.selector,
          value: field.value,
          type: field.type,
          label: field.label,
          confidence: field.confidence
        }));

        // 统计信息
        result.stats = {
          total_fields: rawResult.statistics?.total_form_fields || result.fields.length,
          matched_fields: rawResult.statistics?.successfully_matched_fields || result.fields.length,
          success_rate: rawResult.statistics?.match_success_rate || 0
        };
      }

      // 设置当前分析结果
      this.currentAnalysis = result;

      return result;

    } catch (error) {
      console.error('❌ 处理分析结果失败:', error);
      throw error;
    }
  }

  /**
   * 保存分析结果
   */
  saveAnalysisResult(result) {
    const historyItem = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      url: result.website_url,
      hostname: new URL(result.website_url).hostname,
      success: result.success,
      fieldsCount: result.fields?.length || 0,
      successRate: result.stats?.success_rate || 0,
      analysisTime: result.analysis_time,
      error: result.error
    };

    this.analysisHistory.unshift(historyItem);

    // 限制历史记录数量
    const maxHistory = this.configManager.getUserPreference('max_history_items', 50);
    if (this.analysisHistory.length > maxHistory) {
      this.analysisHistory = this.analysisHistory.slice(0, maxHistory);
    }

    // 保存到存储
    this.saveAnalysisHistoryToStorage();
  }

  /**
   * 保存分析历史到存储
   */
  async saveAnalysisHistoryToStorage() {
    try {
      const saveHistory = this.configManager.getUserPreference('save_analysis_history', true);
      if (saveHistory) {
        await chrome.storage.local.set({
          ai_resume_analysis_history: this.analysisHistory
        });
      }
    } catch (error) {
      console.error('❌ 保存分析历史失败:', error);
    }
  }

  /**
   * 加载分析历史
   */
  async loadAnalysisHistory() {
    try {
      const result = await chrome.storage.local.get(['ai_resume_analysis_history']);
      this.analysisHistory = result.ai_resume_analysis_history || [];
      console.log(`📚 已加载 ${this.analysisHistory.length} 条分析历史`);
    } catch (error) {
      console.error('❌ 加载分析历史失败:', error);
      this.analysisHistory = [];
    }
  }

  /**
   * 清除分析历史
   */
  async clearAnalysisHistory() {
    this.analysisHistory = [];
    this.currentAnalysis = null;

    try {
      await chrome.storage.local.remove(['ai_resume_analysis_history']);
      console.log('🗑️ 分析历史已清除');
    } catch (error) {
      console.error('❌ 清除分析历史失败:', error);
    }
  }

  /**
   * 获取分析历史
   */
  getAnalysisHistory(limit = 10) {
    return this.analysisHistory.slice(0, limit);
  }

  /**
   * 获取当前分析结果
   */
  getCurrentAnalysis() {
    return this.currentAnalysis;
  }

  /**
   * 获取分析统计
   */
  getAnalysisStatistics() {
    if (this.analysisHistory.length === 0) {
      return {
        totalAnalyses: 0,
        successfulAnalyses: 0,
        failedAnalyses: 0,
        averageSuccessRate: 0,
        averageAnalysisTime: 0,
        averageFieldsCount: 0
      };
    }

    const successfulAnalyses = this.analysisHistory.filter(a => a.success);
    const totalAnalysisTime = this.analysisHistory.reduce((sum, a) => sum + (a.analysisTime || 0), 0);
    const totalFieldsCount = this.analysisHistory.reduce((sum, a) => sum + (a.fieldsCount || 0), 0);
    const totalSuccessRate = successfulAnalyses.reduce((sum, a) => sum + (a.successRate || 0), 0);

    return {
      totalAnalyses: this.analysisHistory.length,
      successfulAnalyses: successfulAnalyses.length,
      failedAnalyses: this.analysisHistory.length - successfulAnalyses.length,
      averageSuccessRate: successfulAnalyses.length > 0 ? totalSuccessRate / successfulAnalyses.length : 0,
      averageAnalysisTime: this.analysisHistory.length > 0 ? totalAnalysisTime / this.analysisHistory.length : 0,
      averageFieldsCount: this.analysisHistory.length > 0 ? totalFieldsCount / this.analysisHistory.length : 0
    };
  }

  /**
   * 发送消息到background script
   */
  sendMessageToBackground(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, response => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else if (response && response.error) {
          reject(new Error(response.error));
        } else {
          resolve(response);
        }
      });
    });
  }

  /**
   * 重新分析当前页面
   */
  async reAnalyze(options = {}) {
    console.log('🔄 重新分析当前页面');

    // 清除当前分析结果
    this.currentAnalysis = null;

    // 重新分析
    return await this.analyzeForm({
      ...options,
      use_cache: false
    });
  }

  /**
   * 检查分析能力
   */
  async checkAnalysisCapability() {
    try {
      const response = await this.sendMessageToBackground({
        action: 'health_check'
      });

      return {
        available: response.success,
        message: response.message || '',
        features: response.features || []
      };

    } catch (error) {
      return {
        available: false,
        message: error.message,
        features: []
      };
    }
  }

  /**
   * 获取支持的分析模式
   */
  getSupportedModes() {
    return ['visual', 'traditional', 'hybrid'];
  }

  /**
   * 切换分析模式
   */
  async setAnalysisMode(mode) {
    const supportedModes = this.getSupportedModes();

    if (!supportedModes.includes(mode)) {
      throw new Error(`不支持的分析模式: ${mode}`);
    }

    await this.configManager.updateUserPreferences({
      analysis_mode: mode
    });

    console.log(`✅ 分析模式已切换为: ${mode}`);
  }

  /**
   * 获取当前分析模式
   */
  getCurrentAnalysisMode() {
    return this.configManager.getUserPreference('analysis_mode', 'visual');
  }

  /**
   * 获取状态信息
   */
  getStatus() {
    const stats = this.getAnalysisStatistics();

    return {
      isAnalyzing: this.isAnalyzing,
      hasCurrentAnalysis: !!this.currentAnalysis,
      historyCount: this.analysisHistory.length,
      currentMode: this.getCurrentAnalysisMode(),
      statistics: stats,
      lastAnalysis: this.analysisHistory[0] || null
    };
  }

  /**
   * 验证分析结果
   */
  validateAnalysisResult(result) {
    const issues = [];

    if (!result.success && !result.error) {
      issues.push('分析失败但未提供错误信息');
    }

    if (result.success) {
      if (!result.fields || result.fields.length === 0) {
        issues.push('分析成功但未找到任何字段');
      }

      if (!result.fillActions || result.fillActions.length === 0) {
        issues.push('分析成功但未生成填写操作');
      }

      if (result.fields && result.fillActions &&
          result.fields.length !== result.fillActions.length) {
        issues.push('字段数量与填写操作数量不一致');
      }
    }

    return {
      isValid: issues.length === 0,
      issues
    };
  }

  /**
   * 获取调试信息
   */
  getDebugInfo() {
    return {
      status: this.getStatus(),
      analysisHistory: this.analysisHistory.slice(0, 5), // 最近5条记录
      currentAnalysis: this.currentAnalysis,
      configuration: {
        mode: this.getCurrentAnalysisMode(),
        config: this.configManager.getAnalysisConfig()
      },
      capability: null // 需要异步获取
    };
  }

  /**
   * 导出分析数据
   */
  exportAnalysisData() {
    return {
      history: this.analysisHistory,
      currentAnalysis: this.currentAnalysis,
      statistics: this.getAnalysisStatistics(),
      timestamp: Date.now()
    };
  }

  /**
   * 导入分析数据
   */
  async importAnalysisData(data) {
    try {
      if (data.history && Array.isArray(data.history)) {
        this.analysisHistory = data.history;
        await this.saveAnalysisHistoryToStorage();
      }

      if (data.currentAnalysis) {
        this.currentAnalysis = data.currentAnalysis;
      }

      console.log('✅ 分析数据导入完成');
      return true;

    } catch (error) {
      console.error('❌ 分析数据导入失败:', error);
      throw error;
    }
  }

  /**
   * 提取页面HTML内容
   */
  extractPageHTML() {
    try {
      // 获取完整的页面HTML
      const html = document.documentElement.outerHTML;
      console.log('📄 提取HTML内容，长度:', html.length);
      return html;
    } catch (error) {
      console.error('❌ 提取HTML失败:', error);
      return document.body.innerHTML;
    }
  }

  /**
   * 发送消息给background script
   */
  async sendMessageToBackground(message) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          console.error('❌ 发送消息失败:', chrome.runtime.lastError);
          resolve({ success: false, error: chrome.runtime.lastError.message });
        } else {
          resolve(response || { success: false, error: '无响应' });
        }
      });
    });
  }
}

// 导出全局实例
window.VisualAnalyzer = VisualAnalyzer;
