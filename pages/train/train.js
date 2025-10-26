// pages/train/train.js
Page({
  data: {
    categories: [
      { 
        id: 1, 
        name: '单词与术语', 
        nameEn: 'Vocabulary & Terminology',
        color: '#1E90FF',
        gradient: 'linear-gradient(135deg, #1E90FF 0%, #00BFFF 100%)'
      },
      { 
        id: 2, 
        name: '听力理解部分', 
        nameEn: 'Listening Comprehension',
        color: '#4169E1',
        gradient: 'linear-gradient(135deg, #4169E1 0%, #6495ED 100%)'
      },
      { 
        id: 3, 
        name: '故事复述', 
        nameEn: 'Story Retelling',
        color: '#00BFFF',
        gradient: 'linear-gradient(135deg, #00BFFF 0%, #87CEEB 100%)'
      },
      { 
        id: 4, 
        name: '听力简答部分', 
        nameEn: 'Listening Q&A',
        color: '#52c41a',
        gradient: 'linear-gradient(135deg, #52c41a 0%, #95de64 100%)'
      },
      { 
        id: 5, 
        name: '模拟通话', 
        nameEn: 'Simulated Communication',
        color: '#5F9EA0',
        gradient: 'linear-gradient(135deg, #5F9EA0 0%, #7FCDCD 100%)'
      },
      { 
        id: 6, 
        name: '口语能力面试', 
        nameEn: 'Speaking Proficiency Interview',
        color: '#6495ED',
        gradient: 'linear-gradient(135deg, #6495ED 0%, #87CEFA 100%)'
      }
    ]
  },

  // 开始训练
  onStartTraining(e) {
    const { id, name } = e.currentTarget.dataset
    
    // 单词与术语
    if (id === 1) {
      wx.navigateTo({
        url: '/pages/vocabulary/vocabulary'
      })
      return
    }
    
    // 听力理解部分
    if (id === 2) {
      wx.navigateTo({
        url: '/pages/listening/listening'
      })
      return
    }
    
    // 故事复述
    if (id === 3) {
      wx.navigateTo({
        url: '/pages/retelling/retelling'
      })
      return
    }
    
    // 听力简答部分
    if (id === 4) {
      wx.navigateTo({
        url: '/pages/listening-qa/listening-qa'
      })
      return
    }
    
    // 模拟通话
    if (id === 5) {
      wx.navigateTo({
        url: '/pages/simulation/simulation'
      })
      return
    }
    
    // 口语能力面试
    if (id === 6) {
      wx.navigateTo({
        url: '/pages/interview/interview'
      })
      return
    }
    
    // 其他分类显示开发中提示
    wx.showModal({
      title: '开始训练',
      content: `确定开始 ${name} 训练吗？`,
      success: (res) => {
        if (res.confirm) {
          wx.showToast({
            title: '功能开发中',
            icon: 'none'
          })
        }
      }
    })
  }
})

