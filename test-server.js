/**
 * ICAO4 测试后端服务器
 * 用于快速测试前端登录功能
 * 
 * 使用方法：
 * 1. 安装依赖: npm install express cors body-parser jsonwebtoken axios
 * 2. 运行: node test-server.js
 * 3. 服务器将在 http://127.0.0.1:8000 启动
 */

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const axios = require('axios');

const app = express();
const PORT = 8000;

// 中间件
app.use(cors()); // 允许跨域
app.use(bodyParser.json()); // 解析 JSON

// 日志中间件
app.use((req, res, next) => {
  console.log('\n=== 收到请求 ===');
  console.log('时间:', new Date().toLocaleString());
  console.log('方法:', req.method);
  console.log('路径:', req.path);
  console.log('请求头:', req.headers);
  console.log('请求体:', req.body);
  next();
});

// ==================== 配置 ====================
// ⚠️ 请修改为你的微信小程序配置
const WX_CONFIG = {
  appid: 'your_appid',        // 你的小程序 AppID
  secret: 'your_app_secret'   // 你的小程序 AppSecret
};

const JWT_SECRET = 'your_jwt_secret_key_change_this'; // JWT 密钥

// ==================== 微信登录接口 ====================
app.post('/api/auth/wxlogin', async (req, res) => {
  try {
    console.log('\n【微信登录】开始处理...');
    
    const { code, appType } = req.body;
    
    // 1. 验证参数
    if (!code) {
      console.log('❌ 错误: 缺少 code 参数');
      return res.json({
        code: 400,
        success: false,
        message: '缺少必要参数: code'
      });
    }
    
    console.log('✓ 收到 code:', code);
    console.log('✓ 应用类型:', appType);
    
    // 2. 向微信服务器换取 openid 和 session_key
    console.log('\n正在向微信服务器请求 session...');
    const wxUrl = 'https://api.weixin.qq.com/sns/jscode2session';
    const wxParams = {
      appid: WX_CONFIG.appid,
      secret: WX_CONFIG.secret,
      js_code: code,
      grant_type: 'authorization_code'
    };
    
    console.log('请求参数:', { ...wxParams, secret: '***' });
    
    let wxResponse;
    try {
      wxResponse = await axios.get(wxUrl, { params: wxParams });
      console.log('微信服务器响应:', wxResponse.data);
    } catch (wxError) {
      console.error('❌ 请求微信服务器失败:', wxError.message);
      return res.json({
        code: 500,
        success: false,
        message: '请求微信服务器失败: ' + wxError.message
      });
    }
    
    // 3. 检查微信返回的数据
    const { openid, session_key, errcode, errmsg } = wxResponse.data;
    
    if (errcode) {
      console.error('❌ 微信返回错误:', errcode, errmsg);
      return res.json({
        code: 500,
        success: false,
        message: `微信登录失败: ${errmsg} (${errcode})`
      });
    }
    
    if (!openid) {
      console.error('❌ 未获取到 openid');
      return res.json({
        code: 500,
        success: false,
        message: '未获取到 openid'
      });
    }
    
    console.log('✓ 获取到 openid:', openid);
    console.log('✓ 获取到 session_key:', session_key ? '***' : '无');
    
    // 4. 查询或创建用户（这里用模拟数据）
    const userId = Math.floor(Math.random() * 10000); // 模拟用户ID
    const userInfo = {
      id: userId,
      openid: openid,
      nickName: '微信用户',
      avatarUrl: 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0',
      level: 'ICAO 4级',
      studyDays: 0,
      points: 0,
      createTime: new Date().toISOString()
    };
    
    console.log('✓ 用户信息:', userInfo);
    
    // 5. 生成 JWT token
    const token = jwt.sign(
      { 
        userId: userInfo.id,
        openid: openid
      },
      JWT_SECRET,
      { expiresIn: '7d' } // 7天过期
    );
    
    console.log('✓ 生成 token:', token);
    
    // 6. 返回结果
    console.log('\n✅ 登录成功！');
    res.json({
      code: 200,
      success: true,
      message: '登录成功',
      data: {
        token: token,
        userInfo: userInfo
      }
    });
    
  } catch (error) {
    console.error('❌ 服务器错误:', error);
    res.json({
      code: 500,
      success: false,
      message: '服务器内部错误: ' + error.message
    });
  }
});

// ==================== Token 验证中间件 ====================
function verifyToken(req, res, next) {
  const authorization = req.headers.authorization;
  
  if (!authorization) {
    return res.json({
      code: 401,
      success: false,
      message: '未提供token'
    });
  }
  
  const token = authorization.replace('Bearer ', '');
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    req.openid = decoded.openid;
    next();
  } catch (error) {
    return res.json({
      code: 401,
      success: false,
      message: 'Token无效或已过期'
    });
  }
}

