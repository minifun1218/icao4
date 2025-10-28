// utils/api.js
// API 接口统一管理

const request = require('./request.js')

/**
 * ==================== 认证相关 ====================
 */

// 微信登录
const login = (code) => request.post('/auth/wxlogin', { code })

// 刷新token
const refreshToken = (token) => request.post('/auth/refresh', { token })

// 退出登录
const logout = () => request.post('/auth/logout')

/**
 * ==================== 用户相关 ====================
 */

// 获取用户信息
const getUserInfo = () => request.get('/auth/info')

// 更新用户信息
const updateUserInfo = (data) => request.post('/auth/update', data)

// 获取用户学习统计
const getUserStats = () => request.get('/auth/stats')

/**
 * ==================== 题库相关 ====================
 */

// 获取题目列表
const getQuestions = (params) => request.get('/exam/questions/list', params)

// 获取指定分类的题目
const getQuestionsByCategory = (category) => request.get(`/exam/questions/category/${category}`)

// 获取单个题目详情
const getQuestionDetail = (id) => request.get(`/exam/questions/${id}`)

// 随机获取题目
const getRandomQuestions = (count) => request.get('/exam/questions/random', { count })

/**
 * ==================== 训练相关 ====================
 */

// 开始训练
const startTraining = (data) => request.post('/training/start', data)

// 提交训练答案
const submitTrainingAnswer = (data) => request.post('/training/submit', data)

// 获取训练历史
const getTrainingHistory = (params) => request.get('/training/history', params)

// 获取训练详情
const getTrainingDetail = (id) => request.get(`/training/${id}`)

// 获取训练统计
const getTrainingStats = () => request.get('/training/stats')

/**
 * ==================== 听力理解训练 ====================
 */

// 获取听力理解题目列表
const getListeningQuestions = (mode, count) => request.get('/mcq/questions', { mode, count })

// 提交听力理解答案
const submitListeningAnswers = (data) => request.post('/mcq/submit/', data)

// 查看所有听力理解题目
const getAllListingQuestions = () => request.get('/mcq/questions/all/')

// 获取听力理解统计信息
const getListeningStats = () => request.get('/mcq/stats')

// 获取指定id下的所有的题目
const getQuestionsById = (id) => request.get('/mcq/questions', {id})

// 随机获取一个题目
const getQuestionsByRandom = () => request.get('/mcq/questions?mode=random')


/**
 * ==================== 考试相关 ====================
 */

// 开始考试
const startExam = (data) => request.post('/exam/start', data)

// 提交考试答案
const submitExam = (data) => request.post('/exam/submit', data)

// 获取考试历史
const getExamHistory = (params) => request.get('/exam/history', params)

// 获取考试详情
const getExamDetail = (id) => request.get(`/exam/${id}`)

// 获取考试统计
const getExamStats = () => request.get('/exam/stats')

/**
 * ==================== 错题本相关 ====================
 */

// 获取错题列表
const getWrongQuestions = (params) => request.get('/wrong/list', params)

// 添加到错题本
const addToWrong = (data) => request.post('/wrong/add', data)

// 从错题本移除
const removeFromWrong = (id) => request.del(`/wrong/${id}`)

/**
 * ==================== 收藏相关 ====================
 */

// 获取收藏列表
const getFavorites = (params) => request.get('/favorite/list', params)

// 添加收藏
const addFavorite = (data) => request.post('/favorite/add', data)

// 取消收藏
const removeFavorite = (id) => request.del(`/favorite/${id}`)

/**
 * ==================== 证书相关 ====================
 */

// 获取证书列表
const getCertificates = () => request.get('/certificate/list')

// 申请证书
const applyCertificate = (data) => request.post('/certificate/apply', data)

/**
 * ==================== 消息通知相关 ====================
 */

// 获取消息列表
const getMessages = (params) => request.get('/message/list', params)

// 标记消息已读
const markMessageRead = (id) => request.post(`/message/${id}/read`)

// 获取未读消息数量
const getUnreadCount = () => request.get('/message/unread-count')

/**
 * ==================== 公告相关 ====================
 */

// 获取公告列表
const getNotices = (params) => request.get('/notice/list', params)

// 获取导播图
const getBanners = (params) => request.get('/banner/list', params)

// 获取公告详情
const getNoticeDetail = (id) => request.get(`/notice/${id}`)

/**
 * ==================== 单词相关 ====================
 */

// 获取单词统计数量
const getVocabularyStats = () => request.get('/vocab/stats')

// 获取单词主题列表
const getVocabularyThemes = () => request.get('/vocab/themes')

// 获取主题下的单词列表
const getVocabularyList = (themeId) => request.get(`/vocab/theme/${themeId}`)

