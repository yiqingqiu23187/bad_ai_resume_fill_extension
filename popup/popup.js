/**
 * AI简历智能填写插件 - Popup界面逻辑
 * 处理插件面板的所有交互和状态管理
 */

console.log('🎨 Popup界面加载');

// 全局状态管理
let currentTab = null;
let pluginStatus = null;
let currentUser = null;
let analysisResult = null;

// DOM元素引用
const elements = {};

// 初始化函数
document.addEventListener('DOMContentLoaded', async () => {
  console.log('📱 初始化Popup界面');

  try {
    // 获取DOM元素引用
    initializeElements();

    // 设置事件监听器
    setupEventListeners();

    // 获取当前标签页信息
    await getCurrentTab();

    // 初始化界面状态
    await initializeInterface();

    // 加载插件状态
    await loadPluginStatus();

    console.log('✅ Popup界面初始化完成');

  } catch (error) {
    console.error('❌ Popup初始化失败:', error);
    showError('界面初始化失败: ' + error.message);
  }
});

/**
 * 获取DOM元素引用
 */
function initializeElements() {
  const elementIds = [
    'statusIndicator', 'websiteCard', 'websiteStats', 'userSection', 'userInfo',
    'loginBtn', 'analysisCard', 'analysisBadge', 'analysisStats', 'analyzeBtn',
    'viewAnalysisBtn', 'fillCard', 'fillBadge', 'fillStats', 'fillBtn',
    'viewFillBtn', 'resumeSection', 'resumeSelect', 'loadResumeBtn',
    'resumeInfo', 'clearHistoryBtn', 'loadingOverlay', 'loginModal', 'loginForm', 'loginModalClose',
    'registerBtn', 'registerModal', 'registerForm', 'registerModalClose', 'backToLoginBtn',
    'formCount', 'fieldCount', 'recognizedFields', 'matchRate',
    'filledFields', 'fillSuccessRate', 'resumeName', 'resumeSummary'
  ];

  elementIds.forEach(id => {
    elements[id] = document.getElementById(id);
    if (!elements[id]) {
      console.warn(`⚠️ 未找到元素: ${id}`);
    }
  });
}

/**
 * 设置事件监听器
 */
function setupEventListeners() {
  console.log('📡 设置事件监听器');

  // 分析相关按钮
  elements.analyzeBtn?.addEventListener('click', handleAnalyzeClick);
  elements.viewAnalysisBtn?.addEventListener('click', handleViewAnalysisClick);

  // 填写相关按钮
  elements.fillBtn?.addEventListener('click', handleFillClick);
  elements.viewFillBtn?.addEventListener('click', handleViewFillClick);

  // 用户相关按钮
  elements.loginBtn?.addEventListener('click', handleLoginClick);
  elements.loginModalClose?.addEventListener('click', hideLoginModal);
  elements.loginForm?.addEventListener('submit', handleLoginSubmit);
  elements.registerBtn?.addEventListener('click', handleRegisterClick);
  elements.registerModalClose?.addEventListener('click', hideRegisterModal);
  elements.registerForm?.addEventListener('submit', handleRegisterSubmit);
  elements.backToLoginBtn?.addEventListener('click', backToLogin);

  // 简历相关按钮
  elements.loadResumeBtn?.addEventListener('click', handleLoadResumeClick);
  elements.resumeSelect?.addEventListener('change', handleResumeSelectChange);

  // 底部按钮
  elements.clearHistoryBtn?.addEventListener('click', handleClearHistoryClick);

  // 模态框相关
  elements.loginModal?.addEventListener('click', (e) => {
    if (e.target === elements.loginModal) {
      hideLoginModal();
    }
  });
}

/**
 * 获取当前标签页
 */
async function getCurrentTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;
    console.log('📍 当前标签页:', tab?.url);
  } catch (error) {
    console.error('❌ 获取标签页失败:', error);
  }
}

/**
 * 初始化界面状态
 */
async function initializeInterface() {
  // 更新网站信息
  updateWebsiteInfo();

  // 加载用户信息
  await loadUserInfo();

  // 加载简历列表
  await loadResumeList();
}

/**
 * 更新网站信息
 */