// ==================== 其他接口示例 ====================

// 获取用户信息
app.get('/api/user/info', verifyToken, (req, res) => {
  console.log('\n【获取用户信息】userId:', req.userId);
  res.json({
    code: 200,
    success: true,
    data: {
      id: req.userId,
      openid: req.openid,
      nickName: '测试用户',
      avatarUrl: 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0',
      level: 'ICAO 4级',
      phoneNumber: '13800138000'
    }
  });
});

// 获取用户统计
app.get('/api/user/stats', verifyToken, (req, res) => {
  console.log('\n【获取用户统计】userId:', req.userId);
  res.json({
    code: 200,
    success: true,
    data: {
      studyDays: 15,
      points: 1580,
      totalQuestions: 1200,
      completedQuestions: 360,
      correctRate: 85
    }
  });
});

// 更新用户信息
app.post('/api/user/update', verifyToken, (req, res) => {
  console.log('\n【更新用户信息】userId:', req.userId);
  console.log('更新数据:', req.body);
  res.json({
    code: 200,
    success: true,
    message: '更新成功',
    data: {
      userInfo: req.body
    }
  });
});

// 退出登录
app.post('/api/auth/logout', verifyToken, (req, res) => {
  console.log('\n【退出登录】userId:', req.userId);
  res.json({
    code: 200,
    success: true,
    message: '退出成功'
  });
});

// ==================== 轮播图接口 ====================
app.get('/api/banner/list', (req, res) => {
  console.log('\n【获取轮播图】');
  res.json({
    code: 200,
    success: true,
    data: [
      {
        id: 1,
        image: 'https://via.placeholder.com/750x300/1E90FF/FFFFFF?text=ICAO4在线考试系统',
        title: 'ICAO4在线考试系统',
        link: '',
        sort: 1,
        status: 1
      },
      {
        id: 2,
        image: 'https://via.placeholder.com/750x300/4169E1/FFFFFF?text=专业航空英语培训',
        title: '专业航空英语培训',
        link: '',
        sort: 2,
        status: 1
      },
      {
        id: 3,
        image: 'https://via.placeholder.com/750x300/00BFFF/FFFFFF?text=在线模拟考试',
        title: '在线模拟考试',
        link: '',
        sort: 3,
        status: 1
      }
    ]
  });
});

// 获取公告列表
app.get('/api/notice/list', (req, res) => {
  console.log('\n【获取公告列表】');
  const { page = 1, pageSize = 10 } = req.query;
  res.json({
    code: 200,
    success: true,
    data: {
      list: [
        {
          id: 1,
          title: '系统更新通知',
          content: '新增ICAO4最新题库，包含500+专业题目',
          time: '2025-10-22',
          status: 1
        },
        {
          id: 2,
          title: '考试技巧分享',
          content: '如何提高听力理解能力：多听、多练、多总结',
          time: '2025-10-21',
          status: 1
        },
        {
          id: 3,
          title: '新功能上线',
          content: '口语能力面试功能正式上线，欢迎体验',
          time: '2025-10-20',
          status: 1
        }
      ],
      total: 3,
      page: parseInt(page),
      pageSize: parseInt(pageSize)
    }
  });
});

// ==================== 媒体资源管理接口 ====================

// 获取媒体资源列表
app.get('/api/media/list', verifyToken, (req, res) => {
  console.log('\n【获取媒体资源列表】userId:', req.userId);
  const { page = 1, pageSize = 20, type = '' } = req.query;
  
  // 模拟媒体资源数据
  const mediaList = [
    {
      id: 1,
      type: 'audio',
      name: '听力理解-对话1.mp3',
      url: 'https://example.com/audio/listening_1.mp3',
      duration: 45, // 音频时长（秒）
      size: 2048576, // 文件大小（字节）
      category: '听力理解',
      uploadTime: '2025-10-20 10:30:00',
      status: 1
    },
    {
      id: 2,
      type: 'audio',
      name: '听力理解-对话2.mp3',
      url: 'https://example.com/audio/listening_2.mp3',
      duration: 38,
      size: 1835008,
      category: '听力理解',
      uploadTime: '2025-10-20 11:15:00',
      status: 1
    },
    {
      id: 3,
      type: 'audio',
      name: '复述训练-文本1.mp3',
      url: 'https://example.com/audio/retelling_1.mp3',
      duration: 52,
      size: 2516582,
      category: '复述训练',
      uploadTime: '2025-10-20 14:20:00',
      status: 1
    },
    {
      id: 4,
      type: 'audio',
      name: '面试对话-场景1.mp3',
      url: 'https://example.com/audio/interview_1.mp3',
      duration: 120,
      size: 5242880,
      category: '口语面试',
      uploadTime: '2025-10-21 09:00:00',
      status: 1
    },
    {
      id: 5,
      type: 'audio',
      name: '听力理解-对话3.mp3',
      url: 'https://example.com/audio/listening_3.mp3',
      duration: 42,
      size: 2097152,
      category: '听力理解',
      uploadTime: '2025-10-21 15:30:00',
      status: 1
    }
  ];
  
  // 根据类型筛选
  const filteredList = type ? mediaList.filter(item => item.type === type) : mediaList;
  
  res.json({
    code: 200,
    success: true,
    data: {
      list: filteredList,
      total: filteredList.length,
      page: parseInt(page),
      pageSize: parseInt(pageSize)
    }
  });
});

