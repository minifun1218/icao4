// pages/listening-qa/listening-qa.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前状态：practicing-练习中，result-结果展示
    currentState: 'practicing',
    
    // 对话列表
    dialogues: [],
    
    // 当前对话索引
    currentDialogueIndex: 0,
    
    // 当前问题索引（相对于当前对话）
    currentQuestionIndex: 0,
    
    // 对话播放状态：listening-听对话，answering-答题，finished-完成
    dialogueState: 'listening',
    
    // 音频管理器
    audioManager: null,
    
    // 录音管理器
    recorderManager: null,
    
    // 是否正在录音
    isRecording: false,
    
    // 当前问题作答时间（秒）
    answerTime: 20,
    
    // 剩余作答时间
    remainingTime: 20,
    
    // 计时器ID
    timerInterval: null,
    
    // 用户录音记录 {dialogueId_questionIndex: filePath}
    userAnswers: {},
    
    // 总题数
    totalQuestions: 6
  },

  onLoad(options) {
    // 初始化管理器
    this.initManagers()
    // 加载对话
    this.loadDialogues()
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
      console.log('对话开始播放')
    })
    
    audioManager.onEnded(() => {
      console.log('对话播放结束，开始答题')
      // 播放结束，进入答题环节
      this.startAnswering()
    })
    
    audioManager.onError((res) => {
      console.error('音频播放错误:', res)
      wx.showToast({
        title: '音频加载失败',
        icon: 'none'
      })
      // 模拟播放完成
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
      const dialogueId = this.data.dialogues[this.data.currentDialogueIndex].id
      const questionIndex = this.data.currentQuestionIndex
      const key = `${dialogueId}_${questionIndex}`
      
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

  // 加载对话
  loadDialogues() {
    wx.showLoading({ title: '加载中...' })
    
    // 模拟从后端加载数据
    setTimeout(() => {
      const dialogues = this.generateMockDialogues()
      
      this.setData({
        dialogues: dialogues
      })
      
      wx.hideLoading()
      
      // 启用返回确认
      wx.enableAlertBeforeUnload({
        message: '当前训练未完成，确定要退出吗？'
      })
      
      // 开始播放第一段对话
      this.playDialogue()
    }, 500)
  },

  // 生成模拟对话
  generateMockDialogues() {
    return [
      {
        id: 1,
        title: 'Dialogue 1',
        titleCn: '对话 1',
        topic: '飞行前准备',
        audioUrl: 'https://example.com/audio/dialogue_1.mp3',
        transcript: 'Pilot: Good morning, this is Flight CA123 requesting pushback clearance...',
        transcriptCn: '飞行员：早上好，这是CA123航班请求推出许可...',
        questions: [
          {
            id: 1,
            question: 'What is the flight number?',
            questionCn: '航班号是什么？',
            wordLimit: 15
          },
          {
            id: 2,
            question: 'What clearance is the pilot requesting?',
            questionCn: '飞行员正在请求什么许可？',
            wordLimit: 15
          },
          {
            id: 3,
            question: 'What is the weather condition mentioned?',
            questionCn: '提到的天气状况是什么？',
            wordLimit: 15
          }
        ]
      },
      {
        id: 2,
        title: 'Dialogue 2',
        titleCn: '对话 2',
        topic: '空中交通管制',
        audioUrl: 'https://example.com/audio/dialogue_2.mp3',
        transcript: 'ATC: CA123, you are cleared for takeoff runway 36L...',
        transcriptCn: '管制员：CA123，许可从36L跑道起飞...',
        questions: [
          {
            id: 1,
            question: 'Which runway is assigned?',
            questionCn: '指定的跑道是哪一条？',
            wordLimit: 15
          },
          {
            id: 2,
            question: 'What is the initial altitude?',
            questionCn: '初始高度是多少？',
            wordLimit: 15
          },
          {
            id: 3,
            question: 'What instruction was given about heading?',
            questionCn: '关于航向给出了什么指令？',
            wordLimit: 15
          }
        ]
      }
    ]
  },

  // 播放对话
  playDialogue() {
    const dialogue = this.data.dialogues[this.data.currentDialogueIndex]
    
    if (!dialogue) return
    
    this.setData({
      dialogueState: 'listening',
      currentQuestionIndex: 0
    })
    
    console.log('播放对话:', dialogue.title)
    
    this.data.audioManager.src = dialogue.audioUrl
    this.data.audioManager.play()
    
    // 模拟对话播放（15秒后自动结束）
    setTimeout(() => {
      this.data.audioManager.stop()
      this.startAnswering()
    }, 15000)
  },

  // 开始答题
  startAnswering() {
    this.setData({
      dialogueState: 'answering',
      currentQuestionIndex: 0,
      remainingTime: this.data.answerTime
    })
    
    // 自动开始第一题录音
    this.startQuestionRecording()
  },

  // 开始问题录音
  startQuestionRecording() {
    // 开始录音
    this.data.recorderManager.start({
      duration: 20000, // 最长20秒
      sampleRate: 44100,
      numberOfChannels: 1,
      encodeBitRate: 192000,
      format: 'mp3'
    })
    
    // 开始倒计时
    this.startQuestionTimer()
  },

  // 开始问题计时
  startQuestionTimer() {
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
    
    const dialogue = this.data.dialogues[this.data.currentDialogueIndex]
    const nextQuestionIndex = this.data.currentQuestionIndex + 1
    
    if (nextQuestionIndex < dialogue.questions.length) {
      // 继续当前对话的下一题
      this.setData({
        currentQuestionIndex: nextQuestionIndex,
        remainingTime: this.data.answerTime
      })
      this.startQuestionRecording()
    } else {
      // 当前对话所有问题回答完毕
      this.finishDialogue()
    }
  },

  // 完成当前对话
  finishDialogue() {
    const nextDialogueIndex = this.data.currentDialogueIndex + 1
    
    if (nextDialogueIndex < this.data.dialogues.length) {
      // 还有下一段对话
      this.setData({
        currentDialogueIndex: nextDialogueIndex,
        dialogueState: 'listening',
        currentQuestionIndex: 0
      })
      
      // 播放下一段对话
      setTimeout(() => {
        this.playDialogue()
      }, 1000)
    } else {
      // 所有对话完成
      this.finishTraining()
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
    const completedCount = Object.keys(this.data.userAnswers).length
    
    this.setData({
      currentState: 'result',
      completedCount: completedCount
    })
  },

  // 播放录音
  playAnswer(e) {
    const dialogueId = e.currentTarget.dataset.dialogueId
    const questionIndex = e.currentTarget.dataset.questionIndex
    const key = `${dialogueId}_${questionIndex}`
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
    if (this.data.audioManager) {
      this.data.audioManager.destroy()
    }
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
    }
  }
})