function updateWebsiteInfo() {
  if (!currentTab) return;

  try {
    const url = new URL(currentTab.url);
    const hostname = url.hostname;

    // 网站检测逻辑
    const websiteInfo = detectWebsite(hostname);

    // 更新UI
    const websiteName = elements.websiteCard?.querySelector('.website-name');
    const websiteUrl = elements.websiteCard?.querySelector('.website-url');

    if (websiteName) websiteName.textContent = websiteInfo.name;
    if (websiteUrl) websiteUrl.textContent = hostname;

    // 更新状态指示器
    updateStatusIndicator(websiteInfo.supported ? 'success' : 'warning');

  } catch (error) {
    console.warn('⚠️ 网站信息更新失败:', error);
  }
}

/**
 * 检测网站类型
 */
function detectWebsite(hostname) {
  const websites = {
    'zhaopin.com': { name: '智联招聘', supported: true },
    '51job.com': { name: '前程无忧', supported: true },
    'lagou.com': { name: '拉勾网', supported: true },
    'liepin.com': { name: '猎聘网', supported: true },
    'zhipin.com': { name: 'Boss直聘', supported: true }
  };

  for (const [domain, info] of Object.entries(websites)) {
    if (hostname.includes(domain)) {
      return info;
    }
  }

  return { name: '未知网站', supported: false };
}

/**
 * 更新状态指示器
 */
function updateStatusIndicator(status) {
  const statusDot = elements.statusIndicator?.querySelector('.status-dot');
  const statusText = elements.statusIndicator?.querySelector('.status-text');

  if (!statusDot || !statusText) return;

  statusDot.className = 'status-dot';

  switch (status) {
    case 'success':
      statusDot.classList.add('success');
      statusText.textContent = '已连接';
      break;
    case 'error':
      statusDot.classList.add('error');
      statusText.textContent = '连接失败';
      break;
    case 'loading':
      statusText.textContent = '连接中...';
      break;
    default:
      statusText.textContent = '检测中...';
  }
}

/**
 * 加载插件状态
 */
async function loadPluginStatus() {
  try {
    showLoading(true);

    // 向content script获取状态
    const response = await sendMessageToContentScript({
      action: 'get_status'
    });

    if (response?.success) {
      pluginStatus = response;
      updatePluginStatusUI(response);
    } else {
      throw new Error(response?.error || '获取状态失败');
    }

  } catch (error) {
    console.error('❌ 加载插件状态失败:', error);
    updateStatusIndicator('error');
  } finally {
    showLoading(false);
  }
}

/**
 * 更新插件状态UI
 */
function updatePluginStatusUI(status) {
  // 更新表单统计
  if (elements.formCount) {
    elements.formCount.textContent = status.forms?.formCount || 0;
  }
  if (elements.fieldCount) {
    elements.fieldCount.textContent = status.forms?.inputCount || 0;
  }

  // 更新分析按钮状态
  const hasAnalysisResult = status.hasAnalysisResult;
  if (elements.analyzeBtn) {
    elements.analyzeBtn.disabled = status.analysisInProgress;
    elements.analyzeBtn.textContent = status.analysisInProgress ? '分析中...' : '开始分析';
  }

  // 更新填写按钮状态
  if (elements.fillBtn) {
    elements.fillBtn.disabled = !hasAnalysisResult || status.analysisInProgress;
  }

  // 更新分析结果显示
  if (hasAnalysisResult && elements.viewAnalysisBtn) {
    elements.viewAnalysisBtn.style.display = 'inline-flex';
  }

  // 更新状态徽章
  updateBadgeStatus('analysis', status.analysisInProgress ? 'processing' : 'ready');
  updateBadgeStatus('fill', hasAnalysisResult ? 'ready' : 'waiting');
}

/**
 * 更新徽章状态
 */
function updateBadgeStatus(type, status) {
  const badge = elements[`${type}Badge`];
  if (!badge) return;

  badge.className = 'card-badge';
  badge.classList.add(status);

  const statusText = {
    ready: '就绪',
    processing: '处理中',
    success: '完成',
    error: '错误',
    waiting: '等待中'
  };

  badge.textContent = statusText[status] || status;
}

/**
 * 从API获取用户信息
 */
async function fetchUserInfo(token) {
  try {
    const response = await fetch('http://localhost:8000/api/v1/users/me', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.ok) {
      const userInfo = await response.json();
      return userInfo;
    } else {
      console.error('❌ 获取用户信息失败:', response.status);
      return null;
    }

  } catch (error) {
    console.error('❌ 获取用户信息请求失败:', error);
    return null;
  }
}

/**
 * 加载用户信息
 */
