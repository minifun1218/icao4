// pages/simulation/simulation.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前状态：list-材料列表，practicing-练习中，result-结果展示
    currentState: 'list',
    
    // 材料列表
    materialsList: [],
    
    // 统计数据
    completedMaterials: 0,
    totalScenarios: 0,
    
    // 当前材料
    currentMaterial: null,
    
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
    
    // 是否正在等待（倒计时）
    isWaiting: false,
    
    // 等待倒计时
    waitingTime: 0,
    
    // 等待计时器ID
    waitingTimerInterval: null,
    
    // 音频播放倒计时
    audioRemainingTime: 0,
    
    // 音频计时器ID
    audioTimerInterval: null,
    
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
    
    // 场景信息（动态键值对数组）
    scenarioInfo: [],
    
    // 机场信息
    airportInfo: {
      name: '',
      code: ''
    },
    
    // 雷达信息（模拟数据）
    radarData: {
      aircrafts: []
    }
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

  // 加载材料列表
  loadMaterialsList() {
    wx.showLoading({ title: '加载中...' })
    
    // 从后端加载数据
    api.getAllSimulationQuestions()
      .then((res) => {
        console.log('=== 模拟通话题目列表数据 ===')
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
            console.log('  scenarios:', module.scenarios?.length || 0)
            
            // 获取第一个 scenario 的信息（如果有）
            const firstScenario = module.scenarios?.[0]
            const airport = firstScenario?.airport
            
            return {
              id: module.id,
              title: module.title,
              airport: airport?.name || '机场名称',
              airportCode: airport?.icao || '',
              scenario_count: module.scenario_count || 1,
              round_count: module.turn_count || 0,
              completed_count: module.answered_count || 0,
              completion_rate: Math.round((module.progress || 0) * 100),
              is_completed: (module.progress || 0) >= 1.0,
              duration: Math.ceil((module.turn_count || 30) * 0.7),
              display_order: module.display_order,
              scenarios: module.scenarios || [] // 保存 scenarios 数据
            }
          })
          
          console.log('转换后的材料列表:', materialsList.length)
          
          // 计算统计数据
          const completedMaterials = materialsList.filter(m => m.is_completed).length
          const totalScenarios = materialsList.reduce((sum, m) => sum + m.scenario_count, 0)
          
          this.setData({
            materialsList: materialsList,
            completedMaterials: completedMaterials,
            totalScenarios: totalScenarios
          })
          
          console.log('=== 材料列表加载完成 ===')
        } else {
          console.warn('未找到 modules 数据')
        }
        
        wx.hideLoading()
      })
      .catch((err) => {
        console.error('加载模拟通话材料列表失败:', err)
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
    
    if (!material) return
    
    // 切换到练习状态
    this.setData({
      currentState: 'practicing',
      currentMaterial: material
    })
    
    // 初始化管理器
    this.initManagers()
    // 加载对话回合
    this.loadRounds(materialId)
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
  loadRounds(materialId = null, isRandom = false) {
    wx.showLoading({ title: '加载中...' })
    
    console.log('=== 开始加载对话回合 ===')
    console.log('materialId:', materialId, 'isRandom:', isRandom)
    
    if (isRandom) {
      // 随机训练：调用随机API
      console.log('调用随机API...')
      api.getSimulationQuestionsByRandom()
        .then((res) => {
          console.log('随机模拟通话对话数据:', res)
          this.processRoundsData(res, true)
        })
        .catch((err) => {
          console.error('加载随机模拟通话对话失败:', err)
          this.handleLoadRoundsError()
        })
    } else {
      // 指定材料训练：始终调用API获取最新的完整数据
      console.log('调用 api.getSimulationQuestionsById, materialId:', materialId)
      
      api.getSimulationQuestionsById(materialId)
        .then((res) => {
          console.log('指定材料模拟通话对话数据:', res)
          this.processRoundsData(res, false)
        })
        .catch((err) => {
          console.error('加载指定材料模拟通话对话失败:', err)
          this.handleLoadRoundsError()
        })
    }
  },
  
  // 处理回合数据
  processRoundsData(res, isRandom) {
    try {
      console.log('=== 开始处理回合数据 ===')
      console.log('res:', JSON.stringify(res))
      
      if (!res || !res.data) {
        throw new Error('响应数据为空')
      }
      
      if (res.code !== 200) {
        throw new Error(`响应错误: code=${res.code}`)
      }
      
      const data = res.data
      console.log('data keys:', Object.keys(data))
      
      // 新的数据结构：获取 turns 数据
      let turnsData = data.turns || []
      
      // 如果没有 turns，尝试从 scenarios 中提取
      if ((!turnsData || turnsData.length === 0) && data.scenarios && Array.isArray(data.scenarios)) {
        console.log('从 scenarios 中提取 turns')
        turnsData = []
        data.scenarios.forEach(scenario => {
          if (scenario.turns && Array.isArray(scenario.turns)) {
            scenario.turns.forEach(turn => {
              turnsData.push({
                ...turn,
                scenario_id: scenario.id,
                scenario_title: scenario.title,
                scenario_description: scenario.description,
                airport: scenario.airport
              })
            })
          }
        })
      }
      
      console.log('turnsData type:', typeof turnsData, 'isArray:', Array.isArray(turnsData))
      console.log('turnsData length:', turnsData?.length)
      
      if (!Array.isArray(turnsData)) {
        console.error('turnsData 不是数组:', turnsData)
        throw new Error('回合数据格式错误：不是数组')
      }
      
      if (turnsData.length === 0) {
        console.error('turnsData 是空数组')
        throw new Error('没有回合数据：数组为空')
      }
      
      console.log('成功获取到回合数据，数量:', turnsData.length)
        
      // 排序 - 按 turn_number 排序
      turnsData = turnsData.sort((a, b) => (a.turn_number ?? a.id) - (b.turn_number ?? b.id))
      
      console.log('第一个回合数据示例:', JSON.stringify(turnsData[0]))
      
      // 转换数据格式
      const rounds = turnsData.map((turn, index) => {
        console.log(`处理回合 ${index + 1}:`, turn)
        
        // 获取音频 URL
        const audioUrl = turn.audio_info?.uri || ''
        console.log(`  音频URL: ${audioUrl}`)
        
        return {
          id: turn.id,
          callSign: `Flight ${turn.turn_number || index + 1}`,
          situation: turn.scenario_description || turn.description || '通话任务',
          // 飞行员发言音频（当 speaker_type 为 pilot 时）
          pilotAudioUrl: this.processAudioUrl(audioUrl),
          pilotAudioDuration: turn.audio_info?.duration_ms ? Math.ceil(turn.audio_info.duration_ms / 1000) : 0, // 转换为秒
          pilotMessage: turn.text || '',
          // 提示语音频（可以根据需要添加）
          promptAudioUrl: '',
          promptMessage: '请以管制员身份回应飞行员',
          radarInfo: {
            altitude: turn.altitude || 3000,
            speed: turn.speed || 250,
            heading: turn.heading || 0,
            position: turn.position || `${turn.scenario_title || '未知位置'}`
          },
          // 保存原始数据
          speaker_type: turn.speaker_type,
          turn_number: turn.turn_number,
          scenario_id: turn.scenario_id,
          scenario_title: turn.scenario_title
        }
      })
      
      console.log('转换后的回合数据数量:', rounds.length)
      
      // 如果是随机训练，更新 currentMaterial
      if (isRandom && data.module) {
        this.setData({
          currentMaterial: {
            id: data.module.id,
            title: data.module.title,
            airport: data.module.airport,
            airportCode: data.module.airport_code
          }
        })
      }
      
      // 更新场景信息 - 从 scenarios 的 description 中获取
      let scenarioInfo = []
      let airportInfo = { name: '', code: '' }
      
      if (data.scenarios && data.scenarios.length > 0) {
        const firstScenario = data.scenarios[0]
        console.log('第一个场景数据:', firstScenario)
        
        // 提取机场信息
        if (firstScenario.airport) {
          airportInfo = {
            name: firstScenario.airport.name || '机场',
            code: firstScenario.airport.icao || ''
          }
        }
        
        // 提取 description 键值对
        if (firstScenario.description && typeof firstScenario.description === 'object') {
          scenarioInfo = Object.keys(firstScenario.description).map(key => ({
            label: key,
            value: firstScenario.description[key]
          }))
          console.log('场景信息键值对:', scenarioInfo)
        }
      }
      
      this.setData({
        scenarioInfo: scenarioInfo,
        airportInfo: airportInfo
      })
      
      // 更新雷达数据
      if (rounds.length > 0) {
        this.updateRadarData(rounds[0])
      }
      
      this.setData({
        rounds: rounds,
        totalRounds: rounds.length
      })
      
      console.log('=== 回合数据处理完成 ===')
      
      wx.hideLoading()
      
      // 启用返回确认
      wx.enableAlertBeforeUnload({
        message: '当前训练未完成，确定要退出吗？'
      })
      
      // 开始总计时
      this.startTotalTimer()
      
      // 开始第一个回合
      this.startRound()
    } catch (error) {
      console.error('处理回合数据失败:', error)
      this.handleLoadRoundsError()
    }
  },
  
  // 处理加载回合失败
  handleLoadRoundsError() {
    wx.hideLoading()
    
    wx.showModal({
      title: '加载失败',
      content: '无法加载训练数据，可能该场景暂无训练内容，请选择其他场景或稍后重试',
      showCancel: false,
      confirmText: '返回',
      success: (res) => {
        // 返回列表
        this.setData({
          currentState: 'list'
        })
      }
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
    
    // 重置状态
    this.setData({
      roundState: 'listening',
      remainingTime: this.data.answerTime,
      isWaiting: false,
      waitingTime: 0,
      isRecording: false
    })
    
    // 播放飞行员发言
    this.playPilotAudio(round)
  },

  // 播放飞行员发言
  playPilotAudio(round) {
    console.log('播放飞行员发言:', round.callSign, '音频URL:', round.pilotAudioUrl, '时长:', round.pilotAudioDuration)
    
    if (!round.pilotAudioUrl) {
      console.warn('飞行员发言没有音频，直接播放提示语')
      this.playPromptAudio()
      return
    }
    
    // 清除之前的音频计时器
    if (this.data.audioTimerInterval) {
      clearInterval(this.data.audioTimerInterval)
    }
    
    // 设置音频倒计时
    const duration = round.pilotAudioDuration || 0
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
    
    this.data.audioManager.src = round.pilotAudioUrl
    this.data.audioManager.play()
  },

  // 处理音频播放结束
  handleAudioEnded() {
    if (this.data.roundState === 'listening') {
      // 飞行员发言结束，等待2秒后播放提示语
      console.log('飞行员发言结束，等待2秒')
      this.startWaiting(2, () => {
        this.playPromptAudio()
      })
    } else if (this.data.roundState === 'prompting') {
      // 提示语结束，等待2秒后开始作答
      console.log('提示语播放结束，等待2秒')
      this.startWaiting(2, () => {
        this.startAnswering()
      })
    }
  },
  
  // 开始等待倒计时
  startWaiting(seconds, callback) {
    // 清除之前的等待计时器
    if (this.data.waitingTimerInterval) {
      clearInterval(this.data.waitingTimerInterval)
    }
    
    this.setData({
      isWaiting: true,
      waitingTime: seconds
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

  // 播放提示语
  playPromptAudio() {
    const round = this.data.rounds[this.data.currentRoundIndex]
    
    this.setData({
      roundState: 'prompting'
    })
    
    console.log('播放提示语', '音频URL:', round.promptAudioUrl)
    
    if (!round.promptAudioUrl) {
      console.warn('提示语没有音频，直接开始作答')
      this.startAnswering()
      return
    }
    
    this.data.audioManager.src = round.promptAudioUrl
    this.data.audioManager.play()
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
    // 清除计时器
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
    
    // 停止录音
    if (this.data.isRecording) {
      this.data.recorderManager.stop()
      
      // 等待录音停止后再提交（等待 onStop 事件触发）
      setTimeout(() => {
        this.submitCurrentRound()
      }, 300)
    } else {
      // 没有正在录音，直接提交
      this.submitCurrentRound()
    }
  },
  
  // 提交当前回合录音
  submitCurrentRound() {
    const currentRound = this.data.rounds[this.data.currentRoundIndex]
    const recordingPath = this.data.userAnswers[currentRound.id]
    
    if (recordingPath) {
      console.log(`提交当前回合录音: round ${currentRound.id}`)
      wx.showLoading({
        title: '提交中...',
        mask: true
      })
      
      // 提交录音
      this.submitSingleRecording(currentRound.id, recordingPath)
        .then((res) => {
          console.log(`回合 ${currentRound.id} 录音提交成功:`, res)
          wx.hideLoading()
          
          // 继续下一回合
          this.proceedToNextRound()
        })
        .catch((err) => {
          console.error(`回合 ${currentRound.id} 录音提交失败:`, err)
          wx.hideLoading()
          wx.showToast({
            title: '提交失败，继续下一题',
            icon: 'none',
            duration: 1500
          })
          
          // 即使提交失败也继续下一回合
          setTimeout(() => {
            this.proceedToNextRound()
          }, 1500)
        })
    } else {
      // 没有录音，直接进入下一回合
      console.log('当前回合没有录音，直接进入下一回合')
      this.proceedToNextRound()
    }
  },
  
  // 进入下一回合
  proceedToNextRound() {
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
    if (this.data.waitingTimerInterval) {
      clearInterval(this.data.waitingTimerInterval)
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
  
  // 提交单个录音
  submitSingleRecording(turnId, filePath) {
    return new Promise((resolve, reject) => {
      const config = require('../../utils/config.js')
      const request = require('../../utils/request.js')
      const token = request.getToken()
      
      // 准备提交数据
      const formData = {
        turn_id: String(turnId),
        mode_type: 'practice'
      }
      
      // 添加 module_id（如果存在）
      if (this.data.currentMaterial && this.data.currentMaterial.id) {
        formData.module_id = String(this.data.currentMaterial.id)
      }
      
      console.log(`开始上传录音 - turn_id: ${turnId}, module_id: ${formData.module_id}, filePath: ${filePath}`)
      console.log('formData:', formData)
      
      wx.uploadFile({
        url: `${config.apiBaseUrl}/atc/submit/`,
        filePath: filePath,
        name: 'answer_audio_file',
        formData: formData,
        header: {
          'Authorization': token ? `Bearer ${token}` : ''
        },
        success: (res) => {
          console.log(`录音 ${turnId} 上传响应:`, res)
          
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
          console.error(`录音 ${turnId} 上传失败:`, err)
          reject(err)
        }
      })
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
    // 返回到材料列表
    this.setData({
      currentState: 'list',
      rounds: [],
      currentRoundIndex: 0,
      userAnswers: {},
      completedRounds: 0,
      elapsedTime: 0,
      currentMaterial: null,
      isWaiting: false,
      waitingTime: 0,
      isRecording: false,
      scenarioInfo: [],
      airportInfo: { name: '', code: '' }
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

