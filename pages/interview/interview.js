// pages/interview/interview.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前状态：practicing-练习中，result-结果展示
    currentState: 'practicing',
    
    // 话题列表
    topics: [],
    
    // 当前话题索引
    currentTopicIndex: 0,
    
    // 当前问题索引（相对于当前话题）
    currentQuestionIndex: 0,
    
    // 问题状态：listening-听问题，answering-作答，finished-完成
    questionState: 'listening',
    
    // 音频管理器
    audioManager: null,
    
    // 录音管理器
    recorderManager: null,
    
    // 是否正在录音
    isRecording: false,
    
    // 每个问题作答时间（秒）
    answerTime: 60,
    
    // 剩余作答时间
    remainingTime: 60,
    
    // 计时器ID
    timerInterval: null,
    
    // 总训练时间（秒）
    totalTime: 1200, // 20分钟
    
    // 已用时间
    elapsedTime: 0,
    
    // 总计时器ID
    totalTimerInterval: null,
    
    // 用户录音记录 {topicId_questionId: filePath}
    userAnswers: {},
    
    // 已完成问题数
    completedQuestions: 0,
    
    // 总问题数
    totalQuestions: 0
  },

  onLoad(options) {
    // 初始化管理器
    this.initManagers()
    // 加载话题和问题
    this.loadTopics()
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
      console.log('问题音频开始播放')
    })
    
    audioManager.onEnded(() => {
      console.log('问题音频播放结束')
      // 播放结束，开始作答
      this.startAnswering()
    })
    
    audioManager.onError((res) => {
      console.error('音频播放错误:', res)
      // 错误时也进入作答环节
      this.startAnswering()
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
      const topic = this.data.topics[this.data.currentTopicIndex]
      const question = topic.questions[this.data.currentQuestionIndex]
      const key = `${topic.id}_${question.id}`
      
      const userAnswers = this.data.userAnswers
      userAnswers[key] = res.tempFilePath
      
      this.setData({
        isRecording: false,
        userAnswers: userAnswers
      })
    })
    
    recorderManager.onError((res) => {
      console.error('录音错误:', res)
      this.setData({
        isRecording: false
      })
    })
    
    this.setData({
      recorderManager: recorderManager
    })
  },

  // 加载话题
  loadTopics() {
    wx.showLoading({ title: '加载中...' })
    
    // 模拟从后端加载数据
    setTimeout(() => {
      const topics = this.generateMockTopics()
      
      // 计算总问题数
      let total = 0
      topics.forEach(topic => {
        total += topic.questions.length
      })
      
      this.setData({
        topics: topics,
        totalQuestions: total
      })
      
      wx.hideLoading()
      
      // 启用返回确认
      wx.enableAlertBeforeUnload({
        message: '当前训练未完成，确定要退出吗？'
      })
      
      // 开始总计时
      this.startTotalTimer()
      
      // 开始第一个问题
      this.startQuestion()
    }, 500)
  },

  // 生成模拟话题
  generateMockTopics() {
    return [
      {
        id: 1,
        title: 'Personal Background',
        titleCn: '个人背景',
        description: '关于您的飞行经历和职业发展',
        questions: [
          {
            id: 1,
            audioUrl: 'https://example.com/audio/q1_1.mp3',
            question: 'Could you please introduce yourself and tell us about your flying experience?',
            questionCn: '请介绍您自己以及您的飞行经验？'
          },
          {
            id: 2,
            audioUrl: 'https://example.com/audio/q1_2.mp3',
            question: 'What motivated you to become a pilot?',
            questionCn: '是什么促使您成为一名飞行员？'
          },
          {
            id: 3,
            audioUrl: 'https://example.com/audio/q1_3.mp3',
            question: 'Can you describe your most memorable flight experience?',
            questionCn: '您能描述一下最难忘的飞行经历吗？'
          }
        ]
      },
      {
        id: 2,
        title: 'Aviation Knowledge',
        titleCn: '航空知识',
        description: '关于航空专业知识和技能',
        questions: [
          {
            id: 1,
            audioUrl: 'https://example.com/audio/q2_1.mp3',
            question: 'How do you handle communication with ATC in challenging weather conditions?',
            questionCn: '在恶劣天气条件下，您如何与空管进行沟通？'
          },
          {
            id: 2,
            audioUrl: 'https://example.com/audio/q2_2.mp3',
            question: 'What procedures do you follow during an emergency situation?',
            questionCn: '在紧急情况下，您会遵循哪些程序？'
          },
          {
            id: 3,
            audioUrl: 'https://example.com/audio/q2_3.mp3',
            question: 'Can you explain the importance of crew resource management?',
            questionCn: '您能解释机组资源管理的重要性吗？'
          },
          {
            id: 4,
            audioUrl: 'https://example.com/audio/q2_4.mp3',
            question: 'How do you ensure passenger safety during flight?',
            questionCn: '在飞行过程中，您如何确保乘客安全？'
          }
        ]
      },
      {
        id: 3,
        title: 'Problem Solving',
        titleCn: '问题解决能力',
        description: '关于应对挑战和解决问题',
        questions: [
          {
            id: 1,
            audioUrl: 'https://example.com/audio/q3_1.mp3',
            question: 'Describe a difficult situation you faced while flying and how you resolved it.',
            questionCn: '描述您在飞行中遇到的困难情况以及如何解决的？'
          },
          {
            id: 2,
            audioUrl: 'https://example.com/audio/q3_2.mp3',
            question: 'How do you make decisions under pressure?',
            questionCn: '您如何在压力下做出决策？'
          },
          {
            id: 3,
            audioUrl: 'https://example.com/audio/q3_3.mp3',
            question: 'What would you do if you disagreed with your co-pilot?',
            questionCn: '如果您与副驾驶意见不一致，您会怎么做？'
          }
        ]
      },
      {
        id: 4,
        title: 'Future Plans',
        titleCn: '未来计划',
        description: '关于职业发展和未来目标',
        questions: [
          {
            id: 1,
            audioUrl: 'https://example.com/audio/q4_1.mp3',
            question: 'What are your career goals in aviation?',
            questionCn: '您在航空领域的职业目标是什么？'
          },
          {
            id: 2,
            audioUrl: 'https://example.com/audio/q4_2.mp3',
            question: 'How do you plan to improve your English proficiency?',
            questionCn: '您计划如何提高您的英语水平？'
          },
          {
            id: 3,
            audioUrl: 'https://example.com/audio/q4_3.mp3',
            question: 'Why do you want to achieve ICAO Level 4?',
            questionCn: '为什么您想要达到ICAO 4级？'
          }
        ]
      }
    ]
  },

  // 开始总计时
  startTotalTimer() {
    this.data.totalTimerInterval = setInterval(() => {
      const elapsed = this.data.elapsedTime + 1
      
      this.setData({
        elapsedTime: elapsed
      })
      
      if (elapsed >= this.data.totalTime) {
        // 时间到，自动完成
        this.finishInterview()
      }
    }, 1000)
  },

  // 开始问题
  startQuestion() {
    const topic = this.data.topics[this.data.currentTopicIndex]
    const question = topic.questions[this.data.currentQuestionIndex]
    
    if (!question) return
    
    this.setData({
      questionState: 'listening',
      remainingTime: this.data.answerTime
    })
    
    // 播放问题音频
    this.playQuestionAudio(question)
  },

  // 播放问题音频
  playQuestionAudio(question) {
    console.log('播放问题:', question.question)
    
    this.data.audioManager.src = question.audioUrl
    this.data.audioManager.play()
    
    // 模拟播放（8秒后自动结束）
    setTimeout(() => {
      this.data.audioManager.stop()
      this.startAnswering()
    }, 8000)
  },

  // 开始作答
  startAnswering() {
    this.setData({
      questionState: 'answering',
      remainingTime: this.data.answerTime
    })
    
    // 自动开始录音
    this.data.recorderManager.start({
      duration: 60000, // 最长60秒
      sampleRate: 44100,
      numberOfChannels: 1,
      encodeBitRate: 192000,
      format: 'mp3'
    })
    
    // 开始作答计时
    this.startAnswerTimer()
  },

  // 开始作答计时
  startAnswerTimer() {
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

  // 下一题
  nextQuestion() {
    // 停止录音
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
    }
    
    // 清除计时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    
    const topic = this.data.topics[this.data.currentTopicIndex]
    const nextQuestionIndex = this.data.currentQuestionIndex + 1
    
    if (nextQuestionIndex < topic.questions.length) {
      // 继续当前话题的下一题
      this.setData({
        currentQuestionIndex: nextQuestionIndex,
        completedQuestions: this.data.completedQuestions + 1
      })
      this.startQuestion()
    } else {
      // 当前话题所有问题完成
      this.finishTopic()
    }
  },

  // 完成当前话题
  finishTopic() {
    const nextTopicIndex = this.data.currentTopicIndex + 1
    
    if (nextTopicIndex < this.data.topics.length) {
      // 还有下一个话题
      this.setData({
        currentTopicIndex: nextTopicIndex,
        currentQuestionIndex: 0,
        completedQuestions: this.data.completedQuestions + 1
      })
      
      // 开始下一个话题的第一个问题
      setTimeout(() => {
        this.startQuestion()
      }, 1000)
    } else {
      // 所有话题完成
      this.finishInterview()
    }
  },

  // 完成面试
  finishInterview() {
    // 清除计时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    if (this.data.totalTimerInterval) {
      clearInterval(this.data.totalTimerInterval)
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
    const completedCount = Object.keys(this.data.userAnswers).length
    
    this.setData({
      currentState: 'result',
      completedQuestions: completedCount
    })
  },

  // 播放录音
  playAnswer(e) {
    const topicId = e.currentTarget.dataset.topicId
    const questionId = e.currentTarget.dataset.questionId
    const key = `${topicId}_${questionId}`
    const filePath = this.data.userAnswers[key]
    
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

  // 返回训练中心
  goBackToTrain() {
    wx.navigateBack()
  },

  // 清理资源
  cleanup() {
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    if (this.data.totalTimerInterval) {
      clearInterval(this.data.totalTimerInterval)
    }
    if (this.data.audioManager) {
      this.data.audioManager.destroy()
    }
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
    }
  },

  // 格式化时间
  formatTime(seconds) {
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
})