async function loadUserInfo() {
  try {
    const userInfo = await getStorageData('ai_resume_user_info');
    const token = await getStorageData('ai_resume_auth_token');

    if (userInfo && token) {
      // 验证token是否仍然有效，通过重新获取用户信息
      const freshUserInfo = await fetchUserInfo(token);
      if (freshUserInfo) {
        await setStorageData('ai_resume_user_info', freshUserInfo);
        currentUser = freshUserInfo;
        updateUserInfoUI(freshUserInfo);
      } else {
        // token无效，清除登录状态
        await removeStorageData('ai_resume_auth_token');
        await removeStorageData('ai_resume_user_info');
        updateUserInfoUI(null);
      }
    } else {
      updateUserInfoUI(null);
    }

  } catch (error) {
    console.warn('⚠️ 加载用户信息失败:', error);
    updateUserInfoUI(null);
  }
}

/**
 * 更新用户信息UI
 */
function updateUserInfoUI(userInfo) {
  const userName = elements.userInfo?.querySelector('.user-name');
  const userStatus = elements.userInfo?.querySelector('.user-status');

  if (userInfo) {
    if (userName) userName.textContent = userInfo.name || userInfo.email;
    if (userStatus) userStatus.textContent = '已登录';
    if (elements.loginBtn) elements.loginBtn.textContent = '退出';
  } else {
    if (userName) userName.textContent = '未登录';
    if (userStatus) userStatus.textContent = '请登录以使用完整功能';
    if (elements.loginBtn) elements.loginBtn.textContent = '登录';
  }
}

/**
 * 处理分析按钮点击
 */
async function handleAnalyzeClick() {
  try {
    console.log('🔍 开始分析表单');

    updateBadgeStatus('analysis', 'processing');
    elements.analyzeBtn.disabled = true;
    elements.analyzeBtn.textContent = '分析中...';

    const response = await sendMessageToContentScript({
      action: 'start_analysis'
    });

    if (response?.success) {
      showNotification('分析已开始', 'success');

      // 等待分析完成后更新UI
      setTimeout(async () => {
        await loadAnalysisResult();
      }, 2000);

    } else {
      throw new Error(response?.error || '分析启动失败');
    }

  } catch (error) {
    console.error('❌ 分析失败:', error);
    showNotification('分析失败: ' + error.message, 'error');
    updateBadgeStatus('analysis', 'error');
  } finally {
    elements.analyzeBtn.disabled = false;
    elements.analyzeBtn.textContent = '开始分析';
  }
}

/**
 * 加载分析结果
 */
async function loadAnalysisResult() {
  try {
    const response = await sendMessageToContentScript({
      action: 'get_analysis_result'
    });

    if (response?.success && response.result) {
      analysisResult = response.result;
      updateAnalysisResultUI(response.result);
      updateBadgeStatus('analysis', 'success');
      updateBadgeStatus('fill', 'ready');

      if (elements.fillBtn) elements.fillBtn.disabled = false;
      if (elements.viewAnalysisBtn) elements.viewAnalysisBtn.style.display = 'inline-flex';
    }

  } catch (error) {
    console.warn('⚠️ 加载分析结果失败:', error);
  }
}

/**
 * 更新分析结果UI
 */
function updateAnalysisResultUI(result) {
  // 更新统计信息
  if (elements.recognizedFields) {
    elements.recognizedFields.textContent = result.fields?.length || 0;
  }
  if (elements.matchRate) {
    const rate = result.stats?.success_rate || 0;
    elements.matchRate.textContent = (rate * 100).toFixed(1) + '%';
  }

  // 显示统计区域
  if (elements.analysisStats) {
    elements.analysisStats.style.display = 'flex';
  }
}

/**
 * 处理填写按钮点击
 */
async function handleFillClick() {
  try {
    console.log('📝 开始自动填写');

    updateBadgeStatus('fill', 'processing');
    elements.fillBtn.disabled = true;
    elements.fillBtn.textContent = '填写中...';

    const response = await sendMessageToContentScript({
      action: 'start_fill'
    });

    if (response?.success) {
      showNotification('填写已开始', 'success');

      // 等待填写完成后更新UI
      setTimeout(async () => {
        await loadFillResult();
      }, 3000);

    } else {
      throw new Error(response?.error || '填写启动失败');
    }

  } catch (error) {
    console.error('❌ 填写失败:', error);
    showNotification('填写失败: ' + error.message, 'error');
    updateBadgeStatus('fill', 'error');
  } finally {
    elements.fillBtn.disabled = false;
    elements.fillBtn.textContent = '开始填写';
  }
}

/**
 * 加载填写结果
 */
