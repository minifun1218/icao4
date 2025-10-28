// pages/retelling/retelling.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前状态：list-材料列表，practicing-练习中，result-结果展示
    currentState: 'list',
    
    // 材料列表（包含统计信息）
    materialsList: [],
    
    // 训练模式：random-随机，sequential-顺序
    selectedMode: '',
    
    // 当前模块ID
    currentModuleId: null,
    
    // 题目列表
    questions: [],
    
    // 当前题目索引
    currentQuestionIndex: 0,
    
    // 统计信息
    totalMaterials: 0,  // 材料总数
    totalQuestions: 0,  // 题目总数
    completedMaterials: 0,  // 已完成材料数
    
    // 音频管理器
    audioManager: null,
    
    // 音频播放状态：waiting-等待，playing-播放中，interval-间隔中，finished-完成
    audioStatus: 'waiting',
    
    // 当前播放次数（1或2）
    playCount: 0,
    
    // 音频播放倒计时
    audioPlayingTime: 0,  // 音频播放总时长
    currentAudioPlayingTime: 0,  // 当前音频播放剩余时间
    audioPlayingTimerInterval: null,  // 音频播放计时器
    showAudioPlayingTimer: false,  // 是否显示音频播放倒计时
    
    // 间隔倒计时
    intervalTime: 1,  // 间隔时间（5秒）
    currentIntervalTime: 5,  // 当前间隔剩余时间
    intervalTimerInterval: null,  // 间隔计时器
    showIntervalTimer: false,  // 是否显示间隔倒计时
    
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
    
    // 超时记录 {questionId: true/false}
    userTimeouts: {},
    
    // 已完成题目数
    completedCount: 0,
    
    // 是否已清理
    isCleanedUp: false
  },

  onLoad(options) {
    // 初始化音频和录音管理器
    this.initManagers()
    
    // 加载材料列表
    this.loadMaterialsList()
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
    this.clearAllTimers()
  },

  onUnload() {
    wx.disableAlertBeforeUnload()
    this.cleanup()
  },

  // 初始化管理器
  initManagers() {
    // 音频管理器
    const audioManager = wx.createInnerAudioContext()
    
    audioManager.onCanplay(() => {
      console.log('音频可以播放，时长:', audioManager.duration)
      const duration = Math.ceil(audioManager.duration)
      
      // 保存音频时长
      this.setData({
        audioPlayingTime: duration
      })
    })
    
    audioManager.onPlay(() => {
      console.log('音频开始播放，时长:', this.data.audioManager.duration)
      
      this.setData({
        audioStatus: 'playing'
      })
      
      // 每次播放时启动倒计时
      const duration = this.data.audioPlayingTime || Math.ceil(this.data.audioManager.duration)
      this.setData({
        currentAudioPlayingTime: duration,
        showAudioPlayingTimer: true
      })
      
      this.startAudioPlayingTimer()
    })
    
    audioManager.onEnded(() => {
      console.log('音频播放结束，当前播放次数:', this.data.playCount)
      
      // 清除音频播放倒计时
      this.clearAudioPlayingTimer()
      
      if (this.data.playCount === 1) {
        // 第一遍播放完成，等待5秒后播放第二遍
        this.setData({
          audioStatus: 'interval'
        })
        
        // 启动间隔倒计时
        this.startIntervalTimer()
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
      this.clearAudioPlayingTimer()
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

  // 加载材料列表（包含统计信息）
  loadMaterialsList() {
    wx.showLoading({ title: '加载中...' })
    
    // 请求材料列表（包含每个材料的完成度和分数）
    api.getAllStoryQuestions()
      .then((res) => {
        console.log('故事复述题目列表数据:', res)
        
        if (res.data && res.data.modules && Array.isArray(res.data.modules)) {
          const modules = res.data.modules
          
          // 转换数据格式以适配前端
          const materialsList = modules.map(module => ({
            id: module.id,
            title: module.title,
            question_count: module.question_count,
            answered_count: module.answered_count,
            correct_count: module.correct_count,
            // progress 是小数形式（0.0-1.0），转换为百分比
            completion_rate: Math.round(module.progress * 100),
            // accuracy 已经是百分比
            accuracy: module.accuracy,
            // score 可能为 null
            score: module.score !== null ? module.score : 0,
            // 根据 progress 判断是否完成
            is_completed: module.progress >= 100,
            display_order: module.display_order
          }))
          
          // 计算已完成材料数
          let completedMaterials = 0
          materialsList.forEach(material => {
            if (material.is_completed) {
              completedMaterials++
            }
          })
          
          this.setData({
            materialsList: materialsList,
            totalQuestions: res.data.modules.length || 0,
            completedMaterials: completedMaterials
          })
        }
        
        wx.hideLoading()
      })
      .catch((err) => {
        console.error('加载故事复述材料列表失败:', err)
        wx.hideLoading()
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
  },
  
  // 根据ID获取题目并开始训练
  getQuestionsById(e) {
    const materialId = e.currentTarget.dataset.materialId
    
    // 从列表中找到对应材料
    const material = this.data.materialsList.find(m => m.id === materialId)
    
    if (!material) {
      wx.showToast({
        title: '材料不存在',
        icon: 'none'
      })
      return
    }
    
    wx.showLoading({ title: '加载题目...' })
    
    api.getStoryQuestionsById(materialId)
      .then((res) => {
        console.log('故事复述材料题目数据:', res)
        
        if (res.code === 200 && res.data && res.data.items && res.data.items.length > 0) {
          const items = res.data.items.sort((a, b) => a.id - b.id)
          const moduleId = res.data.module?.id || materialId
          
          // 转换数据格式
          const questions = items.map((item, index) => ({
            id: item.id,
            topic: item.topic || '故事复述',
            title: item.title || `Story ${item.id}`,
            titleCn: item.title_cn || item.title || `故事 ${index + 1}`,
            audioUrl: item.audio_info?.uri || item.audio_url || '',
            content: item.content || '',
            contentCn: item.content_cn || '',
            keyPoints: item.key_points || [],
            keyPointsCn: item.key_points_cn || []
          }))
          
          this.setData({
            questions: questions,
            currentModuleId: moduleId,
            currentState: 'practicing',
            currentQuestionIndex: 0,
            selectedMode: 'sequential',
            userRecordings: {},
            userTimeouts: {},
            isCleanedUp: false
          })
          
          wx.hideLoading()
          
          // 启用返回确认
          wx.enableAlertBeforeUnload({
            message: '当前训练未完成，确定要退出吗？'
          })
          
          // 开始播放第一题音频
          this.startQuestion()
        } else {
          throw new Error('数据格式错误')
        }
      })
      .catch((err) => {
        console.error('加载故事复述题目失败:', err)
        wx.hideLoading()
        wx.showToast({
          title: '加载失败，请重试',
          icon: 'none'
        })
      })
  },
  
  // 随机训练
  getQuestionsByRandom() {
    wx.showLoading({ title: '加载题目...' })
    
    api.getStoryQuestionsByRandom()
      .then((res) => {
        console.log('随机故事复述题目数据:', res)
        
        if (res.code === 200 && res.data && res.data.items && res.data.items.length > 0) {
          const items = res.data.items.sort((a, b) => a.id - b.id)
          const moduleId = res.data.module?.id || null
          
          // 转换数据格式
          const questions = items.map((item, index) => ({
            id: item.id,
            topic: item.topic || '故事复述',
            title: item.title || `Story ${item.id}`,
            titleCn: item.title_cn || item.title || `故事 ${index + 1}`,
            audioUrl: item.audio_info?.uri || item.audio_url || '',
            content: item.content || '',
            contentCn: item.content_cn || '',
            keyPoints: item.key_points || [],
            keyPointsCn: item.key_points_cn || []
          }))
          
          this.setData({
            questions: questions,
            currentModuleId: moduleId,
            currentState: 'practicing',
            currentQuestionIndex: 0,
            selectedMode: 'random',
            userRecordings: {},
            userTimeouts: {},
            isCleanedUp: false
          })
          
          wx.hideLoading()
          
          // 启用返回确认
          wx.enableAlertBeforeUnload({
            message: '当前训练未完成，确定要退出吗？'
          })
          
          // 开始播放第一题音频
          this.startQuestion()
        } else {
          throw new Error('数据格式错误')
        }
      })
      .catch((err) => {
        console.error('加载随机故事复述题目失败:', err)
        wx.hideLoading()
        wx.showToast({
          title: '加载失败，请重试',
          icon: 'none'
        })
      })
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

  // 音频播放倒计时
  startAudioPlayingTimer() {
    // 清除之前的计时器
    if (this.data.audioPlayingTimerInterval) {
      clearInterval(this.data.audioPlayingTimerInterval)
    }
    
    const interval = setInterval(() => {
      const currentTime = this.data.currentAudioPlayingTime - 1
      
      if (currentTime <= 0) {
        this.clearAudioPlayingTimer()
        return
      }
      
      this.setData({
        currentAudioPlayingTime: currentTime
      })
    }, 1000)
    
    this.setData({
      audioPlayingTimerInterval: interval
    })
  },
  
  // 清除音频播放倒计时
  clearAudioPlayingTimer() {
    if (this.data && this.data.audioPlayingTimerInterval) {
      clearInterval(this.data.audioPlayingTimerInterval)
      this.setData({
        audioPlayingTimerInterval: null,
        showAudioPlayingTimer: false
      })
    }
  },
  
  // 间隔倒计时
  startIntervalTimer() {
    // 重置间隔时间
    this.setData({
      currentIntervalTime: this.data.intervalTime,
      showIntervalTimer: true
    })
    
    const interval = setInterval(() => {
      const currentTime = this.data.currentIntervalTime - 1
      
      if (currentTime <= 0) {
        this.clearIntervalTimer()
        // 播放第二遍
        this.playAudio()
        return
      }
      
      this.setData({
        currentIntervalTime: currentTime
      })
    }, 1000)
    
    this.setData({
      intervalTimerInterval: interval
    })
  },
  
  // 清除间隔倒计时
  clearIntervalTimer() {
    if (this.data && this.data.intervalTimerInterval) {
      clearInterval(this.data.intervalTimerInterval)
      this.setData({
        intervalTimerInterval: null,
        showIntervalTimer: false
      })
    }
  },
  
  // 清除所有计时器
  clearAllTimers() {
    // 安全调用清除方法
    if (typeof this.clearAudioPlayingTimer === 'function') {
      this.clearAudioPlayingTimer()
    }
    if (typeof this.clearIntervalTimer === 'function') {
      this.clearIntervalTimer()
    }
    
    if (this.data && this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
      this.setData({
        timerInterval: null
      })
    }
  },

  // 处理音频URL（统一处理相对路径）
  processAudioUrl(audioUrl) {
    if (!audioUrl) return ''
    
    if (!audioUrl.startsWith('http://') && !audioUrl.startsWith('https://')) {
      const config = require('../../utils/config.js')
      if (audioUrl.startsWith('/')) {
        audioUrl = config.baseUrl + audioUrl
      } else {
        audioUrl = config.baseUrl + '/' + audioUrl
      }
    }
    return audioUrl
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
    
    // 处理音频URL
    const audioUrl = this.processAudioUrl(question.audioUrl)
    console.log('播放音频URL:', audioUrl)
    
    this.data.audioManager.src = audioUrl
    this.data.audioManager.play()
  },

  // 开始准备和复述计时
  startPreparationTimer() {
    this.data.timerInterval = setInterval(() => {
      const remaining = this.data.remainingTime - 1
      
      if (remaining <= 0) {
        // 时间到，检查是否有录音
        const currentQuestionId = this.data.questions[this.data.currentQuestionIndex].id
        const hasRecording = !!this.data.userRecordings[currentQuestionId]
        
        // 如果没有录音，标记为超时
        if (!hasRecording) {
          const userTimeouts = this.data.userTimeouts
          userTimeouts[currentQuestionId] = true
          this.setData({
            userTimeouts: userTimeouts
          })
          console.log(`题目 ${currentQuestionId} 超时，未录音`)
        }
        
        // 自动进入下一题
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
    if (!this.data.recorderManager) {
      wx.showToast({
        title: '录音功能未初始化',
        icon: 'none'
      })
      return
    }
    
    if (this.data.isRecording) {
      // 停止录音
      try {
        this.data.recorderManager.stop()
      } catch (e) {
        console.error('停止录音失败:', e)
      }
    } else {
      // 开始录音
      try {
        this.data.recorderManager.start({
          duration: 300000, // 最长5分钟
          sampleRate: 44100,
          numberOfChannels: 1,
          encodeBitRate: 192000,
          format: 'mp3'
        })
      } catch (e) {
        console.error('开始录音失败:', e)
        wx.showToast({
          title: '录音失败',
          icon: 'none'
        })
      }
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
    if (this.data.isRecording && this.data.recorderManager) {
      try {
        this.data.recorderManager.stop()
      } catch (e) {
        console.error('停止录音失败:', e)
      }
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
      if (this.data.isRecording && this.data.recorderManager) {
        try {
          this.data.recorderManager.stop()
        } catch (e) {
          console.error('停止录音失败:', e)
        }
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
    // 清除所有计时器
    this.clearAllTimers()
    
    // 停止音频和录音
    try {
      if (this.data && this.data.audioManager && typeof this.data.audioManager.stop === 'function') {
        this.data.audioManager.stop()
      }
    } catch (e) {
      console.error('停止音频失败:', e)
    }
    
    try {
      if (this.data && this.data.isRecording && this.data.recorderManager && typeof this.data.recorderManager.stop === 'function') {
        this.data.recorderManager.stop()
      }
    } catch (e) {
      console.error('停止录音失败:', e)
    }
    
    // 禁用返回确认
    wx.disableAlertBeforeUnload()
    
    // 统计完成数量
    const completedCount = Object.keys(this.data.userRecordings).length
    
    // 提交录音数据到后端
    this.submitRecordings()
    
    this.setData({
      currentState: 'result',
      completedCount: completedCount
    })
  },
  
  // 提交录音到后端
  submitRecordings() {
    const recordings = this.data.userRecordings
    const timeouts = this.data.userTimeouts
    const questions = this.data.questions
    
    if (!questions || questions.length === 0) {
      console.error('没有题目数据，无法提交')
      return
    }
    
    // 收集需要提交的录音
    const recordingsToSubmit = []
    questions.forEach(question => {
      if (!question || !question.id) {
        console.error('题目数据不完整:', question)
        return
      }
      
      const recordingPath = recordings[question.id]
      if (recordingPath) {
        // 检查是否超时
        const isTimeout = timeouts[question.id] || false
        
        recordingsToSubmit.push({
          item_id: question.id,
          recording_path: recordingPath,
          is_timeout: isTimeout
        })
      }
    })
    
    console.log('准备提交故事复述录音数据:')
    console.log('题目列表:', questions.map(q => ({ id: q.id, title: q.title })))
    console.log('录音记录:', recordings)
    console.log('超时记录:', timeouts)
    console.log('待提交录音:', recordingsToSubmit)
    
    if (recordingsToSubmit.length === 0) {
      console.log('没有录音数据，跳过提交')
      wx.showToast({
        title: '未检测到录音',
        icon: 'none'
      })
      return
    }
    
    // 显示提交进度
    wx.showLoading({
      title: `提交中 0/${recordingsToSubmit.length}`,
      mask: true
    })
    
    // 顺序提交录音（避免并发导致后端 ID 冲突）
    this.submitRecordingsSequentially(recordingsToSubmit, 0, [], 0, 0)
  },
  
  // 顺序提交录音（递归）
  submitRecordingsSequentially(recordingsToSubmit, currentIndex, results, successCount, failCount) {
    const totalCount = recordingsToSubmit.length
    
    // 所有录音提交完成
    if (currentIndex >= totalCount) {
      wx.hideLoading()
      
      console.log('所有录音提交完成:', results)
      console.log(`成功: ${successCount}, 失败: ${failCount}`)
      
      if (failCount === 0) {
        wx.showToast({
          title: '全部提交成功',
          icon: 'success'
        })
      } else if (successCount === 0) {
        wx.showToast({
          title: '提交失败',
          icon: 'none'
        })
      } else {
        wx.showToast({
          title: `成功${successCount}个，失败${failCount}个`,
          icon: 'none',
          duration: 2500
        })
      }
      return
    }
    
    const recording = recordingsToSubmit[currentIndex]
    
    // 更新进度
    wx.showLoading({
      title: `提交中 ${currentIndex + 1}/${totalCount}`,
      mask: true
    })
    
    // 提交当前录音
    this.submitSingleRecording(recording.item_id, recording.recording_path, recording.is_timeout)
      .then((res) => {
        console.log(`录音 ${recording.item_id} 提交成功:`, res)
        results.push({ success: true, item_id: recording.item_id, result: res })
        
        // 延迟 300ms 后提交下一个，避免后端处理冲突
        setTimeout(() => {
          this.submitRecordingsSequentially(recordingsToSubmit, currentIndex + 1, results, successCount + 1, failCount)
        }, 300)
      })
      .catch((err) => {
        console.error(`录音 ${recording.item_id} 提交失败:`, err)
        results.push({ success: false, item_id: recording.item_id, error: err })
        
        // 延迟 300ms 后提交下一个
        setTimeout(() => {
          this.submitRecordingsSequentially(recordingsToSubmit, currentIndex + 1, results, successCount, failCount + 1)
        }, 300)
      })
  },
  
  // 提交单个录音
  submitSingleRecording(itemId, filePath, isTimeout = false) {
    return new Promise((resolve, reject) => {
      const config = require('../../utils/config.js')
      const request = require('../../utils/request.js')
      const token = request.getToken()
      
      // 准备提交数据
      const formData = {
        item_id: String(itemId),
        mode_type: 'practice',
        is_timeout: String(isTimeout)
      }
      
      // 添加 module_id（如果存在）
      if (this.data.currentModuleId) {
        formData.module_id = String(this.data.currentModuleId)
      }
      
      console.log(`开始上传录音 - item_id: ${itemId}, module_id: ${this.data.currentModuleId}, is_timeout: ${isTimeout}, filePath: ${filePath}`)
      console.log('formData:', formData)
      
      wx.uploadFile({
        url: `${config.apiBaseUrl}/story/submit/`,
        filePath: filePath,
        name: 'answer_audio_file',
        formData: formData,
        header: {
          'Authorization': token ? `Bearer ${token}` : ''
        },
        success: (res) => {
          console.log(`录音 ${itemId} 上传响应:`, res)
          
          try {
            const data = JSON.parse(res.data)
            
            if (res.statusCode === 200 && (data.code === 200 || data.response_id)) {
              resolve(data)
            } else {
              const errorMsg = data.message || data.msg || `上传失败 (${res.statusCode})`
              reject(new Error(errorMsg))
            }
          } catch (e) {
            console.error('解析响应失败:', e, res.data)
            reject(new Error('解析响应失败'))
          }
        },
        fail: (err) => {
          console.error(`录音 ${itemId} 上传失败:`, err)
          reject(err)
        }
      })
    })
  },

  // 重新训练
  restartTraining() {
    this.setData({
      currentState: 'list',
      selectedMode: '',
      currentModuleId: null,
      questions: [],
      currentQuestionIndex: 0,
      userRecordings: {},
      userTimeouts: {},
      isCleanedUp: false  // 重置清理标志
    })
    
    // 重新加载材料列表
    this.loadMaterialsList()
  },

  // 返回训练中心
  goBackToTrain() {
    wx.navigateBack()
  },

  // 清理资源
  cleanup() {
    // 防止重复清理
    if (this.data && this.data.isCleanedUp) {
      console.log('资源已清理，跳过重复清理')
      return
    }
    
    console.log('开始清理资源...')
    
    // 标记为已清理
    try {
      this.setData({
        isCleanedUp: true
      })
    } catch (e) {
      console.error('设置清理标志失败:', e)
    }
    
    // 清除所有计时器
    try {
      if (typeof this.clearAllTimers === 'function') {
        this.clearAllTimers()
      }
    } catch (e) {
      console.error('清除计时器失败:', e)
    }
    
    // 销毁音频管理器
    try {
      const audioManager = this.data?.audioManager
      if (audioManager) {
        console.log('准备销毁音频管理器, type:', typeof audioManager, 'destroy:', typeof audioManager.destroy)
        if (typeof audioManager.destroy === 'function') {
          audioManager.destroy()
          console.log('音频管理器已销毁')
        }
        // 清空引用
        this.setData({
          audioManager: null
        })
      }
    } catch (e) {
      console.error('销毁音频管理器失败:', e)
      // 即使失败也清空引用
      try {
        this.setData({
          audioManager: null
        })
      } catch (err) {
        console.error('清空音频管理器引用失败:', err)
      }
    }
    
    // 停止录音
    try {
      const recorderManager = this.data?.recorderManager
      const isRecording = this.data?.isRecording
      if (recorderManager && isRecording) {
        console.log('准备停止录音, type:', typeof recorderManager, 'stop:', typeof recorderManager.stop)
        if (typeof recorderManager.stop === 'function') {
          recorderManager.stop()
          console.log('录音已停止')
        }
      }
    } catch (e) {
      console.error('停止录音失败:', e)
    }
    
    console.log('资源清理完成')
  }
})

