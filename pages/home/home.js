// pages/home/home.js
const api = require('../../utils/api.js')

Page({
  data: {
    banners: [],
    bannersLoading: true,
    quickLinks: [
      { id: 1, name: '开始训练', color: '#1E90FF' },
      { id: 2, name: '模拟考试', color: '#4169E1' },
      { id: 3, name: '错题本', color: '#00BFFF' },
      { id: 4, name: '学习记录', color: '#5F9EA0' }
    ],
    statistics: {
      totalQuestions: 0,
      completedQuestions: 0,
      correctRate: 0,
      studyDays: 0
    },
    notices: [
      { id: 1, title: '考试技巧分享', time: '2025-10-23', content: '如何提高听力理解能力：\n1. 每天坚持听英语材料30分钟\n2. 注意航空术语的准确发音\n3. 多做真题练习，熟悉考试节奏' },
      { id: 2, title: '口语面试经验', time: '2025-10-22', content: '口语面试注意事项：\n1. 保持自信，语速适中\n2. 使用专业术语准确表达\n3. 充分准备常见问题的回答' },
      { id: 3, title: '备考指南', time: '2025-10-20', content: '高效备考建议：\n1. 制定科学的学习计划\n2. 重点突破薄弱环节\n3. 定期进行模拟测试\n4. 注意劳逸结合' },
      { id: 4, title: '听力训练方法', time: '2025-10-18', content: '听力训练技巧：\n1. 精听与泛听相结合\n2. 熟悉各国口音差异\n3. 掌握关键词提取能力\n4. 提高速记能力' }
    ]
  },

  onLoad() {
    this.loadBanners()
    this.loadUserData()
  },

  onShow() {
    // 每次显示页面时刷新用户数据
    this.loadUserData()
  },

  // 加载轮播图
  loadBanners() {
    this.setData({
      bannersLoading: true
    })

    // 调用后端API获取轮播图
    api.getBanners()
      .then(res => {
        console.log('轮播图原始数据:', res)
        
        // 后端返回格式：{code, message, data: {results: [...]}}
        if (res.data && res.data.results && res.data.results.length > 0) {
          // 将后端数据映射为前端需要的格式
          const banners = res.data.results.map(item => ({
            id: item.id,
            image: item.image_url || item.image, // 优先使用 image_url
            title: item.title || '',
            description: item.description || '',
            link_url: item.link_url || ''
          }))
          
          console.log('轮播图处理后数据:', banners)
          
          this.setData({
            banners: banners,
            bannersLoading: false
          })
        } else {
          // 如果后端没有数据，使用默认轮播图
          console.log('后端无轮播图数据，使用默认轮播图')
          this.setDefaultBanners()
        }
      })
      .catch(err => {
        console.error('加载轮播图失败:', err)
        // 加载失败，使用默认轮播图
        this.setDefaultBanners()
      })
  },

  // 设置默认轮播图
  setDefaultBanners() {
    this.setData({
      banners: [
        { 
          id: 1, 
          image: 'https://via.placeholder.com/750x300/1E90FF/FFFFFF?text=ICAO4考试系统',
          title: 'ICAO4在线考试系统',
          link: ''
        },
        { 
          id: 2, 
          image: 'https://via.placeholder.com/750x300/4169E1/FFFFFF?text=专业航空英语培训',
          title: '专业航空英语培训',
          link: ''
        },
        { 
          id: 3, 
          image: 'https://via.placeholder.com/750x300/00BFFF/FFFFFF?text=在线模拟考试',
          title: '在线模拟考试',
          link: ''
        }
      ],
      bannersLoading: false
    })
  },

  loadUserData() {
    // 优先从后端加载用户统计数据
    api.getUserStats()
      .then(res => {
        console.log('用户统计数据原始数据:', res)
        
        // 处理不同的返回格式
        let statsData = null
        
        // 格式1: {code, message, data: {totalQuestions, ...}}
        if (res.data && typeof res.data === 'object') {
          if (res.data.totalQuestions !== undefined || res.data.total_questions !== undefined) {
            statsData = {
              totalQuestions: res.data.total_questions || res.data.totalQuestions || 0,
              completedQuestions: res.data.completed_questions || res.data.completedQuestions || 0,
              correctRate: res.data.correct_rate || res.data.correctRate || 0,
              studyDays: res.data.study_days || res.data.studyDays || 0
            }
          }
          // 格式2: {code, message, data: {results: {...}}}
          else if (res.data.results && typeof res.data.results === 'object') {
            const results = res.data.results
            statsData = {
              totalQuestions: results.total_questions || results.totalQuestions || 0,
              completedQuestions: results.completed_questions || results.completedQuestions || 0,
              correctRate: results.correct_rate || results.correctRate || 0,
              studyDays: results.study_days || results.studyDays || 0
            }
          }
        }
        
        if (statsData) {
          console.log('处理后的统计数据:', statsData)
          this.setData({
            statistics: statsData
          })
          // 保存到本地
          wx.setStorageSync('studyData', statsData)
        } else {
          console.log('统计数据格式不符，保持默认值0')
        }
      })
      .catch(err => {
        console.error('加载用户统计失败:', err)
        // 从本地读取
        const studyData = wx.getStorageSync('studyData')
        if (studyData) {
          this.setData({
            statistics: studyData
          })
        }
        // 如果本地也没有数据，保持默认的0值
      })
  },

  // 轮播图切换
  onBannerChange(e) {
  },

  // 轮播图点击
  onBannerTap(e) {
    const { id, link } = e.currentTarget.dataset
    console.log('点击轮播图:', id, link)
    
    if (link && link.trim() !== '') {
      // 如果有链接，跳转到对应页面
      if (link.startsWith('http://') || link.startsWith('https://')) {
        // 外部链接，复制到剪贴板
        wx.setClipboardData({
          data: link,
          success: () => {
            wx.showToast({
              title: '链接已复制',
              icon: 'success'
            })
          }
        })
      } else {
        // 内部页面跳转
        wx.navigateTo({
          url: link,
          fail: () => {
            wx.showToast({
              title: '页面不存在',
              icon: 'none'
            })
          }
        })
      }
    } else {
      // 没有配置链接
      console.log('该轮播图未配置跳转链接')
    }
  },

  // 快捷入口点击
  onQuickLinkTap(e) {
    const { id, name } = e.currentTarget.dataset
    switch(id) {
      case 1:
        wx.switchTab({
          url: '/pages/train/train'
        })
        break
      case 2:
        wx.switchTab({
          url: '/pages/exam/exam'
        })
        break
      case 3:
        wx.showToast({
          title: '功能开发中',
          icon: 'none'
        })
        break
      case 4:
        wx.showToast({
          title: '功能开发中',
          icon: 'none'
        })
        break
    }
  },

  // 公告详情
  onNoticeDetail(e) {
    const { id } = e.currentTarget.dataset
    const notice = this.data.notices.find(n => n.id === id)
    
    if (notice) {
      wx.showModal({
        title: notice.title,
        content: notice.content,
        showCancel: false
      })
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    console.log('下拉刷新')
    
    // 重新加载数据
    Promise.all([
      this.loadBanners(),
      this.loadUserData()
    ]).finally(() => {
      wx.stopPullDownRefresh()
    })
  }
})