async function loadFillResult() {
  try {
    // 这里可以获取填写结果并更新UI
    updateBadgeStatus('fill', 'success');

    // 显示填写统计
    if (elements.fillStats) {
      elements.fillStats.style.display = 'flex';
    }

    if (elements.viewFillBtn) {
      elements.viewFillBtn.style.display = 'inline-flex';
    }

  } catch (error) {
    console.warn('⚠️ 加载填写结果失败:', error);
  }
}

/**
 * 处理登录按钮点击
 */
function handleLoginClick() {
  if (currentUser) {
    // 已登录，执行退出
    handleLogout();
  } else {
    // 未登录，显示登录框
    showLoginModal();
  }
}

/**
 * 显示登录模态框
 */
function showLoginModal() {
  if (elements.loginModal) {
    elements.loginModal.style.display = 'flex';
  }
}

/**
 * 隐藏登录模态框
 */
function hideLoginModal() {
  if (elements.loginModal) {
    elements.loginModal.style.display = 'none';
  }
}

/**
 * 处理登录表单提交
 */
async function handleLoginSubmit(e) {
  e.preventDefault();

  try {
    const formData = new FormData(e.target);
    const email = formData.get('email');
    const password = formData.get('password');

    if (!email || !password) {
      showNotification('请填写完整信息', 'error');
      return;
    }

    showLoading(true);

    // 调用登录API
    const response = await fetch('http://localhost:8000/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });

    const result = await response.json();

    if (response.ok && result.access_token) {
      // 保存token
      await setStorageData('ai_resume_auth_token', result.access_token);

      // 获取用户信息
      const userInfo = await fetchUserInfo(result.access_token);

      if (userInfo) {
        await setStorageData('ai_resume_user_info', userInfo);
        currentUser = userInfo;
        updateUserInfoUI(currentUser);
        hideLoginModal();
        showNotification('登录成功', 'success');

        // 重新加载简历列表
        await loadResumeList();
      } else {
        throw new Error('获取用户信息失败');
      }

    } else {
      throw new Error(result.message || '登录失败');
    }

  } catch (error) {
    console.error('❌ 登录失败:', error);
    showNotification('登录失败: ' + error.message, 'error');
  } finally {
    showLoading(false);
  }
}

/**
 * 处理注册按钮点击
 */
function handleRegisterClick() {
  // 切换到注册模式
  showRegisterModal();
}

/**
 * 显示注册模态框
 */
function showRegisterModal() {
  if (elements.registerModal) {
    hideLoginModal(); // 先隐藏登录框
    elements.registerModal.style.display = 'flex';
  }
}

/**
 * 隐藏注册模态框
 */
function hideRegisterModal() {
  if (elements.registerModal) {
    elements.registerModal.style.display = 'none';
  }
}

/**
 * 返回登录页面
 */
function backToLogin() {
  hideRegisterModal();
  showLoginModal();
}

/**
 * 处理注册表单提交
 */
async function handleRegisterSubmit(e) {
  e.preventDefault();

  try {
    const formData = new FormData(e.target);
    const email = formData.get('email');
    const password = formData.get('password');
    const confirmPassword = formData.get('confirmPassword');

    // 表单验证
    if (!email || !password || !confirmPassword) {
      showNotification('请填写完整信息', 'error');
      return;
    }

    if (password !== confirmPassword) {
      showNotification('两次输入的密码不一致', 'error');
      return;
    }

    if (password.length < 6) {
      showNotification('密码长度至少6位', 'error');
      return;
    }

    showLoading(true);

    // 调用注册API
    const response = await fetch('http://localhost:8000/api/v1/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        password
      })
    });

    const result = await response.json();

    if (response.ok) {
      // 注册成功
      hideRegisterModal();
      showNotification('注册成功，请登录', 'success');

      // 自动填充登录表单
      if (elements.loginForm) {
        const emailInput = elements.loginForm.querySelector('#email');
        if (emailInput) {
          emailInput.value = email;
        }
      }

      // 显示登录框
      showLoginModal();

    } else {
      throw new Error(result.message || '注册失败');
    }

  } catch (error) {
    console.error('❌ 注册失败:', error);
    showNotification('注册失败: ' + error.message, 'error');
  } finally {
    showLoading(false);
  }
}

/**
 * 处理退出
 */
async function handleLogout() {
  try {
    // 清除本地存储
    await removeStorageData('ai_resume_auth_token');
    await removeStorageData('ai_resume_user_info');

    currentUser = null;
    updateUserInfoUI(null);
    showNotification('已退出登录', 'success');

  } catch (error) {
    console.error('❌ 退出失败:', error);
  }
}

