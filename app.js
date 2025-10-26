// app.js
const auth = require('./utils/auth.js')
const request = require('./utils/request.js')

App({
  onLaunch(options) {
    console.log('小程序启动', options)
    
    // 展示本地存储能力
    const logs = wx.getStorageSync('logs') || []
    logs.unshift(Date.now())
    wx.setStorageSync('logs', logs)

    // 初始化应用数据
    this.initAppData()

    // 检查登录状态
    this.checkLogin()
  },

  onShow(options) {
    console.log('小程序显示', options)
  },

  onHide() {
    console.log('小程序隐藏')
  },

  // 检查登录状态
  checkLogin() {
    const token = request.getToken()
    
    if (token) {
      // 已有 token，验证是否有效
      console.log('已有token，验证有效性')
      this.validateToken()
    } else {
      // 无 token，静默登录
      console.log('无token，开始静默登录')
      this.silentLogin()
    }
  },

  // 验证 token 有效性
  validateToken() {
    // 可以调用一个简单的接口验证 token
    const api = require('./utils/api.js')
    api.getUserInfo()
      .then(res => {
        console.log('Token有效，用户信息：', res.data)
        this.globalData.userInfo = res.data
      })
      .catch(err => {
        console.error('Token无效，重新登录', err)
        // token 无效，清除并重新登录
        request.clearToken()
        this.silentLogin()
      })
  },

  // 静默登录（不需要用户授权）
  silentLogin() {
    auth.wxLogin()
      .then(result => {
        console.log('静默登录成功', result)
        this.globalData.userInfo = result.userInfo
        
        wx.showToast({
          title: '登录成功',
          icon: 'success',
          duration: 1500
        })
      })
      .catch(err => {
        console.error('静默登录失败', err)
        // 登录失败不影响使用，用户可以稍后在个人中心手动登录
      })
  },

  // 初始化应用数据
  initAppData() {
    // 初始化学习数据
    if (!wx.getStorageSync('studyData')) {
      wx.setStorageSync('studyData', {
        totalQuestions: 1200,
        completedQuestions: 0,
        correctRate: 0,
        studyDays: 0
      })
    }

    // 初始化训练历史
    if (!wx.getStorageSync('trainingHistory')) {
      wx.setStorageSync('trainingHistory', [])
    }

    // 初始化考试历史
    if (!wx.getStorageSync('examHistory')) {
      wx.setStorageSync('examHistory', [])
    }
  },

  globalData: {
    userInfo: null,
    version: '1.0.0',
    // API 基础地址
    apiBaseUrl: 'http://127.0.0.1:8000/api',
    // 题库版本
    questionBankVersion: '2025.10'
  }
})