// 获取单词详情
const getVocabularyDetail = (id) => request.get(`/vocab/${id}`)

// 标记单词为已掌握
const markVocabularyMastered = (id, mastered) => request.post('/vocab/mark/', { id, mastered })

/**
 * ==================== 术语相关 ====================
 */

// 获取术语统计数量
const getTerminologyStats = () => request.get('/term/stats')

// 获取术语主题列表
const getTerminologyThemes = () => request.get('/term/themes')

// 获取主题下的术语列表
const getTerminologyList = (themeId) => request.get(`/term/theme/${themeId}`)

// 获取术语详情
const getTerminologyDetail = (id) => request.get(`/term/${id}`)

// 标记术语为已掌握
const markTerminologyMastered = (id, mastered) => request.post('/term/mark/', { id, mastered })

/**
 * ==================== 故事复述训练 ====================
 */

// 查看所有故事复述题目
const getAllStoryQuestions = () => request.get('/story/questions/all/')

// 获取指定id下的所有故事题目
const getStoryQuestionsById = (id) => request.get('/story/questions', {id})

// 随机获取一个故事题目
const getStoryQuestionsByRandom = () => request.get('/story/questions?mode=random')

// 提交故事复述答案
const submitStoryAnswers = (data) => request.post('/story/submit/', data)

/**
 * ==================== 听力简答训练 ====================
 */
const getAllLsaQuestions = () => request.get('/lsa/questions/all/')

// 获取指定id下的所有听力简答题目
const getLsaQuestionsById = (id) => request.get('/lsa/questions', {id})

// 随机获取一个听力简答题目
const getLsaQuestionsByRandom = () => request.get('/lsa/questions?mode=random')

// 提交听力简答答案
const submitLsaAnswers = (data) => request.post('/lsa/submit/', data)


/**
 * ==================== 模拟通话训练 ====================
 */
const getAllSimulationQuestions = () => request.get('/atc/questions/all/')

const getSimulationQuestionsById = (id) => request.get('/atc/questions', {id})

const getSimulationQuestionsByRandom = () => request.get('/atc/questions?mode=random')

const submitSimulationAnswers = (data) => request.post('/atc/submit/', data)


/**
 * ==================== OPI训练 ====================
 */

const getAllOpiQuestions = () => request.get('/opi/questions/all/')

const getOpiQuestionsById = (id) => request.get('/opi/questions', { id })

const getOpiQuestionsByRandom = () => request.get('/opi/questions?mode=random')

const submitOpiAnswers = (data) => request.post('/opi/submit/', data)

module.exports = {
  // 认证
  login,
  refreshToken,
  logout,
  
  // 用户
  getUserInfo,
  updateUserInfo,
  getUserStats,
  
  // 题库
  getQuestions,
  getQuestionsByCategory,
  getQuestionDetail,
  getRandomQuestions,
  
  // 训练
  startTraining,
  submitTrainingAnswer,
  getTrainingHistory,
  getTrainingDetail,
  getTrainingStats,
  
  // 听力理解训练
  getListeningQuestions,
  submitListeningAnswers,
  getListeningStats,
  getAllListingQuestions,
  getQuestionsById,
  getQuestionsByRandom,

  // 考试
  startExam,
  submitExam,
  getExamHistory,
  getExamDetail,
  getExamStats,
  
  // 错题本
  getWrongQuestions,
  addToWrong,
  removeFromWrong,
  
  // 收藏
  getFavorites,
  addFavorite,
  removeFavorite,
  
  // 证书
  getCertificates,
  applyCertificate,
  
  // 消息
  getMessages,
  markMessageRead,
  getUnreadCount,
  
  // 公告
  getNotices,
  getNoticeDetail,
  
  // 轮播图
  getBanners,
  
  // 单词
  getVocabularyStats,
  getVocabularyThemes,
  getVocabularyList,
  getVocabularyDetail,
  markVocabularyMastered,
  
  // 术语
  getTerminologyStats,
  getTerminologyThemes,
  getTerminologyList,
  getTerminologyDetail,
  markTerminologyMastered,
  
  // 故事复述训练
  getAllStoryQuestions,
  getStoryQuestionsById,
  getStoryQuestionsByRandom,
  submitStoryAnswers,
  
  // 听力简答训练
  getAllLsaQuestions,
  getLsaQuestionsById,
  getLsaQuestionsByRandom,
  submitLsaAnswers,

  // 模拟通话训练
  getAllSimulationQuestions,
  getSimulationQuestionsById,
  getSimulationQuestionsByRandom,
  submitSimulationAnswers,

  // OPI训练
  getAllOpiQuestions,
  getOpiQuestionsById,
  getOpiQuestionsByRandom,
  submitOpiAnswers,

}

