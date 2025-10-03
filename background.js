/**
 * AI简历智能填写插件 - Background Service Worker
 * 处理扩展的后台逻辑和消息通信
 */

console.log('🚀 AI简历填写插件 Background Service Worker 启动');

// 扩展安装时的初始化
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('📦 插件安装/更新:', details);

  if (details.reason === 'install') {
    // 首次安装
    await handleFirstInstall();
  } else if (details.reason === 'update') {
    // 版本更新
    await handleUpdate(details.previousVersion);
  }
});

// 扩展启动时的初始化
chrome.runtime.onStartup.addListener(async () => {
  console.log('🔄 插件启动');
  await initializeExtension();
});

/**
 * 处理首次安装
 */
async function handleFirstInstall() {
  console.log('🎉 欢迎使用AI简历填写插件');

  try {
    // 设置默认配置
    await chrome.storage.local.set({
      'ai_resume_first_install': true,
      'ai_resume_install_time': Date.now(),
      'ai_resume_version': chrome.runtime.getManifest().version,
      'analysis_mode': 'visual',
      'auto_fill_enabled': true,
      'debug_mode_enabled': false
    });

    // 显示安装成功通知
    console.log('✅ AI简历填写插件安装成功！');
    console.log('📖 使用方法：');
    console.log('1. 访问支持的招聘网站');
    console.log('2. 点击插件图标');
    console.log('3. 开始分析和填写简历');

  } catch (error) {
    console.error('❌ 首次安装处理失败:', error);
  }
}

/**
 * 处理版本更新
 */
async function handleUpdate(previousVersion) {
  console.log(`📈 插件更新: ${previousVersion} → ${chrome.runtime.getManifest().version}`);

  try {
    // 更新版本信息
    await chrome.storage.local.set({
      'ai_resume_version': chrome.runtime.getManifest().version,
      'ai_resume_update_time': Date.now(),
      'ai_resume_previous_version': previousVersion
    });

    // 执行迁移逻辑（如果需要）
    await performMigration(previousVersion);

  } catch (error) {
    console.error('❌ 版本更新处理失败:', error);
  }
}

/**
 * 初始化扩展
 */
async function initializeExtension() {
  try {
    // 检查存储状态
    const storage = await chrome.storage.local.get();
    console.log('💾 当前存储状态:', Object.keys(storage));

    // 清理过期缓存
    await cleanupExpiredCache();

    // 设置声明式内容规则
    await setupDeclarativeRules();

  } catch (error) {
    console.error('❌ 扩展初始化失败:', error);
  }
}

/**
 * 执行数据迁移
 */
async function performMigration(previousVersion) {
  // 根据版本执行相应的迁移逻辑
  if (previousVersion === '0.9.x') {
    // 从0.9.x迁移到1.0.0的逻辑
    console.log('🔄 执行数据迁移...');
  }
}

/**
 * 清理过期缓存
 */
async function cleanupExpiredCache() {
  try {
    const storage = await chrome.storage.local.get();
    const now = Date.now();
    const expiredKeys = [];

    // 检查缓存过期时间
    for (const [key, value] of Object.entries(storage)) {
      if (key.includes('_cache_') && value.expires && value.expires < now) {
        expiredKeys.push(key);
      }
    }

    if (expiredKeys.length > 0) {
      await chrome.storage.local.remove(expiredKeys);
      console.log('🗑️ 清理过期缓存:', expiredKeys.length);
    }

  } catch (error) {
    console.warn('⚠️ 清理缓存失败:', error);
  }
}

/**
 * 设置声明式内容规则
 */
async function setupDeclarativeRules() {
  try {
    // 移除旧规则
    await chrome.declarativeContent.onPageChanged.removeRules();

    // 添加新规则 - 在所有页面显示插件图标
    await chrome.declarativeContent.onPageChanged.addRules([
      {
        conditions: [
          new chrome.declarativeContent.PageStateMatcher({
            pageUrl: {
              schemes: ['http', 'https']
            }
          })
        ],
        actions: [
          new chrome.declarativeContent.ShowAction()
        ]
      }
    ]);

    console.log('✅ 声明式规则设置完成');

  } catch (error) {
    console.warn('⚠️ 设置声明式规则失败:', error);
  }
}

/**
 * 处理来自content script的消息
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('📨 收到消息:', message, 'from:', sender.tab?.id);

  // 异步处理消息
  handleMessage(message, sender)
    .then(response => {
      sendResponse(response);
    })
    .catch(error => {
      console.error('❌ 消息处理失败:', error);
      sendResponse({
        success: false,
        error: error.message
      });
    });

  // 返回true表示异步响应
  return true;
});

/**
 * 处理消息的主要逻辑
 */
async function handleMessage(message, sender) {
  const { action, data } = message;

  switch (action) {
    case 'get_tab_info':
      return await getTabInfo(sender.tab);

    case 'store_data':
      return await storeData(data.key, data.value);

    case 'get_data':
      return await getData(data.key);

    case 'analytics_event':
      return await handleAnalyticsEvent(data);

    case 'error_report':
      return await handleErrorReport(data, sender);

    case 'check_api_status':
      return await checkApiStatus();

    case 'analyze_form':
      return await handleAnalyzeForm(data);

    default:
      throw new Error(`未知的操作: ${action}`);
  }
}

