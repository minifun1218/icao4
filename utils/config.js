// utils/config.js
// 项目配置文件

/**
 * API 配置
 * 根据环境自动切换
 */
const env = 'development' // 'development' | 'production'

const config = {
  development: {
    // 开发环境 API 地址
    apiBaseUrl: 'http://127.0.0.1:8000/api',
    // 开发环境资源地址（用于音频、图片等）
    baseUrl: 'http://127.0.0.1:8000',
    // 是否开启调试
    debug: true,
    // 日志级别
    logLevel: 'debug'
  },
  production: {
    // 生产环境 API 地址
    apiBaseUrl: 'https://your-api-domain.com/api',
    // 生产环境资源地址
    baseUrl: 'https://your-api-domain.com',
    // 是否开启调试
    debug: false,
    // 日志级别
    logLevel: 'error'
  }
}

// 当前环境配置
const currentConfig = config[env]

/**
 * 微信小程序配置
 */
const wxConfig = {
  // 小程序名称
  appName: 'ICAO4在线考试系统',
  // 版本号
  version: '1.0.0',
  // 题库版本
  questionBankVersion: '2025.10'
}

/**
 * 业务配置
 */
const businessConfig = {
  // 每页显示数量
  pageSize: 20,
  // token 本地存储key
  tokenKey: 'token',
  // 用户信息本地存储key
  userInfoKey: 'userInfo',
  // 考试时长（分钟）
  examDuration: {
    mock: 120,      // 模拟考试
    quick: 30,      // 快速测试
    special: 45,    // 专项考试
    real: 150       // 真题演练
  },
  // 考试题目数量
  examQuestionCount: {
    mock: 50,
    quick: 20,
    special: 30,
    real: 60
  },
  // 及格分数
  passingScore: 60,
  // 优秀分数
  excellentScore: 90
}

/**
 * 颜色主题配置
 */
const themeConfig = {
  primaryColor: '#1E90FF',
  successColor: '#4ECDC4',
  warningColor: '#FFD93D',
  dangerColor: '#FF6B6B',
  infoColor: '#95E1D3'
}

/**
 * 获取完整的 API URL
 */
function getApiUrl(path) {
  if (path.startsWith('http')) {
    return path
  }
  return `${currentConfig.apiBaseUrl}${path}`
}

/**
 * 日志输出
 */
function log(level, ...args) {
  if (!currentConfig.debug) return
  
  const levels = ['debug', 'info', 'warn', 'error']
  const currentLevel = levels.indexOf(currentConfig.logLevel)
  const messageLevel = levels.indexOf(level)
  
  if (messageLevel >= currentLevel) {
    console[level](...args)
  }
}

module.exports = {
  env,
  apiBaseUrl: currentConfig.apiBaseUrl,
  baseUrl: currentConfig.baseUrl,
  debug: currentConfig.debug,
  wxConfig,
  businessConfig,
  themeConfig,
  getApiUrl,
  log
}

