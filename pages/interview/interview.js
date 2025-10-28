// pages/interview/interview.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前状态：list-材料列表，practicing-练习中，result-结果展示
    currentState: 'list',
    
    // 材料列表
    materialsList: [],
    
    // 统计数据
    completedMaterials: 0,
    totalTopics: 0,
    
    // 当前材料
    currentMaterial: null,
    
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
    
    // 音频播放倒计时
    audioRemainingTime: 0,
    
    // 音频计时器ID
    audioTimerInterval: null,
    
    // 是否正在等待（倒计时）
    isWaiting: false,
    
    // 等待倒计时
    waitingTime: 0,
    
    // 等待计时器ID
    waitingTimerInterval: null,
    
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
    totalQuestions: 0,
    
    // 播放音频管理器（用于结果页面）
    playbackAudioManager: null,
    
    // 当前播放的音频key
    currentPlayingKey: '',
    
    // 音频播放进度（秒）
    playbackProgress: 0,
    
    // 音频总时长（秒）
    playbackDuration: 0,
    
    // 播放进度计时器
    playbackTimerInterval: null,
    
    // 是否正在播放
    isPlaying: false
  },

  onLoad(options) {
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
      console.log('问题音频播放结束，等待3秒')
      // 清除音频计时器
      if (this.data.audioTimerInterval) {
        clearInterval(this.data.audioTimerInterval)
        this.setData({
          audioTimerInterval: null,
          audioRemainingTime: 0
        })
      }
      // 播放结束，等待3秒后开始作答
      this.startWaiting(3, () => {
        this.startAnswering()
      })
    })
    
    audioManager.onError((res) => {
      console.error('音频播放错误:', res)
      // 清除音频计时器
      if (this.data.audioTimerInterval) {
        clearInterval(this.data.audioTimerInterval)
        this.setData({
          audioTimerInterval: null,
          audioRemainingTime: 0
        })
      }
      // 错误时等待3秒后也进入作答环节
      this.startWaiting(3, () => {
        this.startAnswering()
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

  // 加载材料列表
  loadMaterialsList() {
    wx.showLoading({ 
      title: '加载中...',
      mask: true 
    })
    
    // 从后端加载数据
    api.getAllOpiQuestions()
      .then((res) => {
        console.log('=== OPI 题目列表数据 ===')
        console.log('res:', JSON.stringify(res))
        
        if (!res || !res.data) {
          throw new Error('响应数据为空')
        }
        
        if (res.data && res.data.modules && Array.isArray(res.data.modules)) {
          const modules = res.data.modules
          console.log('找到 modules，数量:', modules.length)
          
          // 转换数据格式以适配前端
          const materialsList = modules.map(module => {
            console.log('处理 module:', module.id, module.title)
            
            return {
              id: module.id,
              title: module.title,
              topic_count: module.topic_count || 0,
              question_count: module.question_count || 0,
              completed_count: module.answered_count || 0,
              completion_rate: Math.round((module.progress || 0) * 100),
              is_completed: (module.progress || 0) >= 1.0,
              duration: Math.ceil((module.question_count || 10) * 1.5), // 每个问题约1.5分钟
              display_order: module.display_order,
              topics: module.topics || [] // 保存 topics 数据
            }
          })
          
          console.log('转换后的材料列表:', materialsList.length)
          
          // 计算统计数据
          const completedMaterials = materialsList.filter(m => m.is_completed).length
          const totalTopics = materialsList.reduce((sum, m) => sum + m.topic_count, 0)
          
          this.setData({
            materialsList: materialsList,
            completedMaterials: completedMaterials,
            totalTopics: totalTopics
          })
          
          console.log('=== 材料列表加载完成 ===')
        } else {
          console.warn('未找到 modules 数据')
        }
        
        // 确保关闭 loading
        wx.hideLoading()
      })
      .catch((err) => {
        console.error('加载 OPI 材料列表失败:', err)
        // 确保关闭 loading
        wx.hideLoading()
        
        const errorMsg = err?.message || err?.msg || '加载失败'
        wx.showToast({
          title: errorMsg,
          icon: 'none',
          duration: 2000
        })
      })
  },

  // 开始训练
  startTraining(e) {
    const materialId = e.currentTarget.dataset.materialId
    const material = this.data.materialsList.find(m => m.id === materialId)
    
    if (!material) return
    
    // 切换到练习状态
    this.setData({
      currentState: 'practicing',
      currentMaterial: material
    })
    
    // 初始化管理器
    this.initManagers()
    // 加载话题和问题
    this.loadQuestions(materialId)
  },

  // 加载话题和问题
  loadQuestions(materialId = null, isRandom = false) {
    wx.showLoading({ 
      title: '加载中...',
      mask: true 
    })
    
    console.log('=== 开始加载话题和问题 ===')
    console.log('materialId:', materialId, 'isRandom:', isRandom)
    
    if (isRandom) {
      // 随机训练：调用随机API
      console.log('调用随机API...')
      api.getOpiQuestionsByRandom()
        .then((res) => {
          console.log('随机 OPI 数据:', res)
          this.processQuestionsData(res, true)
        })
        .catch((err) => {
          console.error('加载随机 OPI 数据失败:', err)
          this.handleLoadQuestionsError(err)
        })
    } else {
      // 指定材料训练：调用API获取最新的完整数据
      console.log('调用 api.getOpiQuestionsById, materialId:', materialId)
      
      api.getOpiQuestionsById(materialId)
        .then((res) => {
          console.log('指定材料 OPI 数据 - 完整响应:', JSON.stringify(res))
          console.log('指定材料 OPI 数据 - code:', res?.code)
          console.log('指定材料 OPI 数据 - message:', res?.message)
          console.log('指定材料 OPI 数据 - data keys:', res?.data ? Object.keys(res.data) : 'no data')
          this.processQuestionsData(res, false)
        })
        .catch((err) => {
          console.error('加载指定材料 OPI 数据失败:', err)
          console.error('错误详情 - message:', err?.message)
          console.error('错误详情 - stack:', err?.stack)
          this.handleLoadQuestionsError(err)
        })
    }
  },
  
  // 处理问题数据
  processQuestionsData(res, isRandom) {
    try {
      console.log('=== 开始处理问题数据 ===')
      console.log('res:', JSON.stringify(res))
      
      if (!res || !res.data) {
        throw new Error('响应数据为空')
      }
      
      if (res.code !== 200) {
        throw new Error(`响应错误: code=${res.code}`)
      }
      
      const data = res.data
      console.log('data keys:', Object.keys(data))
      
      // 获取 topics 数据
      // 可能的数据结构：
      // 1. data.topics - 直接在 data 下
      // 2. data.module.topics - 在 module 对象下
      // 3. data.modules[0].topics - 在 modules 数组下
      let topicsData = data.topics || data.module?.topics || []
      
      // 如果还是空的，尝试从 modules 数组中获取
      if ((!topicsData || topicsData.length === 0) && data.modules && Array.isArray(data.modules) && data.modules.length > 0) {
        console.log('从 modules 数组中获取 topics')
        topicsData = data.modules[0].topics || []
      }
      
      console.log('topicsData type:', typeof topicsData, 'isArray:', Array.isArray(topicsData))
      console.log('topicsData length:', topicsData?.length)
      
      if (!Array.isArray(topicsData)) {
        console.error('topicsData 不是数组:', topicsData)
        throw new Error('话题数据格式错误：不是数组')
      }
      
      if (topicsData.length === 0) {
        console.error('topicsData 是空数组')
        throw new Error('没有话题数据：数组为空')
      }
      
      console.log('成功获取到话题数据，数量:', topicsData.length)
      
      // 排序 - 按 display_order 或 id 排序
      topicsData = topicsData.sort((a, b) => (a.display_order ?? a.id) - (b.display_order ?? b.id))
      
      console.log('第一个话题数据示例:', JSON.stringify(topicsData[0]))
      
      // 转换数据格式
      const topics = topicsData.map((topic, index) => {
        console.log(`处理话题 ${index + 1}:`, topic)
        
        // 获取问题列表
        const questions = (topic.questions || []).map(q => {
          // 获取音频 URL - 使用 prompt_audio_info
          const audioUrl = q.prompt_audio_info?.uri || ''
          
          return {
            id: q.id,
            audioUrl: this.processAudioUrl(audioUrl),
            audioDuration: q.prompt_audio_info?.duration_ms ? Math.ceil(q.prompt_audio_info.duration_ms / 1000) : 0,
            question: `Question ${q.QOrder || q.id}`, // 由于没有问题文本，显示问题编号
            questionCn: '请仔细听问题并作答', // 默认提示
            QOrder: q.QOrder,
            is_answered: q.is_answered || false
          }
        })
        
        return {
          id: topic.id,
          title: topic.title || `Topic ${index + 1}`,
          titleCn: topic.description || '', // 使用 description 作为中文说明
          description: topic.description || '',
          questions: questions,
          question_count: topic.question_count || questions.length
        }
      })
      
      console.log('转换后的话题数据数量:', topics.length)
      
      // 计算总问题数
      let totalQuestions = 0
      topics.forEach(topic => {
        totalQuestions += topic.questions.length
      })
      
      // 如果是随机训练，更新 currentMaterial
      if (isRandom && data.module) {
        this.setData({
          currentMaterial: {
            id: data.module.id,
            title: data.module.title
          }
        })
      }
      
      this.setData({
        topics: topics,
        totalQuestions: totalQuestions
      })
      
      console.log('=== 问题数据处理完成 ===')
      
      wx.hideLoading()
      
      // 启用返回确认
      wx.enableAlertBeforeUnload({
        message: '当前训练未完成，确定要退出吗？'
      })
      
      // 开始总计时
      this.startTotalTimer()
      
      // 开始第一个问题
      this.startQuestion()
    } catch (error) {
      console.error('处理问题数据失败:', error)
      this.handleLoadQuestionsError(error)
    }
  },
  
  // 处理加载问题失败
  handleLoadQuestionsError(error) {
    // 获取错误信息
    const errorMsg = error?.message || error?.msg || '加载失败'
    
    console.error('handleLoadQuestionsError:', errorMsg)
    
    // 确保关闭 loading（使用 setTimeout 避免时序问题）
    setTimeout(() => {
      wx.hideLoading()
      
      wx.showModal({
        title: '加载失败',
        content: `无法加载训练数据：${errorMsg}\n\n请选择其他材料或稍后重试`,
        showCancel: false,
        confirmText: '返回',
        success: (res) => {
          // 返回列表
          this.setData({
            currentState: 'list'
          })
        }
      })
    }, 100)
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
    console.log('播放问题:', question.question, '音频URL:', question.audioUrl, '时长:', question.audioDuration)
    
    if (!question.audioUrl) {
      console.warn('问题没有音频，等待3秒后进入作答阶段')
      this.startWaiting(3, () => {
        this.startAnswering()
      })
      return
    }
    
    // 清除之前的音频计时器
    if (this.data.audioTimerInterval) {
      clearInterval(this.data.audioTimerInterval)
    }
    
    // 设置音频倒计时
    const duration = question.audioDuration || 0
    this.setData({
      audioRemainingTime: duration
    })
    
    // 如果有时长，启动倒计时
    if (duration > 0) {
      const interval = setInterval(() => {
        const time = this.data.audioRemainingTime - 1
        
        if (time <= 0) {
          clearInterval(interval)
          this.setData({
            audioTimerInterval: null,
            audioRemainingTime: 0
          })
          return
        }
        
        this.setData({
          audioRemainingTime: time
        })
      }, 1000)
      
      this.setData({
        audioTimerInterval: interval
      })
    }
    
    this.data.audioManager.src = question.audioUrl
    this.data.audioManager.play()
  },
  
  // 开始等待倒计时
  startWaiting(seconds, callback) {
    // 清除之前的等待计时器
    if (this.data.waitingTimerInterval) {
      clearInterval(this.data.waitingTimerInterval)
    }
    
    this.setData({
      isWaiting: true,
      waitingTime: seconds,
      questionState: 'waiting'
    })
    
    const interval = setInterval(() => {
      const time = this.data.waitingTime - 1
      
      if (time <= 0) {
        // 倒计时结束
        clearInterval(interval)
        this.setData({
          waitingTimerInterval: null,
          isWaiting: false,
          waitingTime: 0
        })
        
        // 执行回调
        if (callback) {
          callback()
        }
        return
      }
      
      this.setData({
        waitingTime: time
      })
    }, 1000)
    
    this.setData({
      waitingTimerInterval: interval
    })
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
    // 清除计时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    
    // 停止录音
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
      
      // 等待录音停止后再提交（等待 onStop 事件触发）
      setTimeout(() => {
        this.submitCurrentQuestion()
      }, 300)
    } else {
      // 没有正在录音，直接进入下一题
      this.proceedToNextQuestion()
    }
  },
  
  // 提交当前问题录音
  submitCurrentQuestion() {
    const topic = this.data.topics[this.data.currentTopicIndex]
    const question = topic.questions[this.data.currentQuestionIndex]
    const key = `${topic.id}_${question.id}`
    const recordingPath = this.data.userAnswers[key]
    
    if (recordingPath) {
      console.log(`提交当前问题录音: question ${question.id}`)
      wx.showLoading({
        title: '提交中...',
        mask: true
      })
      
      // 提交录音
      this.submitSingleRecording(question.id, recordingPath)
        .then((res) => {
          console.log(`问题 ${question.id} 录音提交成功:`, res)
          wx.hideLoading()
          
          // 继续下一题
          this.proceedToNextQuestion()
        })
        .catch((err) => {
          console.error(`问题 ${question.id} 录音提交失败:`, err)
          wx.hideLoading()
          wx.showToast({
            title: '提交失败，继续下一题',
            icon: 'none',
            duration: 1500
          })
          
          // 即使提交失败也继续下一题
          setTimeout(() => {
            this.proceedToNextQuestion()
          }, 1500)
        })
    } else {
      // 没有录音，直接进入下一题
      console.log('当前问题没有录音，直接进入下一题')
      this.proceedToNextQuestion()
    }
  },
  
  // 进入下一题
  proceedToNextQuestion() {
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
  
  // 提交单个录音
  submitSingleRecording(questionId, filePath) {
    return new Promise((resolve, reject) => {
      const config = require('../../utils/config.js')
      const request = require('../../utils/request.js')
      const token = request.getToken()
      
      // 准备提交数据
      const formData = {
        question_id: String(questionId),
        mode_type: 'practice'
      }
      
      // 添加 module_id（如果存在）
      if (this.data.currentMaterial && this.data.currentMaterial.id) {
        formData.module_id = String(this.data.currentMaterial.id)
      }
      
      console.log(`开始上传录音 - question_id: ${questionId}, module_id: ${formData.module_id}, filePath: ${filePath}`)
      console.log('formData:', formData)
      
      wx.uploadFile({
        url: `${config.apiBaseUrl}/opi/submit/`,
        filePath: filePath,
        name: 'answer_audio_file',
        formData: formData,
        header: {
          'Authorization': token ? `Bearer ${token}` : ''
        },
        success: (res) => {
          console.log(`录音 ${questionId} 上传响应:`, res)
          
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
          console.error(`录音 ${questionId} 上传失败:`, err)
          reject(err)
        }
      })
    })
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
    
    // 如果点击的是当前正在播放的音频
    if (this.data.currentPlayingKey === key && this.data.isPlaying) {
      // 暂停播放
      this.pausePlayback()
      return
    }
    
    // 如果点击的是当前暂停的音频
    if (this.data.currentPlayingKey === key && !this.data.isPlaying) {
      // 继续播放
      this.resumePlayback()
      return
    }
    
    // 停止当前播放的音频（如果有）
    this.stopPlayback()
    
    // 初始化播放管理器（如果还没有）
    if (!this.data.playbackAudioManager) {
      const audioManager = wx.createInnerAudioContext()
      
      audioManager.onPlay(() => {
        console.log('音频开始播放')
        this.setData({
          isPlaying: true
        })
        this.startPlaybackTimer()
      })
      
      audioManager.onPause(() => {
        console.log('音频暂停')
        this.setData({
          isPlaying: false
        })
        this.stopPlaybackTimer()
      })
      
      audioManager.onEnded(() => {
        console.log('音频播放结束')
        this.setData({
          isPlaying: false,
          currentPlayingKey: '',
          playbackProgress: 0
        })
        this.stopPlaybackTimer()
      })
      
      audioManager.onError((res) => {
        console.error('音频播放错误:', res)
        wx.showToast({
          title: '播放失败',
          icon: 'none'
        })
        this.setData({
          isPlaying: false,
          currentPlayingKey: '',
          playbackProgress: 0
        })
        this.stopPlaybackTimer()
      })
      
      audioManager.onCanplay(() => {
        // 获取音频时长
        const duration = audioManager.duration || 60 // 默认60秒
        this.setData({
          playbackDuration: Math.ceil(duration)
        })
      })
      
      this.setData({
        playbackAudioManager: audioManager
      })
    }
    
    // 播放新音频
    this.data.playbackAudioManager.src = filePath
    this.data.playbackAudioManager.play()
    
    this.setData({
      currentPlayingKey: key,
      playbackProgress: 0,
      playbackDuration: 60 // 默认60秒，等待 onCanplay 更新
    })
  },
  
  // 暂停播放
  pausePlayback() {
    if (this.data.playbackAudioManager) {
      this.data.playbackAudioManager.pause()
    }
  },
  
  // 继续播放
  resumePlayback() {
    if (this.data.playbackAudioManager) {
      this.data.playbackAudioManager.play()
    }
  },
  
  // 停止播放
  stopPlayback() {
    if (this.data.playbackAudioManager) {
      this.data.playbackAudioManager.stop()
    }
    this.stopPlaybackTimer()
    this.setData({
      isPlaying: false,
      currentPlayingKey: '',
      playbackProgress: 0,
      playbackDuration: 0
    })
  },
  
  // 开始播放进度计时
  startPlaybackTimer() {
    this.stopPlaybackTimer()
    
    this.data.playbackTimerInterval = setInterval(() => {
      if (this.data.playbackAudioManager) {
        const currentTime = this.data.playbackAudioManager.currentTime || 0
        const duration = this.data.playbackAudioManager.duration || this.data.playbackDuration
        
        this.setData({
          playbackProgress: Math.floor(currentTime),
          playbackDuration: Math.ceil(duration)
        })
      }
    }, 100) // 每100ms更新一次
  },
  
  // 停止播放进度计时
  stopPlaybackTimer() {
    if (this.data.playbackTimerInterval) {
      clearInterval(this.data.playbackTimerInterval)
      this.setData({
        playbackTimerInterval: null
      })
    }
  },

  // 返回训练中心
  goBackToTrain() {
    // 返回到材料列表
    this.setData({
      currentState: 'list',
      topics: [],
      currentTopicIndex: 0,
      currentQuestionIndex: 0,
      userAnswers: {},
      completedQuestions: 0,
      elapsedTime: 0,
      currentMaterial: null
    })
    
    // 重新加载材料列表
    this.loadMaterialsList()
  },

  // 清理资源
  cleanup() {
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    if (this.data.totalTimerInterval) {
      clearInterval(this.data.totalTimerInterval)
    }
    if (this.data.waitingTimerInterval) {
      clearInterval(this.data.waitingTimerInterval)
    }
    if (this.data.audioTimerInterval) {
      clearInterval(this.data.audioTimerInterval)
    }
    if (this.data.playbackTimerInterval) {
      clearInterval(this.data.playbackTimerInterval)
    }
    if (this.data.audioManager) {
      this.data.audioManager.destroy()
    }
    if (this.data.playbackAudioManager) {
      this.data.playbackAudioManager.destroy()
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

