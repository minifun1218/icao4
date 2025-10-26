// utils/auth.js
// 登录认证相关功能

const request = require('./request.js')

/**
 * 微信登录
 * @returns {Promise}
 */
function wxLogin() {
  return new Promise((resolve, reject) => {
    // 1. 调用 wx.login 获取 code
    wx.login({
      success: (loginRes) => {
        console.log('获取到微信code:', loginRes.code)
        
        if (loginRes.code) {
          // 2. 将 code 发送到后端服务器
          loginToServer(loginRes.code)
            .then(result => {
              console.log('后端登录响应:', result)
              
              // 3. 处理返回数据（适配后端格式）
              // 后端返回格式: { code: 200, message: "登录成功", data: { access_token, refresh_token, user } }
              const responseData = result.data || result
              
              // 获取 token (后端返回的是 access_token)
              const token = responseData.access_token || responseData.token
              
              if (!token) {
                reject(new Error('登录失败：未获取到token'))
                return
              }
              
              // 保存 access_token
              request.saveToken(token)
              console.log('Token已保存:', token)
              
              // 保存 refresh_token (如果有)
              if (responseData.refresh_token) {
                wx.setStorageSync('refresh_token', responseData.refresh_token)
                console.log('Refresh Token已保存')
              }
              
              // 处理用户信息 (后端返回的是 user 字段)
              const rawUserInfo = responseData.user || responseData.userInfo
              
              if (rawUserInfo) {
                // 获取头像URL，优先使用 avatar_url，其次 avatar
                const avatarUrl = rawUserInfo.avatar_url || rawUserInfo.avatar || 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0'
                
                // 将后端用户信息格式化为前端需要的格式
                const userInfo = {
                  id: rawUserInfo.id,
                  openid: rawUserInfo.openid,
                  nickName: rawUserInfo.username || rawUserInfo.nickName || '微信用户',
                  avatarUrl: avatarUrl,
                  phoneNumber: rawUserInfo.phone || rawUserInfo.phoneNumber,
                  gender: rawUserInfo.gender,
                  level: rawUserInfo.level || 'ICAO 4级',
                  location: rawUserInfo.location,
                  birthday: rawUserInfo.birthday,
                  status: rawUserInfo.status,
                  joinDate: rawUserInfo.join_date || rawUserInfo.joinDate,
                  createdAt: rawUserInfo.created_at || rawUserInfo.createdAt,
                  updatedAt: rawUserInfo.updated_at || rawUserInfo.updatedAt
                }
                
                wx.setStorageSync('userInfo', userInfo)
                console.log('用户信息已保存:', userInfo)
                
                resolve({
                  token: token,
                  userInfo: userInfo
                })
              } else {
                // 没有用户信息也算登录成功
                resolve({
                  token: token,
                  userInfo: null
                })
              }
            })
            .catch(err => {
              console.error('登录失败:', err)
              reject(err)
            })
        } else {
          reject(new Error('获取微信登录code失败'))
        }
      },
      fail: (err) => {
        reject(err)
      }
    })
  })
}

/**
 * 向后端服务器发送登录请求
 * @param {string} code - 微信登录code
 * @returns {Promise}
 */
function loginToServer(code) {
  console.log('向服务器发送登录请求, code:', code)
  
  const postData = {
    code: code,
    appType: 'miniprogram'
  }
  
  return request.post('/auth/wxlogin/', postData, {
    showLoading: true,
    loadingText: '登录中...'
  })
}

/**
 * 获取用户信息（需要用户授权）
 * @returns {Promise}
 */
function getUserProfile() {
  return new Promise((resolve, reject) => {
    wx.getUserProfile({
      desc: '用于完善用户资料',
      success: (res) => {
        console.log('获取用户信息成功', res.userInfo)
        
        // 将用户信息发送到后端
        updateUserInfo(res.userInfo)
          .then(result => {
            // 保存到本地
            wx.setStorageSync('userInfo', result.userInfo || res.userInfo)
            resolve(result.userInfo || res.userInfo)
          })
          .catch(err => {
            // 即使上传失败，也保存到本地
            wx.setStorageSync('userInfo', res.userInfo)
            resolve(res.userInfo)
          })
      },
      fail: (err) => {
        console.error('获取用户信息失败', err)
        reject(err)
      }
    })
  })
}

/**
 * 更新用户信息到服务器
 * @param {object} userInfo - 用户信息
 * @returns {Promise}
 */
function updateUserInfo(userInfo) {
  return request.post('/user/update', {
    username: userInfo.nickName,      // 映射为后端字段
    avatar: userInfo.avatarUrl,       // 映射为后端字段
    gender: userInfo.gender,
    country: userInfo.country,
    province: userInfo.province,
    city: userInfo.city
  }, {
    showLoading: false
  })
}

/**
 * 检查登录状态
 * @returns {boolean}
 */
function checkLoginStatus() {
  return request.isLoggedIn()
}

/**
 * 退出登录
 */
function logout() {
  return new Promise((resolve, reject) => {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 调用后端退出接口（可选）
          request.post('/auth/logout', {}, {
            showLoading: false
          }).finally(() => {
            // 清除本地数据
            request.clearToken()
            wx.removeStorageSync('userInfo')
            
            wx.showToast({
              title: '已退出登录',
              icon: 'success'
            })
            
            resolve()
          })
        } else {
          reject(new Error('用户取消'))
        }
      }
    })
  })
}

/**
 * 刷新 token
 * @returns {Promise}
 */
function refreshToken() {
  const oldToken = request.getToken()
  return request.post('/auth/refresh', {
    token: oldToken
  }, {
    showLoading: false
  }).then(result => {
    if (result.token) {
      request.saveToken(result.token)
      return result.token
    }
  })
}

/**
 * 获取手机号（需要按钮授权）
 * @param {object} e - 事件对象
 * @returns {Promise}
 */
function getPhoneNumber(e) {
  return new Promise((resolve, reject) => {
    if (e.detail.errMsg === 'getPhoneNumber:ok') {
      // 将加密数据发送到后端解密
      request.post('/auth/phone', {
        encryptedData: e.detail.encryptedData,
        iv: e.detail.iv
      }).then(result => {
        if (result.phoneNumber) {
          // 更新本地用户信息
          const userInfo = wx.getStorageSync('userInfo') || {}
          userInfo.phoneNumber = result.phoneNumber
          wx.setStorageSync('userInfo', userInfo)
          resolve(result.phoneNumber)
        } else {
          reject(new Error('获取手机号失败'))
        }
      }).catch(reject)
    } else {
      reject(new Error('用户拒绝授权'))
    }
  })
}

module.exports = {
  wxLogin,
  getUserProfile,
  updateUserInfo,
  checkLoginStatus,
  logout,
  refreshToken,
  getPhoneNumber
}

