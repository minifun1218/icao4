// pages/vocabulary/vocabulary.js
const api = require('../../utils/api.js')

Page({
  data: {
    // 当前步骤：1-选择类型，2-选择主题，3-学习内容
    currentStep: 1,
    
    // 选择的类型：vocabulary(单词) 或 terminology(术语)
    selectedType: '',
    
    // 选择的主题ID
    selectedTheme: null,
    
    // 单词与术语类型
    types: [
      {
        id: 'vocabulary',
        name: '单词学习',
        nameEn: 'Vocabulary',
        color: '#1E90FF',
        description: '学习航空英语常用单词',
        count: 0  // 从后台加载
      },
      {
        id: 'terminology',
        name: '术语学习',
        nameEn: 'Terminology',
        color: '#FF6B35',
        description: '学习专业航空术语',
        count: 0  // 从后台加载
      }
    ],
    
    // 当前显示的主题列表
    currentThemes: [],
    
    // 主题加载状态
    themesLoading: false,
    
    // 学习内容列表
    studyItems: [],
    
    // 内容加载状态
    itemsLoading: false,
    
    // 显示模式：list(列表) 或 card(卡片)
    displayMode: 'card',
    
    // 当前卡片索引（卡片模式使用）
    currentCardIndex: 0,
    
    // 是否显示答案
    showAnswer: false
  },

  onLoad(options) {
    console.log(options)
    
    // 加载单词和术语的数量统计
    this.loadVocabularyStats()
    
    // 如果从其他页面传入了类型，直接跳到第二步
    if (options.type) {
      this.selectType({
        currentTarget: {
          dataset: { type: options.type }
        }
      })
    }
  },

 

  // 加载单词和术语统计
  loadVocabularyStats() {
    // 同时请求单词和术语的统计数据
    Promise.all([
      api.getVocabularyStats(),
      api.getTerminologyStats()
    ])
      .then((results) => {
        const vocabRes = results[0]
        const termRes = results[1]
        
        console.log('单词统计原始数据:', vocabRes)
        console.log('术语统计原始数据:', termRes)
        
        let vocabularyCount = 0
        let terminologyCount = 0
        
        // 处理单词统计数据
        if (vocabRes.data) {
          if (vocabRes.data.overall !== undefined) {
            vocabularyCount = vocabRes.data.overall.vocab_count || vocabRes.data.overall.count || 0
          } else if (vocabRes.data.count !== undefined) {
            vocabularyCount = vocabRes.data.count || 0
          } else if (vocabRes.data.vocab_count !== undefined) {
            vocabularyCount = vocabRes.data.vocab_count || 0
          }
        }
        
        // 处理术语统计数据
        if (termRes.data) {
          if (termRes.data !== undefined) {
            terminologyCount = termRes.data.overview.total_count || 0
          } 
        }
        
        console.log('处理后的统计数据:', { vocabularyCount: vocabularyCount, terminologyCount: terminologyCount })
        
        // 更新types数组中的count
        const types = this.data.types
        types[0].count = vocabularyCount  // 单词
        types[1].count = terminologyCount // 术语
        
        this.setData({
          types: types
        })
      })
      .catch((err) => {
        console.error('加载单词术语统计失败:', err)
        // 失败时保持默认值或不更新
      })
  },

  // 选择类型（单词或术语）
  selectType(e) {
    const type = e.currentTarget.dataset.type
    console.log(type)
    this.setData({
      selectedType: type,
      themesLoading: true,
      currentStep: 2
    })
    
    // 从后台加载主题列表
    this.loadThemes(type)
  },

  // 加载主题列表
  loadThemes(type) {
    wx.showLoading({ title: '加载主题...' })
    
    // 根据类型调用不同的API
    const apiCall = type === 'vocabulary' 
      ? api.getVocabularyThemes() 
      : api.getTerminologyThemes()
    
    apiCall
      .then(res => {
        console.log(`${type}主题数据原始返回:`, res)
        
        let themesList = []
        
        // 处理不同的返回格式
        if (res.code == 200 && res.data) {
            themesList = res.data.results
        }
        
        if (themesList.length > 0) {
          const themes = themesList.map(item => ({
            id: item.id,
            name: item.name_zh || item.name || '',
            nameEn: item.name_en || item.nameEn || '',
            count: item.vocab_count || item.term_count || item.count || 0,
            completed: (item.user_learning_stats && item.user_learning_stats.learned_count) || 0,
            color: type === 'vocabulary' ? '#1E90FF' : '#FF6B35'
          }))
          
          console.log(`处理后的${type}主题数据:`, themes)
          
          this.setData({
            currentThemes: themes,
            themesLoading: false
          })
        } else {
          // 没有数据，使用默认主题
          console.log('后端无主题数据，使用默认主题')
          this.setDefaultThemes(type)
        }
        
        wx.hideLoading()
      })
      .catch(err => {
        console.error(`加载${type}主题失败:`, err)
        wx.hideLoading()
        
        // 加载失败，使用默认主题
        this.setDefaultThemes(type)
      })
  },

  // 设置默认主题
  setDefaultThemes(type) {
    const defaultVocabularyThemes = [
      { id: 1, name: '基础词汇', nameEn: 'Basic Vocabulary', count: 80, completed: 0, color: '#1E90FF' },
      { id: 2, name: '飞行操作', nameEn: 'Flight Operations', count: 100, completed: 0, color: '#1E90FF' },
      { id: 3, name: '气象相关', nameEn: 'Weather', count: 60, completed: 0, color: '#1E90FF' },
      { id: 4, name: '机场设施', nameEn: 'Airport Facilities', count: 60, completed: 0, color: '#1E90FF' }
    ]
    
    const defaultTerminologyThemes = [
      { id: 5, name: '通信术语', nameEn: 'Communication Terms', count: 50, completed: 0, color: '#FF6B35' },
      { id: 6, name: '导航术语', nameEn: 'Navigation Terms', count: 70, completed: 0, color: '#FF6B35' },
      { id: 7, name: '应急术语', nameEn: 'Emergency Terms', count: 40, completed: 0, color: '#FF6B35' },
      { id: 8, name: '技术术语', nameEn: 'Technical Terms', count: 40, completed: 0, color: '#FF6B35' }
    ]
    
    this.setData({
      currentThemes: type === 'vocabulary' ? defaultVocabularyThemes : defaultTerminologyThemes,
      themesLoading: false
    })
  },

  // 返回上一步
  goBack() {
    const step = this.data.currentStep
    
    if (step === 2) {
      // 从主题选择返回类型选择
      this.setData({
        currentStep: 1,
        selectedType: '',
        currentThemes: []
      })
    } else if (step === 3) {
      // 从学习内容返回主题选择
      this.setData({
        currentStep: 2,
        selectedTheme: null,
        studyItems: [],
        currentCardIndex: 0,
        showAnswer: false
      })
    }
  },

  // 选择主题
  selectTheme(e) {
    const themeId = e.currentTarget.dataset.id
    const themeName = e.currentTarget.dataset.name
    
    // 加载该主题的学习内容
    this.loadStudyItems(themeId, themeName)
  },

  // 加载学习内容
  loadStudyItems(themeId, themeName) {
    const type = this.data.selectedType
    const loadingTitle = type === 'vocabulary' ? '加载单词...' : '加载术语...'
    
    this.setData({
      itemsLoading: true,
      currentStep: 3
    })
    
    wx.showLoading({ title: loadingTitle })
    
    // 根据类型调用不同的API
    const apiCall = type === 'vocabulary' 
      ? api.getVocabularyList(themeId)
      : api.getTerminologyList(themeId)
    
    apiCall
      .then(res => {
        console.log(`${type}数据原始返回:`, res)
        
        let itemsList = []
        
        // 处理不同的返回格式
        if (res.data && Array.isArray(res.data.results)) {
            itemsList = res.data.results
        }
        
        if (itemsList.length > 0) {
          const items = itemsList.map(item => ({
            id: item.id,
            word: item.headword || item.term || item.word || '',
            pronunciation: item.pronunciation || item.phonetic || item.phonetics || '',
            definition: item.definition_zh || item.definition || '',
            example: item.example_en || item.example || '',
            exampleCn: item.example_zh || item.example_cn || '',
            mastered: (item.user_learning_status && item.user_learning_status.is_mastered) || false
          }))
          
          console.log(`处理后的${type}数据:`, items)
          
          this.setData({
            selectedTheme: themeId,
            studyItems: items,
            itemsLoading: false,
            currentCardIndex: 0,
            showAnswer: false
          })
        } else {
          // 没有数据，使用模拟数据
          console.log(`后端无${type}数据，使用模拟数据`)
          const items = this.generateMockData(themeId, themeName)
          this.setData({
            selectedTheme: themeId,
            studyItems: items,
            itemsLoading: false,
            currentCardIndex: 0,
            showAnswer: false
          })
        }
        
        wx.hideLoading()
      })
      .catch(err => {
        console.error(`加载${type}失败:`, err)
        wx.hideLoading()
        
        // 加载失败，使用模拟数据
        const items = this.generateMockData(themeId, themeName)
        this.setData({
          selectedTheme: themeId,
          studyItems: items,
          itemsLoading: false,
          currentCardIndex: 0,
          showAnswer: false
        })
      })
  },

  // 生成模拟数据（作为fallback）
  generateMockData(themeId, themeName) {
    const mockItems = []
    const count = 10
    
    for (let i = 1; i <= count; i++) {
      mockItems.push({
        id: themeId * 100 + i,
        word: `${themeName} ${i}`,
        pronunciation: `/prəˌnʌnsiˈeɪʃn ${i}/`,
        definition: `这是 ${themeName} 第 ${i} 个单词/术语的定义说明。`,
        example: `This is an example sentence for ${themeName} ${i}.`,
        exampleCn: `这是一个关于 ${themeName} ${i} 的例句。`,
        mastered: false
      })
    }
    
    return mockItems
  },

  // 切换显示模式
  toggleDisplayMode(e) {
    const mode = e.currentTarget.dataset.mode
    this.setData({
      displayMode: mode,
      currentCardIndex: 0,
      showAnswer: false
    })
  },

  // 卡片模式：显示/隐藏答案
  toggleAnswer() {
    this.setData({
      showAnswer: !this.data.showAnswer
    })
  },

  // 卡片模式：上一张
  prevCard() {
    if (this.data.currentCardIndex > 0) {
      this.setData({
        currentCardIndex: this.data.currentCardIndex - 1,
        showAnswer: false
      })
    }
  },

  // 卡片模式：下一张
  nextCard() {
    if (this.data.currentCardIndex < this.data.studyItems.length - 1) {
      this.setData({
        currentCardIndex: this.data.currentCardIndex + 1,
        showAnswer: false
      })
    }
  },

  // 标记为已掌握
  markAsMastered(e) {
    const index = e.currentTarget.dataset.index || this.data.currentCardIndex
    const items = this.data.studyItems
    const item = items[index]
    const newMasteredState = !item.mastered
    const type = this.data.selectedType
    
    // 先更新UI（乐观更新）
    items[index].mastered = newMasteredState
    this.setData({
      studyItems: items
    })
    
    // 根据类型调用不同的API
    const apiCall = type === 'vocabulary'
      ? api.markVocabularyMastered(item.id, newMasteredState)
      : api.markTerminologyMastered(item.id, newMasteredState)
    
    apiCall
      .then(res => {
        console.log(`标记${type}掌握成功:`, res)
        
        wx.showToast({
          title: newMasteredState ? '已标记为掌握' : '已取消掌握',
          icon: 'success',
          duration: 1500
        })
      })
      .catch(err => {
        console.error(`标记${type}掌握失败:`, err)
        
        // 如果失败，回滚UI状态
        items[index].mastered = !newMasteredState
        this.setData({
          studyItems: items
        })
        
        wx.showToast({
          title: '操作失败，请重试',
          icon: 'none',
          duration: 2000
        })
      })
  },

  // 查看详情（列表模式）
  viewDetail(e) {
    const index = e.currentTarget.dataset.index
    const item = this.data.studyItems[index]
    
    wx.showModal({
      title: item.word,
      content: `发音：${item.pronunciation}\n\n定义：${item.definition}\n\n例句：${item.example}\n${item.exampleCn}`,
      showCancel: false,
      confirmText: '知道了'
    })
  }
})