// 上传媒体资源
app.post('/api/media/upload', verifyToken, (req, res) => {
  console.log('\n【上传媒体资源】userId:', req.userId);
  const { name, type, url, duration, size, category } = req.body;
  
  // 模拟上传成功
  res.json({
    code: 200,
    success: true,
    message: '上传成功',
    data: {
      id: Math.floor(Math.random() * 10000),
      name,
      type,
      url,
      duration, // 音频时长
      size,
      category,
      uploadTime: new Date().toISOString(),
      status: 1
    }
  });
});

// 更新媒体资源
app.put('/api/media/update/:id', verifyToken, (req, res) => {
  console.log('\n【更新媒体资源】mediaId:', req.params.id);
  const { name, duration, category } = req.body;
  
  res.json({
    code: 200,
    success: true,
    message: '更新成功',
    data: {
      id: req.params.id,
      name,
      duration,
      category,
      updateTime: new Date().toISOString()
    }
  });
});

// 删除媒体资源
app.delete('/api/media/delete/:id', verifyToken, (req, res) => {
  console.log('\n【删除媒体资源】mediaId:', req.params.id);
  
  res.json({
    code: 200,
    success: true,
    message: '删除成功'
  });
});

// 获取媒体资源详情（包含时长信息）
app.get('/api/media/detail/:id', verifyToken, (req, res) => {
  console.log('\n【获取媒体资源详情】mediaId:', req.params.id);
  
  res.json({
    code: 200,
    success: true,
    data: {
      id: req.params.id,
      type: 'audio',
      name: '听力理解-对话1.mp3',
      url: 'https://example.com/audio/listening_1.mp3',
      duration: 45, // 音频时长（秒）
      durationFormatted: '00:45', // 格式化的时长
      size: 2048576,
      sizeFormatted: '2.0 MB',
      category: '听力理解',
      uploadTime: '2025-10-20 10:30:00',
      status: 1,
      usageCount: 150, // 使用次数
      description: '听力理解训练音频'
    }
  });
});

// 批量获取音频时长
app.post('/api/media/durations', verifyToken, (req, res) => {
  console.log('\n【批量获取音频时长】');
  const { ids } = req.body;
  
  // 模拟返回音频时长数据
  const durations = ids.map(id => ({
    id,
    duration: Math.floor(Math.random() * 120) + 30 // 随机30-150秒
  }));
  
  res.json({
    code: 200,
    success: true,
    data: durations
  });
});

// ==================== 听力理解训练接口 ====================

// 获取听力理解统计信息
app.get('/api/mcq/stats', verifyToken, (req, res) => {
  console.log('\n【获取听力理解统计】userId:', req.userId);
  res.json({
    code: 200,
    success: true,
    data: {
      total: 100,           // 题库总数
      completed: 25,        // 已完成题目数
      average_score: 78     // 平均分数
    }
  });
});

// 获取所有听力理解模块列表（新接口）
app.get('/api/mcq/questions/all/', verifyToken, (req, res) => {
  console.log('\n【获取所有听力理解模块】userId:', req.userId);
  
  const modules = [
    {
      id: 1,
      title: '听力mcq1',
      display_order: 0,
      question_count: 15,
      answered_count: 15,
      correct_count: 12,
      progress: 1.0,
      accuracy: 80,
      duration: 450,
      score: 80
    },
    {
      id: 2,
      title: '听力mcq2',
      display_order: 1,
      question_count: 12,
      answered_count: 8,
      correct_count: 6,
      progress: 0.67,
      accuracy: 75,
      duration: 240,
      score: 75
    },
    {
      id: 3,
      title: '听力mcq3',
      display_order: 2,
      question_count: 10,
      answered_count: 0,
      correct_count: 0,
      progress: 0.0,
      accuracy: 0,
      duration: null,
      score: null
    }
  ];
  
  res.json({
    code: 200,
    message: '查询成功',
    data: {
      is_authenticated: true,
      modules: modules,
      total_modules: modules.length,
      total_questions: 37,
      total_answered: 23,
      total_correct: 18,
      overall_progress: 0.62,
      overall_accuracy: 78
    }
  });
});