/**
 * 加载简历列表
 */
async function loadResumeList() {
  if (!currentUser || !elements.resumeSelect) return;

  try {
    const token = await getStorageData('ai_resume_auth_token');
    if (!token) return;

    const response = await fetch('http://localhost:8000/api/v1/resumes/', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.ok) {
      const resumes = await response.json();

      // 清空现有选项
      elements.resumeSelect.innerHTML = '<option value="">选择简历...</option>';

      // 添加简历选项
      resumes.forEach(resume => {
        const option = document.createElement('option');
        option.value = resume.id;
        option.textContent = resume.name || '未命名简历';
        elements.resumeSelect.appendChild(option);
      });
    }

  } catch (error) {
    console.warn('⚠️ 加载简历列表失败:', error);
  }
}

/**
 * 处理简历选择变化
 */
function handleResumeSelectChange() {
  const selectedValue = elements.resumeSelect?.value;
  if (selectedValue && elements.loadResumeBtn) {
    elements.loadResumeBtn.disabled = false;
  }
}

/**
 * 处理加载简历按钮点击
 */
async function handleLoadResumeClick() {
  const resumeId = elements.resumeSelect?.value;
  if (!resumeId) return;

  try {
    showLoading(true);

    const token = await getStorageData('ai_resume_auth_token');
    const response = await fetch(`http://localhost:8000/api/v1/resumes/${resumeId}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.ok) {
      const resume = await response.json();

      // 保存当前简历
      await setStorageData('ai_resume_current_resume', resume);

      // 更新UI
      if (elements.resumeName) elements.resumeName.textContent = resume.name;
      if (elements.resumeSummary) elements.resumeSummary.textContent = `${resume.education || ''}·${resume.experience || ''}年经验`;
      if (elements.resumeInfo) elements.resumeInfo.style.display = 'block';

      showNotification('简历加载成功', 'success');

    } else {
      throw new Error('加载简历失败');
    }

  } catch (error) {
    console.error('❌ 加载简历失败:', error);
    showNotification('加载简历失败: ' + error.message, 'error');
  } finally {
    showLoading(false);
  }
}


/**
 * 处理清除历史
 */
async function handleClearHistoryClick() {
  try {
    const response = await sendMessageToContentScript({
      action: 'clear_history'
    });

    if (response?.success) {
      showNotification('历史记录已清除', 'success');
    } else {
      throw new Error(response?.error || '清除失败');
    }

  } catch (error) {
    console.error('❌ 清除历史失败:', error);
    showNotification('清除历史失败: ' + error.message, 'error');
  }
}


/**
 * 处理查看分析详情
 */
function handleViewAnalysisClick() {
  console.log('📊 查看分析详情:', analysisResult);
  // 这里可以打开详细的分析结果页面
}

/**
 * 处理查看填写详情
 */
function handleViewFillClick() {
  console.log('📝 查看填写详情');
  // 这里可以打开详细的填写结果页面
}

/**
 * 向content script发送消息
 */
async function sendMessageToContentScript(message) {
  if (!currentTab) {
    throw new Error('没有活动的标签页');
  }

  try {
    const response = await chrome.tabs.sendMessage(currentTab.id, message);
    return response;
  } catch (error) {
    throw new Error('无法与页面通信，请刷新页面后重试');
  }
}

/**
 * 显示/隐藏加载状态
 */
function showLoading(show) {
  if (elements.loadingOverlay) {
    elements.loadingOverlay.style.display = show ? 'flex' : 'none';
  }
}

/**
 * 显示通知
 */
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.innerHTML = `
    <div class="notification-message">${message}</div>
  `;

  const container = elements.notificationContainer || document.body;
  container.appendChild(notification);

  // 自动移除
  setTimeout(() => {
    notification.remove();
  }, 3000);
}

/**
 * 显示错误
 */
function showError(message) {
  showNotification(message, 'error');
}

/**
 * 存储工具函数
 */
async function getStorageData(key) {
  const result = await chrome.storage.local.get([key]);
  return result[key];
}

async function setStorageData(key, value) {
  await chrome.storage.local.set({ [key]: value });
}

async function removeStorageData(key) {
  await chrome.storage.local.remove([key]);
}

// 错误处理
window.addEventListener('error', (event) => {
  console.error('🐛 Popup Script错误:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('🐛 未处理的Promise拒绝:', event.reason);
});
