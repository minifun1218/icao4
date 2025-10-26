// pages/retelling/retelling.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前状态：mode-选择模式，practicing-练习中，result-结果展示
    currentState: 'mode',
    
    // 训练模式：random-随机，sequential-顺序
    selectedMode: '',
    
    // 题目列表
    questions: [],
    
    // 当前题目索引
    currentQuestionIndex: 0,
    
    // 音频管理器
    audioManager: null,
    
    // 音频播放状态：waiting-等待，playing-播放中，interval-间隔中，finished-完成
    audioStatus: 'waiting',
    
    // 当前播放次数（1或2）
    playCount: 0,
    
    // 准备和复述时间（秒）
    preparationTime: 300, // 5分钟
    
    // 剩余准备时间
    remainingTime: 300,
    
    // 计时器ID
    timerInterval: null,
    
    // 录音管理器
    recorderManager: null,
    
    // 录音状态
    isRecording: false,
    
    // 录音文件路径
    recordFilePath: '',
    
    // 用户录音记录 {questionId: filePath}
    userRecordings: {},
    
    // 已完成题目数
    completedCount: 0
  },

  onLoad(options) {
    // 初始化音频和录音管理器
    this.initManagers()
  },

  onShow() {
    // 练习中启用返回确认
    if (this.data.currentState === 'practicing') {
      wx.enableAlertBeforeUnload({
        message: '当前训练未完成，确定要退出吗？'
      })
    }
  },

  onHide() {
    wx.disableAlertBeforeUnload()
  },

  onUnload() {
    wx.disableAlertBeforeUnload()
    this.cleanup()
  },

  // 初始化管理器
  initManagers() {
    // 音频管理器
    const audioManager = wx.createInnerAudioContext()
    
    audioManager.onPlay(() => {
      console.log('音频开始播放')
      this.setData({
        audioStatus: 'playing'
      })
    })
    
    audioManager.onEnded(() => {
      console.log('音频播放结束，当前播放次数:', this.data.playCount)
      
      if (this.data.playCount === 1) {
        // 第一遍播放完成，等待5秒后播放第二遍
        this.setData({
          audioStatus: 'interval'
        })
        
        setTimeout(() => {
          this.playAudio()
        }, 5000)
      } else {
        // 两遍都播放完成
        this.setData({
          audioStatus: 'finished'
        })
        // 开始准备和复述计时
        this.startPreparationTimer()
      }
    })
    
    audioManager.onError((res) => {
      console.error('音频播放错误:', res)
      wx.showToast({
        title: '音频加载失败',
        icon: 'none'
      })
    })
    
    this.setData({
      audioManager: audioManager
    })
    
    // 录音管理器
    const recorderManager = wx.getRecorderManager()
    
    recorderManager.onStart(() => {
      console.log('开始录音')
      this.setData({
        isRecording: true
      })
    })
    
    recorderManager.onStop((res) => {
      console.log('录音停止', res.tempFilePath)
      const questionId = this.data.questions[this.data.currentQuestionIndex].id
      const userRecordings = this.data.userRecordings
      userRecordings[questionId] = res.tempFilePath
      
      this.setData({
        isRecording: false,
        recordFilePath: res.tempFilePath,
        userRecordings: userRecordings
      })
      
      wx.showToast({
        title: '录音已保存',
        icon: 'success'
      })
    })
    
    recorderManager.onError((res) => {
      console.error('录音错误:', res)
      this.setData({
        isRecording: false
      })
      wx.showToast({
        title: '录音失败',
        icon: 'none'
      })
    })
    
    this.setData({
      recorderManager: recorderManager
    })
  },

  // 选择训练模式
  selectMode(e) {
    const mode = e.currentTarget.dataset.mode
    this.setData({
      selectedMode: mode
    })
    
    this.loadQuestions(mode)
  },

  // 加载题目
  loadQuestions(mode) {
    wx.showLoading({ title: '加载题目...' })
    
    // 模拟从后端加载题目
    setTimeout(() => {
      const questions = this.generateMockQuestions(10)
      
      // 如果是随机模式，打乱题目顺序
      if (mode === 'random') {
        this.shuffleArray(questions)
      }
      
      this.setData({
        questions: questions,
        currentState: 'practicing',
        currentQuestionIndex: 0,
        userRecordings: {}
      })
      
      wx.hideLoading()
      
      // 启用返回确认
      wx.enableAlertBeforeUnload({
        message: '当前训练未完成，确定要退出吗？'
      })
      
      // 开始播放第一题音频
      this.startQuestion()
    }, 500)
  },

  // 生成模拟题目
  generateMockQuestions(count) {
    const questions = []
    const topics = [
      '飞行事故调查',
      '紧急迫降事件',
      '天气导致的航班延误',
      '机场安全检查',
      '飞行员培训经历',
      '空中交通管制',
      '航空公司服务',
      '飞机维护检修',
      '乘客突发疾病',
      '机场地面操作'
    ]
    
    for (let i = 0; i < count; i++) {
      questions.push({
        id: i + 1,
        topic: topics[i % topics.length],
        title: `Story ${i + 1}`,
        titleCn: `故事 ${i + 1}`,
        audioUrl: `https://example.com/audio/retelling_${i + 1}.mp3`,
        content: 'This is a sample story content for retelling practice...',
        contentCn: '这是一段用于复述练习的示例故事内容...',
        keyPoints: [
          'Key point 1: Main event',
          'Key point 2: Important details',
          'Key point 3: Conclusion'
        ],
        keyPointsCn: [
          '要点1：主要事件',
          '要点2：重要细节',
          '要点3：结论'
        ]
      })
    }
    
    return questions
  },

  // 打乱数组
  shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]]
    }
  },

  // 开始当前题目
  startQuestion() {
    this.setData({
      audioStatus: 'waiting',
      playCount: 0,
      remainingTime: this.data.preparationTime,
      isRecording: false,
      recordFilePath: ''
    })
    
    // 播放第一遍音频
    setTimeout(() => {
      this.playAudio()
    }, 1000)
  },

  // 播放音频
  playAudio() {
    const question = this.data.questions[this.data.currentQuestionIndex]
    
    if (!question) return
    
    const playCount = this.data.playCount + 1
    this.setData({
      playCount: playCount
    })
    
    console.log(`开始播放第 ${playCount} 遍`)
    
    this.data.audioManager.src = question.audioUrl
    this.data.audioManager.play()
    
    // 模拟音频播放（10秒后自动结束）
    setTimeout(() => {
      if (this.data.audioStatus === 'playing') {
        this.data.audioManager.stop()
        
        if (this.data.playCount === 1) {
          this.setData({
            audioStatus: 'interval'
          })
          setTimeout(() => {
            this.playAudio()
          }, 5000)
        } else {
          this.setData({
            audioStatus: 'finished'
          })
          this.startPreparationTimer()
        }
      }
    }, 10000)
  },

  // 开始准备和复述计时
  startPreparationTimer() {
    this.data.timerInterval = setInterval(() => {
      const remaining = this.data.remainingTime - 1
      
      if (remaining <= 0) {
        // 时间到，自动进入下一题
        clearInterval(this.data.timerInterval)
        this.nextQuestion()
        return
      }
      
      this.setData({
        remainingTime: remaining
      })
    }, 1000)
  },

  // 开始录音
  startRecording() {
    if (this.data.isRecording) {
      // 停止录音
      this.data.recorderManager.stop()
    } else {
      // 开始录音
      this.data.recorderManager.start({
        duration: 300000, // 最长5分钟
        sampleRate: 44100,
        numberOfChannels: 1,
        encodeBitRate: 192000,
        format: 'mp3'
      })
    }
  },

  // 播放录音
  playRecording() {
    const questionId = this.data.questions[this.data.currentQuestionIndex].id
    const filePath = this.data.userRecordings[questionId]
    
    if (!filePath) {
      wx.showToast({
        title: '暂无录音',
        icon: 'none'
      })
      return
    }
    
    const innerAudioContext = wx.createInnerAudioContext()
    innerAudioContext.src = filePath
    innerAudioContext.play()
    
    innerAudioContext.onError((res) => {
      wx.showToast({
        title: '播放失败',
        icon: 'none'
      })
    })
  },

  // 下一题
  nextQuestion() {
    // 清除计时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    
    // 停止录音
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
    }
    
    const nextIndex = this.data.currentQuestionIndex + 1
    
    if (nextIndex >= this.data.questions.length) {
      // 已完成所有题目
      this.finishTraining()
      return
    }
    
    this.setData({
      currentQuestionIndex: nextIndex
    })
    
    // 开始下一题
    this.startQuestion()
  },

  // 上一题
  prevQuestion() {
    if (this.data.currentQuestionIndex > 0) {
      // 清除计时器
      if (this.data.timerInterval) {
        clearInterval(this.data.timerInterval)
      }
      
      // 停止录音
      if (this.data.isRecording) {
        this.data.recorderManager.stop()
      }
      
      this.setData({
        currentQuestionIndex: this.data.currentQuestionIndex - 1
      })
      
      // 开始题目
      this.startQuestion()
    }
  },

  // 完成训练
  finishTraining() {
    // 清除计时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    
    // 停止音频和录音
    if (this.data.audioManager) {
      this.data.audioManager.stop()
    }
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
    }
    
    // 禁用返回确认
    wx.disableAlertBeforeUnload()
    
    // 统计完成数量
    const completedCount = Object.keys(this.data.userRecordings).length
    
    this.setData({
      currentState: 'result',
      completedCount: completedCount
    })
  },

  // 重新训练
  restartTraining() {
    this.setData({
      currentState: 'mode',
      selectedMode: '',
      questions: [],
      currentQuestionIndex: 0,
      userRecordings: {}
    })
  },

  // 返回训练中心
  goBackToTrain() {
    wx.navigateBack()
  },

  // 清理资源
  cleanup() {
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    if (this.data.audioManager) {
      this.data.audioManager.destroy()
    }
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
    }
  }
})