// 获取听力理解题目列表（材料+题目格式）
app.get('/api/mcq/questions', verifyToken, (req, res) => {
  console.log('\n【获取听力理解题目】userId:', req.userId);
  const { mode = 'list', count = 0 } = req.query;
  
  // 模拟材料数据（符合后台返回格式）
  const allMaterials = [
    {
      id: 1,
      title: '材料1 - 起飞许可',
      description: '',
      audio_url: '/upload/audio/material_1.mp3',
      difficulty: 'medium',
      question_count: 1,
      display_order: 0,
      is_completed: true,
      completion_rate: 100,
      score: 100,
      questions: [
        {
          id: 1,
          text_stem: '',
          audio_url: '/upload/audio/question_1.mp3',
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
      title: '材料2 - 跑道信息',
      description: '',
      audio_url: '/upload/audio/material_2.mp3',
      difficulty: 'medium',
      question_count: 1,
      display_order: 0,
      is_completed: true,
      completion_rate: 100,
      score: 80,
      questions: [
        {
          id: 2,
          text_stem: '',
          audio_url: '/upload/audio/question_2.mp3',
          choices: [
            { id: 5, label: 'A', content: 'Visibility is low.', is_correct: false },
            { id: 6, label: 'B', content: 'Runway 36L is not available.', is_correct: false },
            { id: 7, label: 'C', content: 'Emergency traffic is on the ground.', is_correct: true },
            { id: 8, label: 'D', content: 'Airport is not in sight.', is_correct: false }
          ]
        }
      ]
    },
    {
      id: 3,
      title: '材料3 - 综合通信',
      description: '',
      audio_url: '/upload/audio/material_3.mp3',
      difficulty: 'medium',
      question_count: 2,
      display_order: 0,
      is_completed: false,
      completion_rate: 0,
      score: 0,
      questions: [
        {
          id: 3,
          text_stem: '',
          audio_url: '/upload/audio/question_3.mp3',
          choices: [
            { id: 9, label: 'A', content: 'Port engine flamed out.', is_correct: false },
            { id: 10, label: 'B', content: 'Port engine overheat.', is_correct: true },
            { id: 11, label: 'C', content: 'Starboard engine ingestion.', is_correct: false },
            { id: 12, label: 'D', content: 'Starboard engine failure.', is_correct: false }
          ]
        },
        {
          id: 4,
          text_stem: '',
          audio_url: '/upload/audio/question_4.mp3',
          choices: [
            { id: 13, label: 'A', content: 'Climb to 5100m.', is_correct: false },
            { id: 14, label: 'B', content: 'Descend to 2400m.', is_correct: true },
            { id: 15, label: 'C', content: 'Maintain current altitude.', is_correct: false },
            { id: 16, label: 'D', content: 'Request altitude change.', is_correct: false }
          ]
        }
      ]
    },
    {
      id: 4,
      title: '材料4 - 紧急情况处理',
      description: '',
      audio_url: '/upload/audio/material_4.mp3',
      difficulty: 'hard',
      question_count: 2,
      display_order: 0,
      is_completed: false,
      completion_rate: 0,
      score: 0,
      questions: [
        {
          id: 5,
          text_stem: '',
          audio_url: '/upload/audio/question_5.mp3',
          choices: [
            { id: 17, label: 'A', content: 'Engine failure.', is_correct: true },
            { id: 18, label: 'B', content: 'Fuel leak.', is_correct: false },
            { id: 19, label: 'C', content: 'Hydraulic problem.', is_correct: false },
            { id: 20, label: 'D', content: 'Landing gear issue.', is_correct: false }
          ]
        },
        {
          id: 6,
          text_stem: '',
          audio_url: '/upload/audio/question_6.mp3',
          choices: [
            { id: 21, label: 'A', content: 'Return to airport.', is_correct: true },
            { id: 22, label: 'B', content: 'Continue flight.', is_correct: false },
            { id: 23, label: 'C', content: 'Divert to alternate.', is_correct: false },
            { id: 24, label: 'D', content: 'Hold at current position.', is_correct: false }
          ]
        }
      ]
    },
    {
      id: 5,
      title: '材料5 - 天气通报',
      description: '',
      audio_url: '/upload/audio/material_5.mp3',
      difficulty: 'easy',
      question_count: 1,
      display_order: 0,
      is_completed: true,
      completion_rate: 100,
      score: 75,
      questions: [
        {
          id: 7,
          text_stem: '',
          audio_url: '/upload/audio/question_7.mp3',
          choices: [
            { id: 25, label: 'A', content: 'Good visibility.', is_correct: false },
            { id: 26, label: 'B', content: 'Low visibility due to fog.', is_correct: true },
            { id: 27, label: 'C', content: 'Heavy rain.', is_correct: false },
            { id: 28, label: 'D', content: 'Strong wind.', is_correct: false }
          ]
        }
      ]
    }
  ];
  
  // 根据mode返回不同的数据
  if (mode === 'list') {
    // 返回材料列表（仅包含统计信息，不包含题目详情）
    const materialsList = allMaterials.map(m => ({
      id: m.id,
      title: m.title,
      description: m.description,
      question_count: m.question_count,
      difficulty: m.difficulty,
      is_completed: m.is_completed,
      completion_rate: m.completion_rate,
      score: m.score,
      display_order: m.display_order
    }));
    
    let totalQuestions = 0;
    allMaterials.forEach(m => {
      totalQuestions += m.question_count;
    });
    
    res.json({
      code: 200,
      message: '查询成功',
      success: true,
      data: {
        materials: materialsList,
        materials_count: materialsList.length,
        total_questions: totalQuestions
      }
    });
  } else if (mode === 'material') {
    // 返回单个材料的详细题目
    const materialId = parseInt(count) || parseInt(req.query.materialId);
    const material = allMaterials.find(m => m.id === materialId);
    
    if (!material) {
      res.status(404).json({
        code: 404,
        message: '材料不存在',
        success: false
      });
      return;
    }
    
    res.json({
      code: 200,
      message: '查询成功',
      success: true,
      data: {
        material: material
      }
    });
  } else {
    // 默认返回所有材料（兼容旧版本）
    let totalQuestions = 0;
    allMaterials.forEach(m => {
      totalQuestions += m.questions.length;
    });
    
    res.json({
      code: 200,
      message: '查询成功',
      success: true,
      data: {
        mode: mode,
        materials_count: allMaterials.length,
        total_questions: totalQuestions,
        materials: allMaterials,
        independent_questions: []
      }
    });
  }
});

// 提交听力理解答案（单个材料）
app.post('/api/mcq/submit', verifyToken, (req, res) => {
  console.log('\n【提交听力理解答案】userId:', req.userId);
  const { materialId, answers } = req.body;
  
  console.log('材料ID:', materialId);
  console.log('答题记录:', answers);
  
  // 计算正确数量
  let correctCount = 0;
  if (answers && Array.isArray(answers)) {
    answers.forEach(answer => {
      if (answer.isCorrect) {
        correctCount++;
      }
    });
  }
  
  res.json({
    code: 200,
    success: true,
    message: '提交成功',
    data: {
      materialId: materialId,
      answeredCount: answers ? answers.length : 0,
      correctCount: correctCount,
      savedAt: new Date().toISOString()
    }
  });
});

// ==================== 健康检查 ====================
app.get('/api/health', (req, res) => {
  res.json({
    code: 200,
    success: true,
    message: 'Server is running',
    time: new Date().toISOString()
  });
});

// ==================== 错误处理 ====================
app.use((req, res) => {
  console.log('\n❌ 404 - 路由不存在:', req.path);
  res.status(404).json({
    code: 404,
    success: false,
    message: '接口不存在: ' + req.path
  });
});

// ==================== 启动服务器 ====================
app.listen(PORT, () => {
  console.log('\n╔════════════════════════════════════════╗');
  console.log('║   ICAO4 测试服务器启动成功！          ║');
  console.log('╚════════════════════════════════════════╝');
  console.log(`\n📡 服务器地址: http://127.0.0.1:${PORT}`);
  console.log(`🔗 健康检查: http://127.0.0.1:${PORT}/api/health`);
  console.log(`🔐 登录接口: http://127.0.0.1:${PORT}/api/auth/wxlogin`);
  console.log(`📁 媒体管理: http://127.0.0.1:${PORT}/api/media/list`);
  console.log('\n📺 后台管理页面:');
  console.log(`   打开 admin-media.html 即可访问媒体资源管理页面`);
  console.log('\n⚠️  注意: 请先修改微信小程序配置:');
  console.log('   - appid: 在微信公众平台获取');
  console.log('   - secret: 在微信公众平台获取');
  console.log('\n📝 日志将显示在下方...\n');
});

