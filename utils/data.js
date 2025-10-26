// utils/data.js
// 数据管理工具类

/**
 * 获取学习数据
 */
function getStudyData() {
  return wx.getStorageSync('studyData') || {
    totalQuestions: 1200,
    completedQuestions: 0,
    correctRate: 0,
    studyDays: 0
  }
}

/**
 * 更新学习数据
 */
function updateStudyData(data) {
  const currentData = getStudyData()
  const newData = { ...currentData, ...data }
  wx.setStorageSync('studyData', newData)
  return newData
}

/**
 * 获取训练历史
 */
function getTrainingHistory() {
  return wx.getStorageSync('trainingHistory') || []
}

/**
 * 添加训练记录
 */
function addTrainingRecord(record) {
  const history = getTrainingHistory()
  const newRecord = {
    id: Date.now(),
    ...record,
    time: formatDateTime(new Date())
  }
  history.unshift(newRecord)
  wx.setStorageSync('trainingHistory', history)
  return newRecord
}

/**
 * 获取考试历史
 */
function getExamHistory() {
  return wx.getStorageSync('examHistory') || []
}

/**
 * 添加考试记录
 */
function addExamRecord(record) {
  const history = getExamHistory()
  const newRecord = {
    id: Date.now(),
    ...record,
    date: formatDate(new Date()),
    status: getExamStatus(record.score, record.total)
  }
  history.unshift(newRecord)
  wx.setStorageSync('examHistory', history)
  return newRecord
}

/**
 * 判断考试状态
 */
function getExamStatus(score, total) {
  const percentage = (score / total) * 100
  if (percentage >= 90) return 'excellent'
  if (percentage >= 60) return 'passed'
  return 'failed'
}

/**
 * 获取用户信息
 */
function getUserInfo() {
  return wx.getStorageSync('userInfo') || null
}

/**
 * 保存用户信息
 */
function saveUserInfo(userInfo) {
  wx.setStorageSync('userInfo', userInfo)
  return userInfo
}

/**
 * 格式化日期 YYYY-MM-DD
 */
function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 格式化日期时间 YYYY-MM-DD HH:mm
 */
function formatDateTime(date) {
  const dateStr = formatDate(date)
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${dateStr} ${hours}:${minutes}`
}

/**
 * 计算正确率
 */
function calculateAccuracy(correct, total) {
  if (total === 0) return 0
  return Math.round((correct / total) * 100)
}

/**
 * 清除所有数据（慎用）
 */
function clearAllData() {
  wx.removeStorageSync('studyData')
  wx.removeStorageSync('trainingHistory')
  wx.removeStorageSync('examHistory')
  wx.removeStorageSync('userInfo')
  console.log('所有数据已清除')
}

module.exports = {
  getStudyData,
  updateStudyData,
  getTrainingHistory,
  addTrainingRecord,
  getExamHistory,
  addExamRecord,
  getExamStatus,
  getUserInfo,
  saveUserInfo,
  formatDate,
  formatDateTime,
  calculateAccuracy,
  clearAllData
}

