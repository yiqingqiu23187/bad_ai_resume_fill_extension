/**
 * ConfigManager - 配置管理器
 * 负责加载、管理和提供扩展的各种配置
 */
class ConfigManager {
  constructor() {
    this.configs = {
      api: null,
      websites: null,
      userPreferences: null
    };
    this.initialized = false;
  }

  /**
   * 单例模式
   */
  static getInstance() {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  /**
   * 初始化配置管理器
   */
  async initialize() {
    if (this.initialized) {
      return;
    }

    console.log('⚙️ 初始化配置管理器');

    try {
      // 并行加载所有配置
      await Promise.all([
        this.loadApiConfig(),
        this.loadWebsiteConfigs(),
        this.loadUserPreferences()
      ]);

      this.initialized = true;
      console.log('✅ 配置管理器初始化完成');

    } catch (error) {
      console.error('❌ 配置管理器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 加载API配置
   */
  async loadApiConfig() {
    try {
      const response = await fetch(chrome.runtime.getURL('config/api-config.json'));
      this.configs.api = await response.json();
      console.log('📡 API配置已加载:', this.configs.api);
    } catch (error) {
      console.warn('⚠️ 加载API配置失败，使用默认配置:', error);
      this.configs.api = this.getDefaultApiConfig();
    }
  }

  /**
   * 加载网站配置
   */
  async loadWebsiteConfigs() {
    try {
      const response = await fetch(chrome.runtime.getURL('config/website-configs.json'));
      this.configs.websites = await response.json();
      console.log('🌐 网站配置已加载:', Object.keys(this.configs.websites));
    } catch (error) {
      console.warn('⚠️ 加载网站配置失败，使用默认配置:', error);
      this.configs.websites = this.getDefaultWebsiteConfigs();
    }
  }

  /**
   * 加载用户偏好设置
   */
  async loadUserPreferences() {
    try {
      const result = await chrome.storage.local.get(['ai_resume_user_preferences']);
      this.configs.userPreferences = result.ai_resume_user_preferences || this.getDefaultUserPreferences();
      console.log('👤 用户偏好已加载:', this.configs.userPreferences);
    } catch (error) {
      console.warn('⚠️ 加载用户偏好失败，使用默认设置:', error);
      this.configs.userPreferences = this.getDefaultUserPreferences();
    }
  }

  /**
   * 获取默认API配置
   */
  getDefaultApiConfig() {
    return {
      api: {
        base_url: 'http://localhost:8000',
        timeout: 30000,
        endpoints: {
          auth: {
            login: '/api/v1/auth/login',
            register: '/api/v1/auth/register',
            refresh: '/api/v1/auth/refresh'
          },
          resumes: {
            list: '/api/v1/resumes/',
            detail: '/api/v1/resumes/{id}',
            create: '/api/v1/resumes/',
            update: '/api/v1/resumes/{id}',
            delete: '/api/v1/resumes/{id}'
          },
          visual_analysis: {
            analyze: '/api/v1/visual-analysis/analyze'
          },
          health: '/health'
        }
      }
    };
  }

  /**
   * 获取默认网站配置
   */
  getDefaultWebsiteConfigs() {
    return {
      default: {
        analysis_config: {
          xy_cut_threshold: 10,
          morphology_kernel_size: 20,
          min_region_size: 50,
          similarity_threshold: 0.8
        },
        selectors: {
          form_containers: ['form', '.form', '[role="form"]'],
          input_elements: [
            'input:not([type="hidden"]):not([type="submit"]):not([type="button"])',
            'textarea',
            'select'
          ],
          label_elements: ['label', '.label', '.field-label']
        },
        fill_config: {
          delay_between_fields: 200,
          typing_delay: 50,
          scroll_to_element: true,
          highlight_element: true,
          retry_attempts: 3
        }
      },
      'zhaopin.com': {
        analysis_config: {
          xy_cut_threshold: 15,
          morphology_kernel_size: 25
        },
        selectors: {
          form_containers: ['.resume-form', '.info-form', '.apply-form']
        }
      },
      '51job.com': {
        analysis_config: {
          xy_cut_threshold: 12,
          morphology_kernel_size: 22
        },
        selectors: {
          form_containers: ['.cv-form', '.personal-form']
        }
      },
      'lagou.com': {
        analysis_config: {
          xy_cut_threshold: 8,
          morphology_kernel_size: 18
        }
      },
      'liepin.com': {
        analysis_config: {
          xy_cut_threshold: 10,
          morphology_kernel_size: 20
        }
      },
      'zhipin.com': {
        analysis_config: {
          xy_cut_threshold: 12,
          morphology_kernel_size: 22
        }
      }
    };
  }

  /**
   * 获取默认用户偏好
   */
  getDefaultUserPreferences() {
    return {
      analysis_mode: 'visual',
      auto_analysis: true,
      auto_fill_enabled: true,
      debug_mode: false,
      notifications_enabled: true,
      highlight_elements: true,
      scroll_to_elements: true,
      fill_delay: 200,
      retry_failed_fields: true,
      save_analysis_history: true,
      max_history_items: 50
    };
  }

  /**
   * 获取API配置
   */
  getApiConfig() {
    return this.configs.api?.api || this.getDefaultApiConfig().api;
  }

  /**
   * 获取API端点URL
   */
  getApiEndpoint(category, action) {
    const apiConfig = this.getApiConfig();
    const endpoint = apiConfig.endpoints[category]?.[action];

    if (!endpoint) {
      throw new Error(`未找到API端点: ${category}.${action}`);
    }

    return `${apiConfig.base_url}${endpoint}`;
  }

  /**
   * 获取网站配置
   */
  getWebsiteConfig(hostname = null) {
    if (!hostname) {
      hostname = window.location.hostname;
    }

    const configs = this.configs.websites || this.getDefaultWebsiteConfigs();
    const defaultConfig = configs.default || {};

    // 查找匹配的网站配置
    for (const [domain, siteConfig] of Object.entries(configs)) {
      if (domain !== 'default' && hostname.includes(domain)) {
        return this.mergeConfigs(defaultConfig, siteConfig);
      }
    }

    return defaultConfig;
  }

  /**
   * 获取用户偏好设置
   */
  getUserPreferences() {
    return this.configs.userPreferences || this.getDefaultUserPreferences();
  }

  /**
   * 获取特定的用户偏好
   */
  getUserPreference(key, defaultValue = null) {
    const preferences = this.getUserPreferences();
    return preferences[key] !== undefined ? preferences[key] : defaultValue;
  }

  /**
   * 更新用户偏好设置
   */
  async updateUserPreferences(updates) {
    try {
      const currentPreferences = this.getUserPreferences();
      const newPreferences = { ...currentPreferences, ...updates };

      // 保存到本地存储
      await chrome.storage.local.set({
        ai_resume_user_preferences: newPreferences
      });

      // 更新内存中的配置
      this.configs.userPreferences = newPreferences;

      console.log('✅ 用户偏好已更新:', updates);

      // 发布配置更新事件
      if (window.EventBus) {
        EventBus.getInstance().emit('user-preferences-updated', {
          updates,
          current: newPreferences
        });
      }

      return true;

    } catch (error) {
      console.error('❌ 更新用户偏好失败:', error);
      throw error;
    }
  }

  /**
   * 重置用户偏好为默认值
   */
  async resetUserPreferences() {
    const defaultPreferences = this.getDefaultUserPreferences();
    await this.updateUserPreferences(defaultPreferences);
    return defaultPreferences;
  }

  /**
   * 获取分析配置
   */
  getAnalysisConfig(hostname = null) {
    const websiteConfig = this.getWebsiteConfig(hostname);
    const userPreferences = this.getUserPreferences();

    return {
      ...websiteConfig.analysis_config,
      mode: userPreferences.analysis_mode,
      debug: userPreferences.debug_mode
    };
  }

  /**
   * 获取填写配置
   */
  getFillConfig(hostname = null) {
    const websiteConfig = this.getWebsiteConfig(hostname);
    const userPreferences = this.getUserPreferences();

    return {
      ...websiteConfig.fill_config,
      enabled: userPreferences.auto_fill_enabled,
      delay_between_fields: userPreferences.fill_delay,
      highlight_element: userPreferences.highlight_elements,
      scroll_to_element: userPreferences.scroll_to_elements,
      retry_failed_fields: userPreferences.retry_failed_fields
    };
  }

  /**
   * 获取选择器配置
   */
  getSelectors(hostname = null) {
    const websiteConfig = this.getWebsiteConfig(hostname);
    return websiteConfig.selectors || {};
  }

  /**
   * 深度合并配置对象
   */
  mergeConfigs(target, source) {
    const result = { ...target };

    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = this.mergeConfigs(result[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }

    return result;
  }

  /**
   * 验证配置
   */
  validateConfigs() {
    const issues = [];

    // 验证API配置
    const apiConfig = this.getApiConfig();
    if (!apiConfig.base_url) {
      issues.push('API base_url 未配置');
    }

    // 验证网站配置
    const websiteConfig = this.getWebsiteConfig();
    if (!websiteConfig.selectors) {
      issues.push('网站选择器配置缺失');
    }

    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * 导出配置（用于调试和备份）
   */
  exportConfigs() {
    return {
      api: this.configs.api,
      websites: this.configs.websites,
      userPreferences: this.configs.userPreferences,
      timestamp: Date.now()
    };
  }

  /**
   * 导入配置
   */
  async importConfigs(configData) {
    try {
      if (configData.userPreferences) {
        await this.updateUserPreferences(configData.userPreferences);
      }

      // API和网站配置通常不允许用户导入，以保证安全性
      console.log('✅ 配置导入完成');
      return true;

    } catch (error) {
      console.error('❌ 配置导入失败:', error);
      throw error;
    }
  }

  /**
   * 获取调试信息
   */
  getDebugInfo() {
    const validation = this.validateConfigs();

    return {
      initialized: this.initialized,
      configs: {
        api: !!this.configs.api,
        websites: !!this.configs.websites,
        userPreferences: !!this.configs.userPreferences
      },
      validation,
      currentWebsite: {
        hostname: window.location.hostname,
        config: this.getWebsiteConfig()
      }
    };
  }

  /**
   * 刷新配置
   */
  async refresh() {
    console.log('🔄 刷新配置...');
    this.initialized = false;
    await this.initialize();
  }
}

// 导出全局实例
window.ConfigManager = ConfigManager;