/**
 * 获取标签页信息
 */
async function getTabInfo(tab) {
  return {
    success: true,
    tab: {
      id: tab.id,
      url: tab.url,
      title: tab.title,
      hostname: new URL(tab.url).hostname
    }
  };
}

/**
 * 存储数据
 */
async function storeData(key, value) {
  try {
    await chrome.storage.local.set({ [key]: value });
    return { success: true };
  } catch (error) {
    throw new Error(`存储数据失败: ${error.message}`);
  }
}

/**
 * 获取数据
 */
async function getData(key) {
  try {
    const result = await chrome.storage.local.get([key]);
    return {
      success: true,
      data: result[key]
    };
  } catch (error) {
    throw new Error(`获取数据失败: ${error.message}`);
  }
}

/**
 * 处理分析事件
 */
async function handleAnalyticsEvent(eventData) {
  try {
    // 这里可以添加分析统计逻辑
    console.log('📊 分析事件:', eventData);

    // 存储事件到本地
    const events = await chrome.storage.local.get('analytics_events') || [];
    events.push({
      ...eventData,
      timestamp: Date.now()
    });

    // 只保留最近100个事件
    if (events.length > 100) {
      events.splice(0, events.length - 100);
    }

    await chrome.storage.local.set({ analytics_events: events });

    return { success: true };

  } catch (error) {
    console.warn('⚠️ 分析事件处理失败:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 处理错误报告
 */
async function handleErrorReport(errorData, sender) {
  try {
    console.error('🐛 错误报告:', errorData);

    // 存储错误报告
    const errors = await chrome.storage.local.get('error_reports') || [];
    errors.push({
      ...errorData,
      timestamp: Date.now(),
      tab_url: sender.tab?.url,
      tab_id: sender.tab?.id
    });

    // 只保留最近50个错误
    if (errors.length > 50) {
      errors.splice(0, errors.length - 50);
    }

    await chrome.storage.local.set({ error_reports: errors });

    return { success: true };

  } catch (error) {
    console.warn('⚠️ 错误报告处理失败:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 检查API状态
 */
async function checkApiStatus() {
  try {
    const response = await fetch('http://localhost:8000/health', {
      method: 'GET',
      timeout: 5000
    });

    return {
      success: true,
      api_available: response.ok,
      status: response.status
    };

  } catch (error) {
    return {
      success: true,
      api_available: false,
      error: error.message
    };
  }
}

/**
 * 处理快捷键命令
 */
chrome.commands.onCommand.addListener(async (command) => {
  console.log('⌨️ 快捷键命令:', command);

  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });

    if (!tab) {
      console.warn('⚠️ 未找到活动标签页');
      return;
    }

    // 向content script发送命令
    await chrome.tabs.sendMessage(tab.id, {
      action: 'keyboard_command',
      command: command
    });

  } catch (error) {
    console.error('❌ 快捷键处理失败:', error);
  }
});

/**
 * 处理标签页更新
 */
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    console.log('🔄 标签页更新:', tab.url);

    try {
      const url = new URL(tab.url);

      // 只处理http/https页面
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        console.log('✅ 页面加载完成，插件已准备就绪:', url.hostname);
      }
    } catch (error) {
      // 忽略无效URL
    }
  }
});

/**
 * 处理存储变化
 */
chrome.storage.onChanged.addListener((changes, namespace) => {
  console.log('💾 存储变化:', changes, namespace);

  // 如果用户偏好变化，可以通知所有content scripts
  if (changes.user_preferences) {
    notifyContentScripts('preferences_updated', changes.user_preferences.newValue);
  }
});

/**
 * 处理表单分析请求
 */
async function handleAnalyzeForm(data) {
  try {
    console.log('🔍 处理表单分析请求');

    // 获取存储的token和简历信息
    const token = await getData('ai_resume_auth_token');
    const currentResume = await getData('ai_resume_current_resume');

    if (!token) {
      throw new Error('请先登录');
    }

    if (!currentResume) {
      throw new Error('请先选择简历');
    }

    // 构建请求数据
    const requestData = {
      html_content: data.html_content,
      resume_data: currentResume,
      website_url: data.website_url || 'unknown'
    };

    // 调用后端API
    const response = await fetch('http://localhost:8000/api/v1/visual-analysis/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(requestData)
    });

    const result = await response.json();

    if (response.ok) {
      console.log('✅ 表单分析成功');
      return {
        success: true,
        data: result
      };
    } else {
      throw new Error(result.detail || result.message || '分析失败');
    }

  } catch (error) {
    console.error('❌ 表单分析失败:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * 向所有content scripts广播消息
 */
async function notifyContentScripts(action, data) {
  try {
    const tabs = await chrome.tabs.query({});

    for (const tab of tabs) {
      try {
        await chrome.tabs.sendMessage(tab.id, {
          action,
          data
        });
      } catch (error) {
        // 忽略不支持的标签页
      }
    }

  } catch (error) {
    console.warn('⚠️ 广播消息失败:', error);
  }
}

// 错误处理
self.addEventListener('error', (event) => {
  console.error('🐛 Background Script错误:', event.error);
});

self.addEventListener('unhandledrejection', (event) => {
  console.error('🐛 未处理的Promise拒绝:', event.reason);
});
