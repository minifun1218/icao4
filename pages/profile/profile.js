// pages/profile/profile.js
const auth = require('../../utils/auth.js')
const request = require('../../utils/request.js')
const api = require('../../utils/api.js')

const defaultAvatarUrl = 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0'

Page({
  data: {
    userInfo: {
      avatarUrl: defaultAvatarUrl,
      nickName: '点击登录',
      level: 'ICAO 4级',
      studyDays: 0,
      points: 0
    },
    hasUserInfo: false,
    isLoggedIn: false,
    canIUseGetUserProfile: wx.canIUse('getUserProfile'),
    canIUseNicknameComp: wx.canIUse('input.type.nickname'),
    
    menuList: [
      {
        id: 1,
        title: '学习数据',
        items: [
          { id: 11, name: '我的课程', color: '#1E90FF' },
          { id: 12, name: '学习记录', color: '#1E90FF' },
          { id: 13, name: '错题本', color: '#1E90FF' },
          { id: 14, name: '收藏夹', color: '#1E90FF' }
        ]
      },
      {
        id: 2,
        title: '考试相关',
        items: [
          { id: 21, name: '证书管理', color: '#52c41a' },
          { id: 22, name: '考试记录', color: '#52c41a' },
          { id: 23, name: '成绩分析', color: '#52c41a' }
        ]
      },
      {
        id: 3,
        title: '系统设置',
        items: [
          { id: 31, name: '账号设置', color: '#999' },
          { id: 32, name: '消息通知', color: '#999' },
          { id: 33, name: '帮助中心', color: '#999' },
          { id: 34, name: '关于我们', color: '#999' }
        ]
      }
    ]
  },

  onLoad() {
    this.checkLoginStatus()
  },

  onShow() {
    // 每次显示页面时检查登录状态
    this.checkLoginStatus()
  },

  // 检查登录状态
  checkLoginStatus() {
    const isLoggedIn = auth.checkLoginStatus()
    this.setData({
      isLoggedIn: isLoggedIn
    })

    if (isLoggedIn) {
      this.loadUserInfo()
      this.loadUserStats()
    } else {
      // 未登录，显示默认信息
      this.setData({
        hasUserInfo: false,
        userInfo: {
          avatarUrl: defaultAvatarUrl,
          nickName: '点击登录',
          level: 'ICAO 4级',
          studyDays: 0,
          points: 0
        }
      })
    }
  },

  // 加载用户信息
  loadUserInfo() {
    // 先从本地读取
    const localUserInfo = wx.getStorageSync('userInfo')
    if (localUserInfo) {
      this.setData({
        userInfo: {
          ...this.data.userInfo,
          avatarUrl: localUserInfo.avatarUrl || this.data.userInfo.avatarUrl,
          nickName: localUserInfo.nickName || this.data.userInfo.nickName,
          level: localUserInfo.level || this.data.userInfo.level,
          phoneNumber: localUserInfo.phoneNumber
        },
        hasUserInfo: true
      })
    }

    // 从服务器获取最新信息
    api.getUserInfo()
      .then(res => {
        console.log('获取用户信息响应:', res)
        // 兼容不同的返回格式
        const userData = res.data || res
        
        if (userData) {
          // 构建用户信息对象
          const userInfo = {
            id: userData.id,
            openid: userData.openid,
            nickName: userData.username || userData.nickName || '微信用户',
            avatarUrl: userData.avatar_url || userData.avatar || this.data.userInfo.avatarUrl,
            phoneNumber: userData.phone || userData.phoneNumber,
            gender: userData.gender,
            level: userData.level || 'ICAO 4级',
            location: userData.location,
            birthday: userData.birthday,
            status: userData.status,
            joinDate: userData.join_date || userData.joinDate,
            createdAt: userData.created_at || userData.createdAt,
            updatedAt: userData.updated_at || userData.updatedAt
          }
          
          this.setData({
            userInfo: {
              ...this.data.userInfo,
              ...userInfo
            },
            hasUserInfo: true
          })
          
          // 保存到本地
          wx.setStorageSync('userInfo', userInfo)
        }
      })
      .catch(err => {
        console.error('获取用户信息失败', err)
      })
  },

  // 加载用户统计数据
  loadUserStats() {
    api.getUserStats()
      .then(res => {
        console.log('获取用户统计响应:', res)
        // 兼容不同的返回格式
        const statsData = res.data || res
        
        if (statsData) {
          this.setData({
            'userInfo.studyDays': statsData.studyDays || statsData.study_days || 0,
            'userInfo.points': statsData.points || 0
          })
        }
      })
      .catch(err => {
        console.error('获取用户统计失败', err)
        // 统计接口失败不影响主流程，保持默认值
      })
  },

  // 选择头像
  onChooseAvatar(e) {
    const { avatarUrl } = e.detail
    this.setData({
      'userInfo.avatarUrl': avatarUrl,
      hasUserInfo: true
    })
    this.saveUserInfo()
  },

  // 输入昵称
  onInputChange(e) {
    const nickName = e.detail.value
    this.setData({
      'userInfo.nickName': nickName
    })
  },

  // 保存用户信息
  saveUserInfo() {
    wx.setStorageSync('userInfo', this.data.userInfo)
  },

  // 点击登录按钮
  onClickLogin() {
    if (this.data.isLoggedIn) {
      // 已登录，查看资料
      this.onViewProfile()
      return
    }

    // 未登录，先进行微信登录
    wx.showLoading({
      title: '登录中...',
      mask: true
    })

    auth.wxLogin()
      .then(result => {
        wx.hideLoading()
        console.log('登录成功，返回结果:', result)
        
        // 更新登录状态
        this.setData({
          isLoggedIn: true
        })
        
        // 如果返回了用户信息，直接显示
        if (result.userInfo) {
          this.setData({
            userInfo: {
              ...this.data.userInfo,
              avatarUrl: result.userInfo.avatarUrl,
              nickName: result.userInfo.nickName,
              level: result.userInfo.level || 'ICAO 4级'
            },
            hasUserInfo: true
          })
          
          wx.showToast({
            title: '登录成功',
            icon: 'success'
          })
          
          // 刷新统计数据
          this.loadUserStats()
        } else {
          // 没有用户详细信息，可以尝试获取
          this.loadUserInfo()
        }
      })
      .catch(err => {
        wx.hideLoading()
        console.error('登录失败:', err)
        wx.showModal({
          title: '登录失败',
          content: err.message || '请稍后重试',
          showCancel: false
        })
      })
  },

  // 获取用户信息
  getUserProfile() {
    return auth.getUserProfile()
      .then(userInfo => {
        this.setData({
          userInfo: {
            ...this.data.userInfo,
            avatarUrl: userInfo.avatarUrl,
            nickName: userInfo.nickName
          },
          hasUserInfo: true
        })
        
        wx.showToast({
          title: '登录成功',
          icon: 'success'
        })
        
        // 刷新数据
        this.loadUserInfo()
        this.loadUserStats()
      })
      .catch(err => {
        console.error('获取用户信息失败', err)
        // 即使不授权用户信息，也已经完成登录
        this.setData({
          isLoggedIn: true
        })
      })
  },

  // 退出登录
  onLogout() {
    auth.logout()
      .then(() => {
        this.setData({
          isLoggedIn: false,
          hasUserInfo: false,
          userInfo: {
            avatarUrl: defaultAvatarUrl,
            nickName: '点击登录',
            level: 'ICAO 4级',
            studyDays: 0,
            points: 0
          }
        })
      })
      .catch(err => {
        console.log('取消退出')
      })
  },

  // 菜单项点击
  onMenuItemTap(e) {
    const { id, name } = e.currentTarget.dataset
    
    // 部分功能需要登录
    const needLoginIds = [11, 12, 13, 14, 21, 22, 23, 31, 32]
    if (needLoginIds.includes(id) && !this.data.isLoggedIn) {
      wx.showModal({
        title: '提示',
        content: '该功能需要登录后使用',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) {
            this.onClickLogin()
          }
        }
      })
      return
    }
    
    switch(id) {
      case 11: // 我的课程
      case 12: // 学习记录
      case 13: // 错题本
      case 14: // 收藏夹
      case 21: // 证书管理
      case 22: // 考试记录
      case 23: // 成绩分析
      case 31: // 账号设置
      case 32: // 消息通知
        wx.showToast({
          title: `${name}功能开发中`,
          icon: 'none'
        })
        break
      case 33: // 帮助中心
        this.showHelpCenter()
        break
      case 34: // 关于我们
        this.showAbout()
        break
    }
  },

  // 显示帮助中心
  showHelpCenter() {
    wx.showModal({
      title: '帮助中心',
      content: '如有问题请联系客服\n客服电话：400-123-4567\n工作时间：9:00-18:00',
      showCancel: false
    })
  },

  // 显示关于我们
  showAbout() {
    wx.showModal({
      title: '关于我们',
      content: 'ICAO4在线考试系统\n版本：v1.0.0\n\n专业的航空英语培训平台\n助力您顺利通过ICAO考试',
      showCancel: false
    })
  },

  // 查看个人资料
  onViewProfile() {
    if (!this.data.isLoggedIn) {
      this.onClickLogin()
      return
    }
    
    if (!this.data.hasUserInfo) {
      this.getUserProfile()
      return
    }
    
    wx.showToast({
      title: '查看个人资料',
      icon: 'none'
    })
  }
})
