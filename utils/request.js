// utils/request.js
// 网络请求封装

const config = require('./config.js')

// API 基础地址
const BASE_URL = config.apiBaseUrl

/**
 * 获取存储的 token
 */
function getToken() {
  return wx.getStorageSync('token') || ''
}

/**
 * 保存 token
 */
function saveToken(token) {
  wx.setStorageSync('token', token)
}

/**
 * 清除 token
 */
function clearToken() {
  wx.removeStorageSync('token')
}

/**
 * 检查是否已登录
 */
function isLoggedIn() {
  return !!getToken()
}

/**
 * 封装的请求方法
 */
function request(options) {
  return new Promise((resolve, reject) => {
    // 显示加载提示
    if (options.showLoading !== false) {
      wx.showLoading({
        title: options.loadingText || '加载中...',
        mask: true
      })
    }

    // 获取 token
    const token = getToken()
    
    // 构建请求头
    const header = {
      'content-type': 'application/json',
      ...options.header
    }
    
    // 如果有 token，添加到请求头
    if (token) {
      header['Authorization'] = `Bearer ${token}`
    }

    // 完整的 URL
    const url = options.url.startsWith('http') 
      ? options.url 
      : `${BASE_URL}${options.url}`

   

    // 发起请求
    wx.request({
      url: url,
      method: options.method || 'GET',
      data: options.data || {},
      header: header,
      success: (res) => {
        wx.hideLoading()
        
        console.log('响应数据:', res)
        
        // 请求成功
        if (res.statusCode === 200) {
          // 业务逻辑成功 (兼容多种返回格式)
          if (res.data.code === 200 || res.data.success === true) {
            resolve(res.data)
          } else {
            // 业务逻辑失败
            const errorMsg = res.data.message || res.data.msg || '请求失败'
            
            // token 失效，需要重新登录
            if (res.data.code === 401 || res.data.code === 403) {
              handleTokenExpired()
              reject(new Error('登录已过期，请重新登录'))
            } else {
              wx.showToast({
                title: errorMsg,
                icon: 'none',
                duration: 2000
              })
              reject(new Error(errorMsg))
            }
          }
        } else if (res.statusCode === 401) {
          // 未授权，token 失效
          handleTokenExpired()
          reject(new Error('登录已过期，请重新登录'))
        } else {
          // 其他错误
          const errorMsg = `请求失败 (${res.statusCode})`
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          })
          reject(new Error(errorMsg))
        }
      },
      fail: (err) => {
        wx.hideLoading()
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        })
        reject(err)
      }
    })
  })
}

/**
 * 处理 token 过期
 */
function handleTokenExpired() {
  clearToken()
  wx.showModal({
    title: '提示',
    content: '登录已过期，请重新登录',
    showCancel: false,
    success: (res) => {
      if (res.confirm) {
        // 跳转到登录页或个人中心
        wx.switchTab({
          url: '/pages/profile/profile'
        })
      }
    }
  })
}

/**
 * GET 请求
 */
function get(url, data, options = {}) {
  return request({
    url,
    method: 'GET',
    data,
    ...options
  })
}

/**
 * POST 请求
 */
function post(url, data, options = {}) {
  return request({
    url,
    method: 'POST',
    data,
    ...options
  })
}

/**
 * PUT 请求
 */
function put(url, data, options = {}) {
  return request({
    url,
    method: 'PUT',
    data,
    ...options
  })
}

/**
 * DELETE 请求
 */
function del(url, data, options = {}) {
  return request({
    url,
    method: 'DELETE',
    data,
    ...options
  })
}

/**
 * 上传文件
 */
function uploadFile(filePath, options = {}) {
  return new Promise((resolve, reject) => {
    wx.showLoading({
      title: '上传中...',
      mask: true
    })

    const token = getToken()
    const header = {
      ...options.header
    }
    
    if (token) {
      header['Authorization'] = `Bearer ${token}`
    }

    wx.uploadFile({
      url: `${BASE_URL}${options.url}`,
      filePath: filePath,
      name: options.name || 'file',
      formData: options.formData || {},
      header: header,
      success: (res) => {
        wx.hideLoading()
        const data = JSON.parse(res.data)
        if (data.code === 200 || data.success) {
          resolve(data)
        } else {
          wx.showToast({
            title: data.message || '上传失败',
            icon: 'none'
          })
          reject(new Error(data.message || '上传失败'))
        }
      },
      fail: (err) => {
        wx.hideLoading()
        wx.showToast({
          title: '上传失败',
          icon: 'none'
        })
        reject(err)
      }
    })
  })
}

module.exports = {
  request,
  get,
  post,
  put,
  del,
  uploadFile,
  getToken,
  saveToken,
  clearToken,
  isLoggedIn,
  BASE_URL
}

