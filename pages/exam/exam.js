// pages/exam/exam.js
Page({
  data: {
    examTypes: [
      { 
        id: 1, 
        name: '初试', 
        nameEn: 'Primary Test',
        desc: 'ICAO英语等级测试初试阶段',
        duration: 120,
        sections: [
          { name: '听力理解', count: 15 },
          { name: '故事复述', count: 10 },
          { name: '听力简答', count: 6 }
        ],
        color: '#1E90FF',
        gradient: 'linear-gradient(135deg, #1E90FF 0%, #4169E1 100%)'
      },
      { 
        id: 2, 
        name: '复试', 
        nameEn: 'Retest',
        desc: 'ICAO英语等级测试复试阶段',
        duration: 60,
        sections: [
          { name: '模拟通话', count: 30 },
          { name: '口语面试', count: 13 }
        ],
        color: '#6495ED',
        gradient: 'linear-gradient(135deg, #6495ED 0%, #87CEEB 100%)'
      }
    ]
  },

  // 开始考试
  onStartExam(e) {
    const { id, name, nameEn, duration } = e.currentTarget.dataset
    
    wx.showModal({
      title: `${name} ${nameEn}`,
      content: `考试时长：${duration}分钟\n\n确定开始考试吗？`,
      confirmText: '开始',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({
            title: '功能开发中',
            icon: 'none',
            duration: 2000
          })
          // 实际应该跳转到考试页面
          // wx.navigateTo({
          //   url: `/pages/exam-detail/exam-detail?examId=${id}&examType=${name}`
          // })
        }
      }
    })
  }
})
