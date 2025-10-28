// pages/listening/listening.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前状态：list-材料列表, practicing-答题中, result-结果展示
    currentState: 'list',
    
    // 当前module
    currentModuleId: null,

    // 材料列表（包含统计信息）
    materialsList: [],
    
    // 所有材料（用于顺序答题）
    allMaterials: [],
    
    // 当前材料索引
    currentMaterialIndex: 0,
    
    // 当前选中的材料
    currentMaterial: null,
    
    // 当前材料的所有问题
    currentQuestions: [],
    
    // 当前题目索引
    currentQuestionIndex: 0,
    
    // 当前题目
    currentQuestion: null,
    
    // 用户答案 {questionId: choiceId}
    userAnswers: {},
    
    // 音频管理器
    audioManager: null,
    
    // 音频是否正在播放
    audioPlaying: false,
    
    // 材料音频是否已播放
    materialAudioPlayed: false,
    
    // 题目音频是否已播放
    questionAudioPlayed: false,
    
    // 材料音频播放倒计时
    materialAudioTime: 0,  // 材料音频总时长
    currentMaterialAudioTime: 0,  // 当前材料音频剩余时间
    materialAudioTimerInterval: null,  // 材料音频计时器
    showMaterialAudioTimer: false,  // 是否显示材料音频倒计时
    
    // 题目音频播放倒计时
    questionAudioTime: 0,  // 题目音频总时长
    currentQuestionAudioTime: 0,  // 当前题目音频剩余时间
    questionAudioTimerInterval: null,  // 题目音频计时器
    showQuestionAudioTimer: false,  // 是否显示题目音频倒计时
    
    // 答题倒计时
    answerTime: 15,
    currentAnswerTime: 15,
    answerTimerInterval: null,
    showTimer: false,
    
    // 已完成题目数
    completedCount: 0,
    
    // 正确数量
    correctCount: 0,
    
    // 得分
    score: 0,
    
    // 统计信息
    totalMaterials: 0,  // 材料总数
    totalQuestions: 0,  // 题目总数
    completedMaterials: 0,  // 已完成材料数
    
    // 全局题目索引（跨材料的题目计数）
    globalQuestionIndex: 0,  // 当前全局题目索引
    totalQuestionsCount: 0,  // 所有材料的题目总数
    
    // 每个题目的音频播放状态
    questionAudioStatus: {}  // {questionId: {played: boolean, playing: boolean}}
  },

  onLoad(options) {
    // 初始化音频管理器
    this.initAudioManager()
    
    // 加载材料列表
    this.loadMaterialsList()
  },

  onShow() {
    // 答题中启用返回确认
    if (this.data.currentState === 'practicing') {
      wx.enableAlertBeforeUnload({
        message: '当前训练未完成，确定要退出吗？'
      })
    }
  },

  onHide() {
    // 禁用返回确认
    wx.disableAlertBeforeUnload()
    
    // 停止音频播放
    if (this.data.audioManager) {
      this.data.audioManager.stop()
    }
    
    // 清除所有计时器
    if (this.data.answerTimerInterval) {
      clearInterval(this.data.answerTimerInterval)
    }
    if (this.data.materialAudioTimerInterval) {
      clearInterval(this.data.materialAudioTimerInterval)
    }
    if (this.data.questionAudioTimerInterval) {
      clearInterval(this.data.questionAudioTimerInterval)
    }
    
    this.setData({
      answerTimerInterval: null,
      showTimer: false,
      materialAudioTimerInterval: null,
      showMaterialAudioTimer: false,
      questionAudioTimerInterval: null,
      showQuestionAudioTimer: false
    })
  },

  onUnload() {
    // 页面卸载时清理
    wx.disableAlertBeforeUnload()
    this.cleanup()
  },

  // 初始化音频管理器
  initAudioManager() {
    const audioManager = wx.createInnerAudioContext()
    
    audioManager.onPlay(() => {
      console.log('音频开始播放')
      this.setData({
        audioPlaying: true
      })
    })
    
    audioManager.onCanplay(() => {
      // 音频可以播放时，获取音频时长
      const duration = Math.ceil(audioManager.duration)
      console.log('音频时长:', duration)
      
      if (duration > 0) {
        // 根据当前播放状态决定是材料音频还是题目音频
        if (!this.data.materialAudioPlayed) {
          // 材料音频
          this.setData({
            materialAudioTime: duration,
            currentMaterialAudioTime: duration,
            showMaterialAudioTimer: true
          })
          this.startMaterialAudioTimer()
        } else {
          // 题目音频
          this.setData({
            questionAudioTime: duration,
            currentQuestionAudioTime: duration,
            showQuestionAudioTimer: true
          })
          this.startQuestionAudioTimer()
        }
      }
    })
    
    audioManager.onEnded(() => {
      console.log('音频播放完成')
      this.setData({
        audioPlaying: false
      })
      
      // 清除音频倒计时
      this.clearAudioTimers()
      
      // 标记音频已播放
      this.handleAudioEnded()
    })
    
    audioManager.onError((res) => {
      console.error('音频播放错误:', res)
      console.error('错误详情:', res.errMsg, res.errCode)
      
      this.setData({
        audioPlaying: false
      })
      
      // 清除音频倒计时
      this.clearAudioTimers()
      
      // 即使音频加载失败，也标记为已播放
      this.handleAudioEnded()
      
      wx.showToast({
        title: '音频加载失败',
        icon: 'none',
        duration: 1500
      })
    })
    
    this.data.audioManager = audioManager
  },
  
  // 处理音频播放完成
  handleAudioEnded() {
    // 简单标记音频已播放，不自动进入下一步
    if (!this.data.materialAudioPlayed) {
      this.setData({
        materialAudioPlayed: true
      })
      // 材料音频播放完成，播放第一个题目音频
      this.playQuestionAudio()
    } else {
      // 题目音频播放完成，更新当前题目的音频状态
      const currentQuestions = this.data.currentQuestions
      const currentQuestionIndex = this.data.currentQuestionIndex
      const currentQuestion = currentQuestions[currentQuestionIndex]
      
      if (currentQuestion) {
        const questionAudioStatus = this.data.questionAudioStatus
        questionAudioStatus[currentQuestion.id] = {
          played: true,
          playing: false
        }
        
        this.setData({
          questionAudioStatus: questionAudioStatus
        })
        
        // 题目音频播放完成，启动15秒倒计时
        this.startAnswerTimer()
      }
    }
  },
  
  // 清除音频倒计时
  clearAudioTimers() {
    if (this.data.materialAudioTimerInterval) {
      clearInterval(this.data.materialAudioTimerInterval)
    }
    if (this.data.questionAudioTimerInterval) {
      clearInterval(this.data.questionAudioTimerInterval)
    }
    this.setData({
      materialAudioTimerInterval: null,
      showMaterialAudioTimer: false,
      questionAudioTimerInterval: null,
      showQuestionAudioTimer: false
    })
  },
  
  // 开始材料音频倒计时
  startMaterialAudioTimer() {
    // 清除之前的计时器
    if (this.data.materialAudioTimerInterval) {
      clearInterval(this.data.materialAudioTimerInterval)
    }
    
    const timerInterval = setInterval(() => {
      const remaining = this.data.currentMaterialAudioTime - 1
      
      if (remaining <= 0) {
        clearInterval(timerInterval)
        this.setData({
          materialAudioTimerInterval: null,
          showMaterialAudioTimer: false
        })
        return
      }
      
      this.setData({
        currentMaterialAudioTime: remaining
      })
    }, 1000)
    
    this.setData({
      materialAudioTimerInterval: timerInterval
    })
  },
  
  // 开始题目音频倒计时
  startQuestionAudioTimer() {
    // 清除之前的计时器
    if (this.data.questionAudioTimerInterval) {
      clearInterval(this.data.questionAudioTimerInterval)
    }
    
    const timerInterval = setInterval(() => {
      const remaining = this.data.currentQuestionAudioTime - 1
      
      if (remaining <= 0) {
        clearInterval(timerInterval)
        this.setData({
          questionAudioTimerInterval: null,
          showQuestionAudioTimer: false
        })
        return
      }
      
      this.setData({
        currentQuestionAudioTime: remaining
      })
    }, 1000)
    
    this.setData({
      questionAudioTimerInterval: timerInterval
    })
  },
  
  // 开始答题倒计时
  startAnswerTimer() {
    // 清除之前的计时器
    if (this.data.answerTimerInterval) {
      clearInterval(this.data.answerTimerInterval)
    }
    
    this.setData({
      currentAnswerTime: this.data.answerTime,
      showTimer: true
    })
    
    const timerInterval = setInterval(() => {
      const remaining = this.data.currentAnswerTime - 1
      
      if (remaining <= 0) {
        // 倒计时结束，清除定时器
        clearInterval(timerInterval)
        this.setData({
          answerTimerInterval: null,
          showTimer: false
        })
        
        // 超时自动提交当前答案（可能为空），设置is_timeout为true
        console.log('答题时间到，自动提交并进入下一题')
        this.submitCurrentAnswerAndNext(true)
        return
      }
      
      this.setData({
        currentAnswerTime: remaining
      })
    }, 1000)
    
    this.setData({
      answerTimerInterval: timerInterval
    })
  },
  
  // 提交空答案
  submitEmptyAnswer(isTimeout = false) {
    const currentQuestions = this.data.currentQuestions
    const currentQuestionIndex = this.data.currentQuestionIndex
    const currentQuestion = currentQuestions[currentQuestionIndex]
    const currentMaterial = this.data.currentMaterial
    
    if (!currentQuestion) {
      console.error('没有当前题目')
      return
    }
    
    // 调用后端API保存空答案
    api.submitListeningAnswers({
      module_id: currentMaterial ? currentMaterial.id : null,
      question_id: currentQuestion.id,
      choice_id: null,
      is_correct: false,
      is_timeout: isTimeout
    }).then((res) => {
      console.log('空答案保存成功:', res)
    }).catch((err) => {
      console.error('空答案保存失败:', err)
    })
  },

  // 加载材料列表（包含统计信息）
  loadMaterialsList() {
    wx.showLoading({ title: '加载中...' })
    
    // 请求材料列表（包含每个材料的完成度和分数）
    api.getAllListingQuestions()
      .then((res) => {
        console.log('题目列表数据:', res)
        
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
        } else {
          // 使用模拟数据
          this.generateMockMaterialsList()
        }
        
        wx.hideLoading()
      })
      .catch((err) => {
        console.error('加载材料列表失败:', err)
        wx.hideLoading()
        
        // 使用模拟数据
        this.generateMockMaterialsList()
      })
  },
  
  // 生成模拟材料列表
  generateMockMaterialsList() {
    const mockList = [
      { 
        id: 1, 
        title: '听力mcq1', 
        question_count: 15, 
        answered_count: 15,
        correct_count: 15,
        is_completed: true, 
        score: 100, 
        completion_rate: 100,
        accuracy: 100,
        display_order: 0
      },
      { 
        id: 2, 
        title: '听力mcq2', 
        question_count: 12, 
        answered_count: 8,
        correct_count: 6,
        is_completed: false, 
        score: 75, 
        completion_rate: 67,
        accuracy: 75,
        display_order: 1
      },
      { 
        id: 3, 
        title: '听力mcq3', 
        question_count: 10, 
        answered_count: 0,
        correct_count: 0,
        is_completed: false, 
        score: 0, 
        completion_rate: 0,
        accuracy: 0,
        display_order: 2
      }
    ]
    
    this.setData({
      materialsList: mockList,
      totalMaterials: mockList.length,
      totalQuestions: 37,
      completedMaterials: 1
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
    
    // 请求该材料的详细题目
    wx.showLoading({ title: '加载题目...' })
    
    api.getQuestionsById(materialId)
      .then((res) => {
        console.log('材料题目数据:', res)
        
        if (res.code === 200 && res.data && res.data.materials && res.data.materials.length > 0) {
          // 保存所有材料数据，按 id 排序
          const allMaterials = res.data.materials.sort((a, b) => a.id - b.id)
          
          // 为每个材料的题目排序
          allMaterials.forEach(material => {
            if (material.questions && Array.isArray(material.questions)) {
              material.questions.sort((a, b) => a.id - b.id)
            }
          })
          
          // 初始化第一个材料和第一个题目
          this.initializeFirstQuestion(allMaterials)
          
          wx.hideLoading()
          
          // 启用返回确认
          wx.enableAlertBeforeUnload({
            message: '当前训练未完成，确定要退出吗？'
          })
        } else {
          throw new Error('数据格式错误')
        }
      })
      .catch((err) => {
        console.error('加载材料题目失败:', err)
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
    
    api.getQuestionsByRandom()
      .then((res) => {
        console.log('随机题目数据:', res)
        
        if (res.code === 200 && res.data && res.data.materials && res.data.materials.length > 0) {
          // 保存所有材料数据，按 id 排序
          const allMaterials = res.data.materials.sort((a, b) => a.id - b.id)
          
          // 为每个材料的题目排序
          allMaterials.forEach(material => {
            if (material.questions && Array.isArray(material.questions)) {
              material.questions.sort((a, b) => a.id - b.id)
            }
          })
          
          // 初始化第一个材料和第一个题目
          this.initializeFirstQuestion(allMaterials)
          
          wx.hideLoading()
          
          // 启用返回确认
          wx.enableAlertBeforeUnload({
            message: '当前训练未完成，确定要退出吗？'
          })
        } else {
          throw new Error('数据格式错误')
        }
      })
      .catch((err) => {
        console.error('加载随机题目失败:', err)
        wx.hideLoading()
        wx.showToast({
          title: '加载失败，请重试',
          icon: 'none'
        })
      })
  },
  
  // 初始化第一个题目
  initializeFirstQuestion(allMaterials) {
    if (!allMaterials || allMaterials.length === 0) {
      wx.showToast({
        title: '没有题目数据',
        icon: 'none'
      })
      return
    }
  
    // 计算所有题目总数
    let totalCount = 0;
    allMaterials.forEach(material => {
      totalCount += material.question_count || 0;
    })
    const firstMaterial = allMaterials[0]
    const firstQuestion = firstMaterial.questions && firstMaterial.questions.length > 0 
      ? firstMaterial.questions[0] 
      : null
    
    if (!firstQuestion) {
      wx.showToast({
        title: '材料没有题目',
        icon: 'none'
      })
      return
    }
    
    // 处理音频URL
    const questionAudioUrl = firstQuestion.audio_url
    
    // 初始化音频播放状态
    const questionAudioStatus = {}
    if (firstMaterial.questions) {
      firstMaterial.questions.forEach(q => {
        questionAudioStatus[q.id] = { played: false, playing: false }
      })
    }
    
    this.setData({
      allMaterials: allMaterials,
      currentMaterialIndex: 0,
      currentMaterial: firstMaterial,
      currentQuestions: firstMaterial.questions || [],
      currentQuestionIndex: 0,
      currentQuestion: {
        ...firstQuestion,
        audio_url: questionAudioUrl
      },
      currentState: 'practicing',

      userAnswers: {},
      materialAudioPlayed: false,
      questionAudioPlayed: false,
      audioPlaying: false,
      globalQuestionIndex: 0,
      totalQuestionsCount: totalCount,
      questionAudioStatus: questionAudioStatus
    })
    

    // 自动播放材料音频
    this.playMaterialAudio()
  },
  
  // 转换后端数据格式为前端格式（保留用于兼容）
  transformMaterialData(materials) {
    // 后端返回的是 materials 数组，每个材料包含多个题目
    // 我们需要将所有材料和题目合并为一个训练单元
    
    if (!materials || materials.length === 0) {
      return null
    }
    
    // 收集所有题目
    let allQuestions = []
    let firstMaterial = materials[0]
    
    materials.forEach(material => {
      if (material.questions && Array.isArray(material.questions)) {
        material.questions.forEach(question => {
          // 转换问题数据格式
          const transformedQuestion = {
            id: question.id,
            text_stem: question.text_stem || '',
            // 将 audio_info.uri 转换为 audio_url
            audio_url: question.audio_info ? question.audio_info.uri : (question.audio_url || material.audio_url),
            choices: question.choices || []
          }
          allQuestions.push(transformedQuestion)
        })
      }
    })
    
    // 返回统一的材料数据格式
    return {
      id: firstMaterial.id,
      title: firstMaterial.title,
      audio_url: firstMaterial.audio_url,
      description: firstMaterial.description || '',
      question_count: allQuestions.length,
      questions: allQuestions
    }
  },
  
  // 生成模拟材料数据
  generateMockMaterialData(materialId) {
    const mockMaterials = {
      1: {
        id: 1,
        title: '材料1 - 起飞许可',
        audio_url: '/upload/audio/material_1.mp3',
        questions: [
          {
            id: 1,
            audio_url: '/upload/audio/question_1.mp3',
            choices: [
              { id: 1, label: 'A', content: 'For traffic avoidance.', is_correct: true },
              { id: 2, label: 'B', content: 'For communication failure.', is_correct: false },
              { id: 3, label: 'C', content: 'For transmission.', is_correct: false },
              { id: 4, label: 'D', content: 'For sequencing.', is_correct: false }
            ]
          }
        ]
      }
    }
    
    return mockMaterials[materialId] || mockMaterials[1]
  },

  
  // 播放材料音频
  playMaterialAudio() {
    const material = this.data.currentMaterial
    
    if (!material) {
      console.error('没有材料数据')
      return
    }
    
    // 清除之前的音频倒计时
    this.clearAudioTimers()
    
    let audioUrl = material.audio_url
    
    if (!audioUrl) {
      console.warn('材料没有音频，跳过播放，直接播放题目')
      // 没有材料音频，直接播放题目音频
      this.setData({
        materialAudioPlayed: true
      })
      this.playQuestionAudio()
      return
    }
    
    // 处理音频URL
    audioUrl = this.processAudioUrl(audioUrl)
    
    console.log('播放材料音频:', audioUrl)
    
    try {
      this.data.audioManager.src = audioUrl
      this.data.audioManager.play()
    } catch (error) {
      console.error('播放材料音频出错:', error)
      this.setData({
        materialAudioPlayed: true
      })
      this.playQuestionAudio()
    }
  },
  
  // 播放题目音频
  playQuestionAudio() {
    const currentQuestions = this.data.currentQuestions
    const currentQuestionIndex = this.data.currentQuestionIndex
    const question = currentQuestions[currentQuestionIndex]
    
    if (!question) {
      console.error('没有题目数据')
      return
    }
    
    let audioUrl = question.audio_url || question.audio_info?.uri || this.data.currentMaterial.audio_url
    
    if (!audioUrl) {
      console.warn('题目没有音频')
      // 标记当前题目音频已播放
      const questionAudioStatus = this.data.questionAudioStatus
      questionAudioStatus[question.id] = {
        played: true,
        playing: false
      }
      this.setData({
        questionAudioStatus: questionAudioStatus
      })
      this.startAnswerTimer()
      return
    }
    
    // 处理音频URL
    audioUrl = this.processAudioUrl(audioUrl)
    
    console.log('播放题目音频:', audioUrl, '题目索引:', currentQuestionIndex + 1)
    
    // 更新当前题目音频播放状态为playing
    const questionAudioStatus = this.data.questionAudioStatus
    questionAudioStatus[question.id] = {
      played: false,
      playing: true
    }
    this.setData({
      questionAudioStatus: questionAudioStatus
    })
    
    try {
      this.data.audioManager.src = audioUrl
      this.data.audioManager.play()
    } catch (error) {
      console.error('播放题目音频出错:', error)
      // 播放失败，标记为已播放
      questionAudioStatus[question.id] = {
        played: true,
        playing: false
      }
      this.setData({
        questionAudioStatus: questionAudioStatus
      })
      this.startAnswerTimer()
    }
  },
  
  // 下一题
  goToNextQuestion() {
    const currentQuestions = this.data.currentQuestions
    const currentQuestionIndex = this.data.currentQuestionIndex
    const currentQuestion = currentQuestions[currentQuestionIndex]
    
    if (!currentQuestion) {
      console.error('没有当前题目')
      return
    }
    
    const userAnswer = this.data.userAnswers[currentQuestion.id]
    
    // 如果没有答案，弹出确认对话框
    if (!userAnswer) {
      wx.showModal({
        title: '确认跳过',
        content: '当前题目未作答，确定跳过吗？跳过后不可回退。',
        confirmText: '确定跳过',
        cancelText: '继续答题',
        success: (res) => {
          if (res.confirm) {
            // 确认跳过，提交空答案，设置is_timeout为true（跳过视为超时）
            this.submitCurrentAnswerAndNext(true)
          }
          // 取消则不做任何操作
        }
      })
      return
    }
    
    // 有答案，直接提交并进入下一题
    this.submitCurrentAnswerAndNext(false)
  },
  
  // 提交当前答案并进入下一题
  submitCurrentAnswerAndNext(isTimeout = false) {
    // 清除所有倒计时
    if (this.data.answerTimerInterval) {
      clearInterval(this.data.answerTimerInterval)
    }
    if (this.data.questionAudioTimerInterval) {
      clearInterval(this.data.questionAudioTimerInterval)
    }
    
    this.setData({
      answerTimerInterval: null,
      showTimer: false,
      questionAudioTimerInterval: null,
      showQuestionAudioTimer: false
    })
    
    // 提交当前题目的答案
    const currentQuestions = this.data.currentQuestions
    const currentQuestionIndex = this.data.currentQuestionIndex
    const currentQuestion = currentQuestions[currentQuestionIndex]
    const userAnswer = this.data.userAnswers[currentQuestion.id]
    
    if (userAnswer) {
      // 有答案，提交答案
      console.log('提交答案:', userAnswer)
      this.saveAnswer(currentQuestion.id, userAnswer, false)
    } else {
      // 没有答案，提交空答案，传递isTimeout参数
      console.log('提交空答案, isTimeout:', isTimeout)
      this.submitEmptyAnswer(isTimeout)
    }
    
    const currentMaterialIndex = this.data.currentMaterialIndex
    const allMaterials = this.data.allMaterials
    const currentMaterial = this.data.currentMaterial
    const globalQuestionIndex = this.data.globalQuestionIndex
    
    // 检查当前材料是否还有下一题
    if (currentQuestionIndex + 1 < currentMaterial.questions.length) {
      // 同一材料的下一题
      this.setData({
        currentQuestionIndex: currentQuestionIndex + 1,
        materialAudioPlayed: true, // 同一材料，材料音频不需要重播
        showTimer: false,
        currentAnswerTime: this.data.answerTime,
        globalQuestionIndex: globalQuestionIndex + 1
      })
      
      // 播放下一题音频
      this.playQuestionAudio()
    } else if (currentMaterialIndex + 1 < allMaterials.length) {
      // 进入下一个材料的第一题
      const nextMaterial = allMaterials[currentMaterialIndex + 1]
      const nextQuestion = nextMaterial.questions && nextMaterial.questions.length > 0 
        ? nextMaterial.questions[0] 
        : null
      
      if (!nextQuestion) {
        wx.showToast({
          title: '下一个材料没有题目',
          icon: 'none'
        })
        return
      }
      
      // 初始化新材料的音频播放状态
      const questionAudioStatus = {}
      if (nextMaterial.questions) {
        nextMaterial.questions.forEach(q => {
          questionAudioStatus[q.id] = { played: false, playing: false }
        })
      }
      
      this.setData({
        currentMaterialIndex: currentMaterialIndex + 1,
        currentMaterial: nextMaterial,
        currentQuestions: nextMaterial.questions || [],
        currentQuestionIndex: 0,
        materialAudioPlayed: false,
        showTimer: false,
        currentAnswerTime: this.data.answerTime,
        globalQuestionIndex: globalQuestionIndex + 1,
        questionAudioStatus: questionAudioStatus
      })
      
      // 播放新材料的音频
      this.playMaterialAudio()
    } else {
      // 所有题目都完成了
      console.log('所有题目已完成')
      this.finishAllQuestions()
    }
  },
  
  // 完成所有题目
  finishAllQuestions() {
    // 停止音频
    if (this.data.audioManager) {
      this.data.audioManager.stop()
    }
    
    // 禁用返回确认
    wx.disableAlertBeforeUnload()
    
    // 计算得分
    const result = this.calculateScore()
    
    this.setData({
      currentState: 'result',
      completedCount: result.completed,
      correctCount: result.correct,
      score: result.score,
      totalQuestions: result.total
    })
  },
  
  // 处理音频URL（统一处理相对路径）
  processAudioUrl(audioUrl) {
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

  // 生成模拟材料数据
  generateMockMaterials() {
    const materials = [
      {
        id: 1,
        title: '材料1',
        audio_url: 'https://example.com/audio/material_1.mp3',
        question_count: 1,
        questions: [
          {
            id: 1,
            text_stem: '',
            audio_url: 'https://example.com/audio/question_1.mp3',
            choices: [
              { id: 1, label: 'A', content: 'For traffic avoidance.', is_correct: true },
              { id: 2, label: 'B', content: 'For communication failure.', is_correct: false },
              { id: 3, label: 'C', content: 'For transmission.', is_correct: false },
              { id: 4, label: 'D', content: 'For sequencing.', is_correct: false }
            ]
          }
        ]
      },
      {
        id: 2,
        title: '材料2',
        audio_url: 'https://example.com/audio/material_2.mp3',
        question_count: 2,
        questions: [
          {
            id: 2,
            text_stem: '',
            audio_url: 'https://example.com/audio/question_2.mp3',
            choices: [
              { id: 5, label: 'A', content: 'Visibility is low.', is_correct: false },
              { id: 6, label: 'B', content: 'Runway 36L is not available.', is_correct: true },
              { id: 7, label: 'C', content: 'Emergency traffic is on the ground.', is_correct: false },
              { id: 8, label: 'D', content: 'Airport is not in sight.', is_correct: false }
            ]
          },
          {
            id: 3,
            text_stem: '',
            audio_url: 'https://example.com/audio/question_3.mp3',
            choices: [
              { id: 9, label: 'A', content: 'Port engine flamed out.', is_correct: false },
              { id: 10, label: 'B', content: 'Port engine overheat.', is_correct: true },
              { id: 11, label: 'C', content: 'Starboard engine ingestion.', is_correct: false },
              { id: 12, label: 'D', content: 'Starboard engine failure.', is_correct: false }
            ]
          }
        ]
      }
    ]
    
    return materials
  },



  // 选择答案
  selectAnswer(e) {
    const questionId = e.currentTarget.dataset.questionId
    const choiceId = e.currentTarget.dataset.choiceId
    
    const userAnswers = this.data.userAnswers
    userAnswers[questionId] = choiceId
    
    this.setData({
      userAnswers: userAnswers
    })
    
    // 不再立即提交，只保存到本地，点击下一题时才提交
    console.log('答案已选择，等待提交:', questionId, choiceId)
  },
  
  // 保存单个答案到后端
  saveAnswer(questionId, choiceId, isTimeout = false) {
    const currentQuestion = this.data.currentQuestion
    const currentMaterial = this.data.currentMaterial
    
    // 判断答案是否正确
    const isCorrect = currentQuestion.choices.find(c => c.id === choiceId)?.is_correct || false
    
    // 调用后端API保存
    api.submitListeningAnswers({
      module_id: currentMaterial ? currentMaterial.id : null,
      question_id: questionId,
      choice_id: choiceId,
      is_correct: isCorrect,
      is_timeout: isTimeout
    }).then((res) => {
      console.log('答案保存成功:', res)
    }).catch((err) => {
      console.error('答案保存失败:', err)
      // 保存失败不影响答题流程
    })
  },

  // 保存当前材料的答题记录
  saveCurrentMaterialAnswers() {
    const material = this.data.currentMaterial
    const userAnswers = this.data.userAnswers
    
    if (!material) {
      console.error('没有材料数据')
      return
    }
    
    // 收集当前材料的答题记录
    const answers = []
    if (material.questions && Array.isArray(material.questions)) {
      material.questions.forEach(question => {
        const answer = userAnswers[question.id]
        if (answer !== undefined) {
          answers.push({
            question_id: question.id,
            choice_id: answer,
            // 判断是否正确
            is_correct: question.choices.find(c => c.id === answer)?.is_correct || false
          })
        }
      })
    }
    
    console.log('保存答题记录:', answers)
    
    // 调用后台API保存答题记录（批量提交）
    api.submitListeningAnswers({
      module_id: material.id,
      answers: answers
    }).then((res) => {
      console.log('答题记录保存成功:', res)
    }).catch((err) => {
      console.error('答题记录保存失败:', err)
    })
  },

  // 完成当前材料训练，返回列表
  finishMaterial() {
    // 清除所有计时器
    if (this.data.answerTimerInterval) {
      clearInterval(this.data.answerTimerInterval)
    }
    if (this.data.materialAudioTimerInterval) {
      clearInterval(this.data.materialAudioTimerInterval)
    }
    if (this.data.questionAudioTimerInterval) {
      clearInterval(this.data.questionAudioTimerInterval)
    }
    
    // 停止音频
    if (this.data.audioManager) {
      this.data.audioManager.stop()
    }
    
    // 禁用返回确认
    wx.disableAlertBeforeUnload()
    
    // 返回材料列表
    this.setData({
      currentState: 'list',
      currentMaterial: null,
      currentQuestions: [],
      userAnswers: {}
    })
    
    // 重新加载材料列表（更新统计信息）
    this.loadMaterialsList()
  },


  // 计算得分
  calculateScore() {
    const allMaterials = this.data.allMaterials
    const userAnswers = this.data.userAnswers
    
    let totalQuestions = 0
    let completed = 0
    let correct = 0
    
    // 遍历所有材料的所有题目
    allMaterials.forEach(material => {
      if (material.questions && Array.isArray(material.questions)) {
        material.questions.forEach(question => {
          totalQuestions++
          
          const userAnswer = userAnswers[question.id]
          if (userAnswer !== undefined) {
            completed++
            
            // 查找正确答案的choice id
            const correctChoice = question.choices.find(c => c.is_correct)
            if (correctChoice && userAnswer === correctChoice.id) {
              correct++
            }
          }
        })
      }
    })
    
    // 得分 = 准确率 = 正确数 / 已完成数
    const score = completed > 0 ? Math.round((correct / completed) * 100) : 0
    
    return {
      completed,
      correct,
      total: totalQuestions,
      score
    }
  },

  // 查看答案解析
  viewAnalysis() {
    wx.showToast({
      title: '答案解析功能开发中',
      icon: 'none'
    })
  },

  // 重新训练
  restartTraining() {
    this.setData({
      currentState: 'list',
      currentMaterial: null,
      currentQuestions: [],
      userAnswers: {},
      allAudioFinished: false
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
    // 清除所有计时器
    if (this.data.answerTimerInterval) {
      clearInterval(this.data.answerTimerInterval)
    }
    if (this.data.materialAudioTimerInterval) {
      clearInterval(this.data.materialAudioTimerInterval)
    }
    if (this.data.questionAudioTimerInterval) {
      clearInterval(this.data.questionAudioTimerInterval)
    }
    
    this.setData({
      answerTimerInterval: null,
      materialAudioTimerInterval: null,
      questionAudioTimerInterval: null
    })
    
    // 停止并销毁音频管理器
    if (this.data.audioManager) {
      this.data.audioManager.stop()
      this.data.audioManager.destroy()
      this.data.audioManager = null
    }
    
    // 重置状态
    this.setData({
      audioPlaying: false,
      playingStatus: 'idle'
    })
  },

  // 格式化时间
  formatTime(seconds) {
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
})

