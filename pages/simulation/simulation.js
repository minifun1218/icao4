// pages/simulation/simulation.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前状态：practicing-练习中，result-结果展示
    currentState: 'practicing',
    
    // 对话回合列表
    rounds: [],
    
    // 当前回合索引
    currentRoundIndex: 0,
    
    // 总回合数
    totalRounds: 30,
    
    // 回合状态：listening-听发言，prompting-听提示，answering-作答，finished-完成
    roundState: 'listening',
    
    // 音频管理器
    audioManager: null,
    
    // 录音管理器
    recorderManager: null,
    
    // 是否正在录音
    isRecording: false,
    
    // 每回合作答时间（秒）
    answerTime: 17,
    
    // 剩余作答时间
    remainingTime: 17,
    
    // 计时器ID
    timerInterval: null,
    
    // 总训练时间（秒）
    totalTime: 1200, // 20分钟
    
    // 已用时间
    elapsedTime: 0,
    
    // 总计时器ID
    totalTimerInterval: null,
    
    // 用户录音记录 {roundId: filePath}
    userAnswers: {},
    
    // 已完成回合数
    completedRounds: 0,
    
    // 场景信息
    scenario: {
      airport: '武汉天河机场',
      airportCode: 'ZHHH',
      runway: '04/22',
      weather: '晴，能见度10公里',
      wind: '东北风 5米/秒'
    },
    
    // 雷达信息（模拟数据）
    radarData: {
      aircrafts: []
    }
  },

  onLoad(options) {
    // 初始化管理器
    this.initManagers()
    // 加载对话回合
    this.loadRounds()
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
    })
    
    audioManager.onEnded(() => {
      console.log('音频播放结束')
      this.handleAudioEnded()
    })
    
    audioManager.onError((res) => {
      console.error('音频播放错误:', res)
      this.handleAudioEnded()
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
      const roundId = this.data.rounds[this.data.currentRoundIndex].id
      
      const userAnswers = this.data.userAnswers
      userAnswers[roundId] = res.tempFilePath
      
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

  // 加载对话回合
  loadRounds() {
    wx.showLoading({ title: '加载中...' })
    
    // 模拟从后端加载数据
    setTimeout(() => {
      const rounds = this.generateMockRounds()
      
      // 更新雷达数据
      this.updateRadarData(rounds[0])
      
      this.setData({
        rounds: rounds
      })
      
      wx.hideLoading()
      
      // 启用返回确认
      wx.enableAlertBeforeUnload({
        message: '当前训练未完成，确定要退出吗？'
      })
      
      // 开始总计时
      this.startTotalTimer()
      
      // 开始第一个回合
      this.startRound()
    }, 500)
  },

  // 生成模拟回合
  generateMockRounds() {
    const rounds = []
    const situations = [
      '请求推出',
      '请求滑行',
      '请求起飞',
      '报告位置',
      '请求爬升',
      '请求航向',
      '报告高度',
      '请求进近',
      '请求着陆',
      '报告落地'
    ]
    
    for (let i = 0; i < 30; i++) {
      rounds.push({
        id: i + 1,
        callSign: `CES${5000 + i}`,
        situation: situations[i % situations.length],
        pilotAudioUrl: `https://example.com/audio/pilot_${i + 1}.mp3`,
        pilotMessage: `武汉地面，${situations[i % situations.length]}，${`CES${5000 + i}`}`,
        promptAudioUrl: `https://example.com/audio/prompt_${i + 1}.mp3`,
        promptMessage: '请以管制员身份回应飞行员',
        radarInfo: {
          altitude: 3000 + i * 100,
          speed: 250 + i * 5,
          heading: (i * 12) % 360,
          position: `距机场${10 + i}公里`
        }
      })
    }
    
    return rounds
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
        this.finishTraining()
      }
    }, 1000)
  },

  // 开始回合
  startRound() {
    const round = this.data.rounds[this.data.currentRoundIndex]
    
    if (!round) return
    
    // 更新雷达数据
    this.updateRadarData(round)
    
    this.setData({
      roundState: 'listening',
      remainingTime: this.data.answerTime
    })
    
    // 播放飞行员发言
    this.playPilotAudio(round)
  },

  // 播放飞行员发言
  playPilotAudio(round) {
    console.log('播放飞行员发言:', round.callSign)
    
    this.data.audioManager.src = round.pilotAudioUrl
    this.data.audioManager.play()
    
    // 模拟播放（5秒后自动结束）
    setTimeout(() => {
      this.data.audioManager.stop()
      this.handleAudioEnded()
    }, 5000)
  },

  // 处理音频播放结束
  handleAudioEnded() {
    if (this.data.roundState === 'listening') {
      // 飞行员发言结束，播放提示语
      this.playPromptAudio()
    } else if (this.data.roundState === 'prompting') {
      // 提示语结束，开始作答
      this.startAnswering()
    }
  },

  // 播放提示语
  playPromptAudio() {
    const round = this.data.rounds[this.data.currentRoundIndex]
    
    this.setData({
      roundState: 'prompting'
    })
    
    console.log('播放提示语')
    
    this.data.audioManager.src = round.promptAudioUrl
    this.data.audioManager.play()
    
    // 模拟播放（3秒后自动结束）
    setTimeout(() => {
      this.data.audioManager.stop()
      this.handleAudioEnded()
    }, 3000)
  },

  // 开始作答
  startAnswering() {
    this.setData({
      roundState: 'answering',
      remainingTime: this.data.answerTime
    })
    
    // 自动开始录音
    this.data.recorderManager.start({
      duration: 17000, // 最长17秒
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
        // 时间到，自动进入下一回合
        clearInterval(this.data.timerInterval)
        this.nextRound()
        return
      }
      
      this.setData({
        remainingTime: remaining
      })
    }, 1000)
  },

  // 下一回合
  nextRound() {
    // 停止录音
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
    }
    
    // 清除计时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    
    const nextRoundIndex = this.data.currentRoundIndex + 1
    
    if (nextRoundIndex < this.data.rounds.length) {
      // 继续下一回合
      this.setData({
        currentRoundIndex: nextRoundIndex,
        completedRounds: nextRoundIndex
      })
      this.startRound()
    } else {
      // 所有回合完成
      this.finishTraining()
    }
  },

  // 完成训练
  finishTraining() {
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
      completedRounds: completedCount
    })
  },

  // 更新雷达数据
  updateRadarData(round) {
    // 模拟雷达上的飞机
    const aircrafts = [
      {
        callSign: round.callSign,
        altitude: round.radarInfo.altitude,
        speed: round.radarInfo.speed,
        heading: round.radarInfo.heading,
        position: round.radarInfo.position,
        isActive: true
      }
    ]
    
    this.setData({
      radarData: {
        aircrafts: aircrafts
      }
    })
  },

  // 播放录音
  playAnswer(e) {
    const roundId = e.currentTarget.dataset.roundId
    const filePath = this.data.userAnswers[roundId]
    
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

