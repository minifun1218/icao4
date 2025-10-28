// pages/listening-qa/listening-qa.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前状态：list-材料列表，practicing-练习中，result-结果展示
    currentState: 'list',
    
    // 材料列表
    materialsList: [],
    
    // 统计数据
    completedMaterials: 0,
    totalDialogues: 0,
    
    // 对话列表
    dialogues: [],
    
    // 当前材料
    currentMaterial: null,
    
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
    
    // 录音是否已完成（停止录音后，等待下一步操作）
    recordingFinished: false,
    
    // 是否正在播放问题音频
    playingQuestionAudio: false,
    
    // 音频是否正在播放
    audioPlaying: false,
    
    // 对话音频倒计时
    dialogAudioTime: 0,
    dialogAudioTimerInterval: null,
    
    // 问题音频倒计时
    questionAudioTime: 0,
    questionAudioTimerInterval: null,
    
    // 问题音频是否已播放完成（用于显示录音按钮）
    questionAudioFinished: false,
    
    // 是否正在准备录音（3秒倒计时）
    preparingToRecord: false,
    
    // 准备录音倒计时
    prepareTime: 3,
    prepareTimerInterval: null,
    
    // 当前问题作答时间（秒）
    answerTime: 20,
    
    // 剩余作答时间
    remainingTime: 20,
    
    // 计时器ID
    timerInterval: null,
    
    // 用户录音记录 {dialogueId_questionIndex: filePath}
    userAnswers: {},
    
    // 总题数
    totalQuestions: 0,
    
    // 结果页面音频播放相关
    playingAudioKey: null, // 当前正在播放的音频 key
    resultAudioContext: null, // 结果页面的音频上下文
    audioProgress: {}, // 音频播放进度 {key: percentage}
    audioCurrentTime: {}, // 音频当前时间 {key: 'mm:ss'}
    audioDuration: {}, // 音频总时长 {key: 'mm:ss'}
    audioProgressTimer: null // 进度更新定时器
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
    // 确保页面数据存在后再清理
    if (this.data) {
      this.cleanup()
    }
  },

  // 加载材料列表
  loadMaterialsList() {
    wx.showLoading({ title: '加载中...' })
    
    // 从后端加载数据
    api.getAllLsaQuestions()
      .then((res) => {
        console.log('听力简答题目列表数据:', res)
        
        if (res.data && res.data.modules && Array.isArray(res.data.modules)) {
          const modules = res.data.modules
          
          // 转换数据格式以适配前端
          const materialsList = modules.map(module => ({
            id: module.id,
            title: module.title,
            dialogue_count: module.dialog_count || 0, // 对话数量（注意是 dialog_count）
            total_questions: module.question_count || 0, // 总问题数
            completed_count: module.answered_count || 0,
            completion_rate: Math.round(module.progress * 100),
            is_completed: module.progress >= 1.0,
            duration: 5, // 预估时长
            display_order: module.display_order,
            dialogs: module.dialogs || [] // 保存 dialogs 数据
          }))
          
          // 计算统计数据
          const completedMaterials = materialsList.filter(m => m.is_completed).length
          const totalDialogues = res.data.total_dialogs || materialsList.reduce((sum, m) => sum + m.dialogue_count, 0)
          
          this.setData({
            materialsList: materialsList,
            completedMaterials: completedMaterials,
            totalDialogues: totalDialogues,
            
          })
        }
        
        wx.hideLoading()
      })
      .catch((err) => {
        console.error('加载听力简答材料列表失败:', err)
        wx.hideLoading()
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
  },


  // 开始训练
  startTraining(e) {
    const materialId = e.currentTarget.dataset.materialId
    const material = this.data.materialsList.find(m => m.id === materialId)
    console.log(material, '123123')
    if (!material) return
    
    // 初始化管理器
    this.initManagers()
    
    this.setData({
      currentMaterial: material,
      currentState: 'practicing',
      totalQuestions: material.total_questions || 0
    })
    
    // 加载对话
    this.loadDialogues(materialId)
  },

  // 随机训练
  startRandomTraining() {
    // 初始化管理器
    this.initManagers()
    
    this.setData({
      currentState: 'practicing'
    })
    
    // 加载随机对话
    this.loadDialogues(null, true)
  },

  // 初始化管理器
  initManagers() {
    // 音频管理器
    const audioManager = wx.createInnerAudioContext()
    
    audioManager.onCanplay(() => {
      const duration = Math.ceil(audioManager.duration)
      console.log('音频可以播放，时长:', duration)
      
      if (this.data.playingQuestionAudio) {
        // 问题音频
        this.setData({
          questionAudioTime: duration
        })
      } else if (this.data.dialogueState === 'listening') {
        // 对话音频
        this.setData({
          dialogAudioTime: duration
        })
      }
    })
    
    audioManager.onPlay(() => {
      console.log('音频开始播放')
      this.setData({
        audioPlaying: true
      })
      
      // 启动对应的倒计时
      if (this.data.playingQuestionAudio) {
        this.startQuestionAudioTimer()
      } else if (this.data.dialogueState === 'listening') {
        this.startDialogAudioTimer()
      }
    })
    
    audioManager.onEnded(() => {
      console.log('音频播放结束')
      
      this.setData({
        audioPlaying: false
      })
      
      // 清除对应的倒计时
      this.clearAudioTimers()
      
      // 根据当前状态判断下一步操作
      if (this.data.playingQuestionAudio) {
        // 问题音频播放结束，开始3秒准备倒计时
        console.log('问题音频播放结束，开始准备倒计时')
        this.setData({
          playingQuestionAudio: false,
          questionAudioFinished: true
        })
        // 启动准备倒计时
        this.startPrepareTimer()
      } else if (this.data.dialogueState === 'listening') {
        // 对话音频播放结束，开始答题
        console.log('对话音频播放结束，开始答题')
        this.startAnswering()
      }
    })
    
    audioManager.onError((res) => {
      console.error('音频播放错误:', res)
      
      this.setData({
        audioPlaying: false
      })
      
      // 清除倒计时
      this.clearAudioTimers()
      
      wx.showToast({
        title: '音频加载失败',
        icon: 'none'
      })
      
      // 根据当前状态判断下一步操作
      if (this.data.playingQuestionAudio) {
        // 问题音频加载失败，开始准备倒计时
        console.log('问题音频加载失败，开始准备倒计时')
        this.setData({
          playingQuestionAudio: false,
          questionAudioFinished: true
        })
        // 启动准备倒计时
        this.startPrepareTimer()
      } else if (this.data.dialogueState === 'listening') {
        // 对话音频加载失败，开始答题
        console.log('对话音频加载失败，开始答题')
        this.startAnswering()
      }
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
      
      // 安全检查
      if (!this.data.dialogues || this.data.dialogues.length === 0) {
        console.error('录音停止时没有对话数据')
        return
      }
      
      const dialogue = this.data.dialogues[this.data.currentDialogueIndex]
      if (!dialogue) {
        console.error('录音停止时当前对话不存在')
        return
      }
      
      const dialogueId = dialogue.id
      const questionIndex = this.data.currentQuestionIndex
      const key = `${dialogueId}_${questionIndex}`
      
      console.log('保存录音 - dialogueId:', dialogueId, 'questionIndex:', questionIndex, 'key:', key)
      
      const userAnswers = this.data.userAnswers
      userAnswers[key] = res.tempFilePath
      
      console.log('录音已保存到 userAnswers:', key, '=', res.tempFilePath)
      console.log('当前所有录音记录:', userAnswers)
      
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
  loadDialogues(materialId = null, isRandom = false) {
    wx.showLoading({ title: '加载中...' })
    
    if (isRandom) {
      // 随机训练：调用随机API
      api.getLsaQuestionsByRandom()
        .then((res) => {
          console.log('随机听力简答对话数据:', res)
          this.processDialoguesData(res, true)
        })
        .catch((err) => {
          console.error('加载随机听力简答对话失败:', err)
          this.handleLoadDialoguesError()
        })
    } else {
      // 指定材料训练：从已加载的 materialsList 中获取
      const material = this.data.materialsList.find(m => m.id === materialId)
      
      if (material && material.dialogs && material.dialogs.length > 0) {
        // 直接使用已加载的 dialogs 数据
        console.log('使用已加载的对话数据:', material.dialogs)
        const mockRes = {
          code: 200,
          data: {
            module: {
              id: material.id,
              title: material.title
            },
            dialogs: material.dialogs
          }
        }
        this.processDialoguesData(mockRes, false)
      } else {
        // 如果没有数据，尝试调用API（后备方案）
        api.getLsaQuestionsById(materialId)
          .then((res) => {
            console.log('指定材料听力简答对话数据:', res)
            this.processDialoguesData(res, false)
          })
          .catch((err) => {
            console.error('加载指定材料听力简答对话失败:', err)
            this.handleLoadDialoguesError()
          })
      }
    }
  },
  
  // 处理对话数据
  processDialoguesData(res, isRandom) {
    try {
      if (res.code === 200 && res.data) {
        const data = res.data
        
        // 获取 dialogs 数据（可能在不同的字段中）
        let dialogsData = data.dialogs || data.items || []
        
        if (!Array.isArray(dialogsData) || dialogsData.length === 0) {
          throw new Error('没有对话数据')
        }
        
        // 排序
        dialogsData = dialogsData.sort((a, b) => (a.display_order ?? a.id) - (b.display_order ?? b.id))
        
        // 转换数据格式
        const dialogues = dialogsData.map((dialog, index) => ({
          id: dialog.id,
          title: dialog.title || `Dialogue ${dialog.id}`,
          titleCn: dialog.title_cn || dialog.title || `对话 ${index + 1}`,
          topic: dialog.topic || dialog.description || '听力简答',
          audioUrl: this.processAudioUrl(dialog.audio_info?.uri || dialog.audio_url || ''),
          transcript: dialog.content || dialog.transcript || '',
          transcriptCn: dialog.content_cn || dialog.transcript_cn || '',
          questions: (dialog.questions || []).map((q, qIndex) => ({
            id: q.id,
            question: q.question_text || q.question || q.text_stem || '',
            questionCn: q.question_text_cn || q.question_cn || q.text_stem_cn || '',
            questionAudioUrl: this.processAudioUrl(q.question_audio_info?.uri || q.audio_info?.uri || q.audio_url || ''),
            wordLimit: q.word_limit || 15,
            isAnswered: q.is_answered || false
          }))
        }))
        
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
          dialogues: dialogues
        })
        
        wx.hideLoading()
        
        // 启用返回确认
        wx.enableAlertBeforeUnload({
          message: '当前训练未完成，确定要退出吗？'
        })
        
        // 开始播放第一段对话
        this.playDialogue()
      } else {
        throw new Error('数据格式错误')
      }
    } catch (error) {
      console.error('处理对话数据失败:', error)
      this.handleLoadDialoguesError()
    }
  },
  
  // 处理加载对话失败
  handleLoadDialoguesError() {
    wx.hideLoading()
    wx.showToast({
      title: '加载失败，请重试',
      icon: 'none'
    })
    
    // 返回列表
    this.setData({
      currentState: 'list'
    })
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


  // 播放对话
  playDialogue() {
    const dialogue = this.data.dialogues[this.data.currentDialogueIndex]
    
    if (!dialogue) return
    
    this.setData({
      dialogueState: 'listening',
      currentQuestionIndex: 0
    })
    
    console.log('播放对话:', dialogue.title, '音频URL:', dialogue.audioUrl)
    
    if (!dialogue.audioUrl) {
      console.warn('对话没有音频，直接开始答题')
      this.startAnswering()
      return
    }
    
    // 播放对话音频（音频播放完成后会自动触发 onEnded 事件）
    this.data.audioManager.src = dialogue.audioUrl
    this.data.audioManager.play()
  },

  // 开始答题
  startAnswering() {
    this.setData({
      dialogueState: 'answering',
      currentQuestionIndex: 0,
      remainingTime: this.data.answerTime
    })
    
    // 播放第一个问题的音频（如果有），否则直接开始录音
    this.playQuestionAudio()
  },
  
  // 播放问题音频
  playQuestionAudio() {
    const dialogue = this.data.dialogues[this.data.currentDialogueIndex]
    const question = dialogue.questions[this.data.currentQuestionIndex]
    
    if (!question) {
      console.error('没有问题数据')
      return
    }
    
    console.log('准备播放问题音频:', question.questionAudioUrl)
    
    // 重置状态
    this.setData({
      questionAudioFinished: false,
      isRecording: false,
      preparingToRecord: false,
      recordingFinished: false
    })
    
    // 清除准备倒计时
    if (this.data.prepareTimerInterval) {
      clearInterval(this.data.prepareTimerInterval)
    }
    
    if (question.questionAudioUrl) {
      // 标记正在播放问题音频
      this.setData({
        playingQuestionAudio: true
      })
      
      this.data.audioManager.src = question.questionAudioUrl
      this.data.audioManager.play()
    } else {
      // 没有问题音频，开始准备倒计时
      console.log('问题没有音频，开始准备倒计时')
      this.setData({
        questionAudioFinished: true
      })
      // 启动准备倒计时
      this.startPrepareTimer()
    }
  },
  
  // 对话音频倒计时
  startDialogAudioTimer() {
    // 清除之前的计时器
    if (this.data.dialogAudioTimerInterval) {
      clearInterval(this.data.dialogAudioTimerInterval)
    }
    
    const interval = setInterval(() => {
      const time = this.data.dialogAudioTime - 1
      
      if (time <= 0) {
        clearInterval(interval)
        this.setData({
          dialogAudioTimerInterval: null,
          dialogAudioTime: 0
        })
        return
      }
      
      this.setData({
        dialogAudioTime: time
      })
    }, 1000)
    
    this.setData({
      dialogAudioTimerInterval: interval
    })
  },
  
  // 问题音频倒计时
  startQuestionAudioTimer() {
    // 清除之前的计时器
    if (this.data.questionAudioTimerInterval) {
      clearInterval(this.data.questionAudioTimerInterval)
    }
    
    const interval = setInterval(() => {
      const time = this.data.questionAudioTime - 1
      
      if (time <= 0) {
        clearInterval(interval)
        this.setData({
          questionAudioTimerInterval: null,
          questionAudioTime: 0
        })
        return
      }
      
      this.setData({
        questionAudioTime: time
      })
    }, 1000)
    
    this.setData({
      questionAudioTimerInterval: interval
    })
  },
  
  // 清除音频倒计时
  clearAudioTimers() {
    if (this.data.dialogAudioTimerInterval) {
      clearInterval(this.data.dialogAudioTimerInterval)
    }
    if (this.data.questionAudioTimerInterval) {
      clearInterval(this.data.questionAudioTimerInterval)
    }
    this.setData({
      dialogAudioTimerInterval: null,
      questionAudioTimerInterval: null
    })
  },
  
  // 开始准备录音倒计时（3秒）
  startPrepareTimer() {
    console.log('开始准备倒计时 3秒')
    
    // 清除之前的计时器
    if (this.data.prepareTimerInterval) {
      clearInterval(this.data.prepareTimerInterval)
    }
    
    // 重置倒计时
    this.setData({
      preparingToRecord: true,
      prepareTime: 3
    })
    
    const interval = setInterval(() => {
      const time = this.data.prepareTime - 1
      
      if (time <= 0) {
        // 倒计时结束，开始录音
        console.log('准备倒计时结束，开始录音')
        clearInterval(interval)
        this.setData({
          prepareTimerInterval: null,
          preparingToRecord: false,
          prepareTime: 3
        })
        // 开始录音
        this.startQuestionRecording()
        return
      }
      
      this.setData({
        prepareTime: time
      })
    }, 1000)
    
    this.setData({
      prepareTimerInterval: interval
    })
  },
  
  // 手动开始录音（点击按钮）
  manualStartRecording() {
    if (!this.data.questionAudioFinished) {
      wx.showToast({
        title: '请等待音频播放完成',
        icon: 'none'
      })
      return
    }
    
    if (this.data.isRecording) {
      wx.showToast({
        title: '正在录音中',
        icon: 'none'
      })
      return
    }
    
    this.startQuestionRecording()
  },

  // 开始问题录音
  startQuestionRecording() {
    console.log('开始录音 - 对话索引:', this.data.currentDialogueIndex, '问题索引:', this.data.currentQuestionIndex)
    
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

  // 停止录音（不进入下一题）
  stopRecording() {
    // 清除计时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    
    // 停止录音
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
      // 录音会在 onStop 事件中被保存
      // 停止后保持在当前题目，显示已完成录音的状态
      this.setData({
        isRecording: false,
        recordingFinished: true
      })
    }
  },
  
  // 重新录音
  restartRecording() {
    // 重置状态
    this.setData({
      recordingFinished: false,
      remainingTime: this.data.answerTime
    })
    
    // 重新开始录音
    this.startQuestionRecording()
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
      
      // 等待录音完全停止后再进入下一题（等待 onStop 事件触发）
      // 使用短暂延迟确保录音已保存
      setTimeout(() => {
        this.proceedToNextQuestion()
      }, 300)
    } else {
      // 如果没有正在录音，直接进入下一题
      this.proceedToNextQuestion()
    }
  },
  
  // 执行进入下一题的逻辑
  proceedToNextQuestion() {
    const dialogue = this.data.dialogues[this.data.currentDialogueIndex]
    const nextQuestionIndex = this.data.currentQuestionIndex + 1
    
    if (nextQuestionIndex < dialogue.questions.length) {
      // 继续当前对话的下一题
      this.setData({
        currentQuestionIndex: nextQuestionIndex,
        remainingTime: this.data.answerTime,
        recordingFinished: false
      })
      // 播放下一题的问题音频
      this.playQuestionAudio()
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
        currentQuestionIndex: 0,
        recordingFinished: false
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
    
    // 提交录音数据到后端
    this.submitRecordings()
    
    this.setData({
      currentState: 'result',
      completedCount: completedCount,
      playingAudioKey: null,
      resultAudioContext: null,
      audioProgress: {},
      audioCurrentTime: {},
      audioDuration: {},
      audioProgressTimer: null
    })
  },
  
  // 提交录音到后端
  submitRecordings() {
    const recordings = this.data.userAnswers
    const dialogues = this.data.dialogues
    
    if (!dialogues || dialogues.length === 0) {
      console.error('没有对话数据，无法提交')
      return
    }
    
    // 收集需要提交的录音
    const recordingsToSubmit = []
    dialogues.forEach(dialogue => {
      if (!dialogue || !dialogue.questions) {
        console.error('对话数据不完整:', dialogue)
        return
      }
      
      dialogue.questions.forEach((question, qIndex) => {
        const key = `${dialogue.id}_${qIndex}`
        const recordingPath = recordings[key]
        
        if (recordingPath) {
          recordingsToSubmit.push({
            item_id: dialogue.id,
            question_id: question.id,
            question_index: qIndex,
            recording_path: recordingPath
          })
        }
      })
    })
    
    console.log('准备提交听力简答录音数据:')
    console.log('对话列表:', dialogues.map(d => ({ id: d.id, title: d.title })))
    console.log('录音记录:', recordings)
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
    
    // 顺序提交录音（避免并发导致后端冲突）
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
    this.submitSingleRecording(recording.item_id, recording.question_id, recording.recording_path)
      .then((res) => {
        console.log(`录音 ${recording.item_id}-${recording.question_id} 提交成功:`, res)
        results.push({ success: true, item_id: recording.item_id, question_id: recording.question_id, result: res })
        
        // 延迟 300ms 后提交下一个，避免后端处理冲突
        setTimeout(() => {
          this.submitRecordingsSequentially(recordingsToSubmit, currentIndex + 1, results, successCount + 1, failCount)
        }, 300)
      })
      .catch((err) => {
        console.error(`录音 ${recording.item_id}-${recording.question_id} 提交失败:`, err)
        results.push({ success: false, item_id: recording.item_id, question_id: recording.question_id, error: err })
        
        // 延迟 300ms 后提交下一个
        setTimeout(() => {
          this.submitRecordingsSequentially(recordingsToSubmit, currentIndex + 1, results, successCount, failCount + 1)
        }, 300)
      })
  },
  
  // 提交单个录音
  submitSingleRecording(itemId, questionId, filePath) {
    return new Promise((resolve, reject) => {
      const config = require('../../utils/config.js')
      const request = require('../../utils/request.js')
      const token = request.getToken()
      
      // 准备提交数据
      const formData = {
        item_id: String(itemId),
        question_id: String(questionId),
        mode_type: 'practice'
      }
      
      // 添加 module_id（如果存在）
      if (this.data.currentMaterial && this.data.currentMaterial.id) {
        formData.module_id = String(this.data.currentMaterial.id)
      }
      
      console.log(`开始上传录音 - item_id: ${itemId}, question_id: ${questionId}, module_id: ${formData.module_id}, filePath: ${filePath}`)
      console.log('formData:', formData)
      
      wx.uploadFile({
        url: `${config.apiBaseUrl}/lsa/submit/`,
        filePath: filePath,
        name: 'answer_audio_file',
        formData: formData,
        header: {
          'Authorization': token ? `Bearer ${token}` : ''
        },
        success: (res) => {
          console.log(`录音 ${itemId}-${questionId} 上传响应:`, res)
          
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
          console.error(`录音 ${itemId}-${questionId} 上传失败:`, err)
          reject(err)
        }
      })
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
    
    // 如果正在播放同一个音频，则暂停
    if (this.data.playingAudioKey === key && this.data.resultAudioContext) {
      this.pauseResultAudio()
      return
    }
    
    // 如果正在播放其他音频，先停止
    if (this.data.resultAudioContext) {
      this.stopResultAudio()
    }
    
    // 创建新的音频上下文
    const audioContext = wx.createInnerAudioContext()
    audioContext.src = filePath
    
    // 格式化时间
    const formatTime = (seconds) => {
      if (!seconds || isNaN(seconds)) return '0:00'
      const mins = Math.floor(seconds / 60)
      const secs = Math.floor(seconds % 60)
      return `${mins}:${secs.toString().padStart(2, '0')}`
    }
    
    // 音频加载完成
    audioContext.onCanplay(() => {
      const duration = audioContext.duration
      const audioDuration = this.data.audioDuration
      audioDuration[key] = formatTime(duration)
      this.setData({
        audioDuration: audioDuration
      })
    })
    
    // 开始播放
    audioContext.onPlay(() => {
      console.log('开始播放录音:', key)
      this.setData({
        playingAudioKey: key,
        resultAudioContext: audioContext
      })
      
      // 启动进度更新定时器
      this.startAudioProgressTimer(key, audioContext)
    })
    
    // 播放结束
    audioContext.onEnded(() => {
      console.log('录音播放结束:', key)
      this.stopResultAudio()
    })
    
    // 播放错误
    audioContext.onError((res) => {
      console.error('录音播放错误:', res)
      wx.showToast({
        title: '播放失败',
        icon: 'none'
      })
      this.stopResultAudio()
    })
    
    // 开始播放
    audioContext.play()
  },
  
  // 启动音频进度更新定时器
  startAudioProgressTimer(key, audioContext) {
    // 清除之前的定时器
    if (this.data.audioProgressTimer) {
      clearInterval(this.data.audioProgressTimer)
    }
    
    const formatTime = (seconds) => {
      if (!seconds || isNaN(seconds)) return '0:00'
      const mins = Math.floor(seconds / 60)
      const secs = Math.floor(seconds % 60)
      return `${mins}:${secs.toString().padStart(2, '0')}`
    }
    
    const timer = setInterval(() => {
      if (!audioContext) {
        clearInterval(timer)
        return
      }
      
      const currentTime = audioContext.currentTime
      const duration = audioContext.duration
      
      if (duration > 0) {
        const progress = (currentTime / duration) * 100
        const audioProgress = this.data.audioProgress
        const audioCurrentTime = this.data.audioCurrentTime
        
        audioProgress[key] = progress
        audioCurrentTime[key] = formatTime(currentTime)
        
        this.setData({
          audioProgress: audioProgress,
          audioCurrentTime: audioCurrentTime
        })
      }
    }, 100)
    
    this.setData({
      audioProgressTimer: timer
    })
  },
  
  // 暂停结果页面音频
  pauseResultAudio() {
    if (!this.data) return
    
    try {
      if (this.data.resultAudioContext) {
        this.data.resultAudioContext.pause()
      }
    } catch (e) {
      console.error('暂停结果页面音频时出错:', e)
    }
    
    // 清除定时器
    if (this.data.audioProgressTimer) {
      clearInterval(this.data.audioProgressTimer)
      this.setData({
        audioProgressTimer: null
      })
    }
    
    this.setData({
      playingAudioKey: null
    })
  },
  
  // 停止结果页面音频
  stopResultAudio() {
    if (!this.data) return
    
    try {
      if (this.data.resultAudioContext) {
        this.data.resultAudioContext.stop()
        this.data.resultAudioContext.destroy()
      }
    } catch (e) {
      console.error('停止结果页面音频时出错:', e)
    }
    
    // 清除定时器
    if (this.data.audioProgressTimer) {
      clearInterval(this.data.audioProgressTimer)
    }
    
    this.setData({
      playingAudioKey: null,
      resultAudioContext: null,
      audioProgressTimer: null
    })
  },

  // 返回训练中心
  goBackToTrain() {
    // 停止结果页面的音频播放
    this.stopResultAudio()
    
    // 返回到材料列表
    this.setData({
      currentState: 'list',
      dialogues: [],
      currentDialogueIndex: 0,
      currentQuestionIndex: 0,
      userAnswers: {},
      completedCount: 0,
      recordingFinished: false,
      playingAudioKey: null,
      audioProgress: {},
      audioCurrentTime: {},
      audioDuration: {}
    })
    
    // 重新加载材料列表
    this.loadMaterialsList()
  },

  // 清理资源
  cleanup() {
    // 确保 this.data 存在
    if (!this.data) {
      console.warn('cleanup: this.data 不存在，跳过清理')
      return
    }
    
    // 清除所有计时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    if (this.data.prepareTimerInterval) {
      clearInterval(this.data.prepareTimerInterval)
    }
    
    // 清除音频计时器
    try {
      this.clearAudioTimers()
    } catch (e) {
      console.error('清除音频计时器时出错:', e)
    }
    
    // 销毁音频管理器
    try {
      if (this.data.audioManager) {
        this.data.audioManager.destroy()
      }
    } catch (e) {
      console.error('销毁音频管理器时出错:', e)
    }
    
    // 停止录音
    try {
      if (this.data.isRecording && this.data.recorderManager) {
        this.data.recorderManager.stop()
      }
    } catch (e) {
      console.error('停止录音时出错:', e)
    }
    
    // 停止结果页面音频
    try {
      this.stopResultAudio()
    } catch (e) {
      console.error('停止结果页面音频时出错:', e)
    }
  }
})

