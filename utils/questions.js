// utils/questions.js
// 题库数据（示例数据）

/**
 * 听力理解题目
 */
const listeningQuestions = [
  {
    id: 1,
    type: 'listening',
    category: '听力理解',
    question: '请听音频并选择正确答案：飞行员报告的高度是多少？',
    audioUrl: 'https://example.com/audio1.mp3',
    options: ['FL350', 'FL250', 'FL150', 'FL050'],
    answer: 0,
    explanation: '飞行员清楚地报告了 Flight Level 350'
  },
  {
    id: 2,
    type: 'listening',
    category: '听力理解',
    question: '管制员指示飞行员做什么？',
    audioUrl: 'https://example.com/audio2.mp3',
    options: ['左转heading 090', '右转heading 270', '保持当前航向', '下降高度'],
    answer: 0,
    explanation: '管制员明确指示 "Turn left heading 090"'
  }
]

/**
 * 阅读理解题目
 */
const readingQuestions = [
  {
    id: 101,
    type: 'reading',
    category: '阅读理解',
    passage: 'NOTAM: Runway 36L/18R will be closed for maintenance from 0800Z to 1200Z on October 25, 2025. All traffic will be redirected to Runway 36R/18L.',
    question: 'According to the NOTAM, when will Runway 36L/18R be closed?',
    options: [
      'From 0800Z to 1200Z on October 25, 2025',
      'From 0800L to 1200L on October 25, 2025',
      'From 0800Z to 1200Z on October 26, 2025',
      'Permanently closed'
    ],
    answer: 0,
    explanation: 'NOTAM明确说明了关闭时间'
  },
  {
    id: 102,
    type: 'reading',
    category: '阅读理解',
    passage: 'Weather Report: Wind 270/15KT, Visibility 8000M, Cloud FEW020 SCT040, Temperature 15°C, QNH 1013hPa.',
    question: 'What is the wind direction and speed?',
    options: ['270° at 15 knots', '270° at 15 mph', '170° at 25 knots', '027° at 15 knots'],
    answer: 0,
    explanation: '风向270度，风速15节'
  }
]

/**
 * 口语表达题目
 */
const speakingQuestions = [
  {
    id: 201,
    type: 'speaking',
    category: '口语表达',
    situation: '你是CA123航班机长，需要向管制员报告你的位置',
    prompt: 'Report your position to ATC',
    keywords: ['CA123', 'position', 'altitude', 'heading'],
    sampleAnswer: 'Shanghai Control, CA123, position SADLI, Flight Level 370, heading 090.',
    tips: '确保报告包含：呼号、位置、高度、航向'
  }
]

/**
 * 专业词汇题目
 */
const vocabularyQuestions = [
  {
    id: 301,
    type: 'vocabulary',
    category: '专业词汇',
    question: 'What does "MAYDAY" mean?',
    options: [
      'Distress signal - immediate danger',
      'Urgency signal - important but not life-threatening',
      'Routine message',
      'Request for weather information'
    ],
    answer: 0,
    explanation: 'MAYDAY是最高级别的遇险信号，表示飞机或人员处于紧急危险中'
  },
  {
    id: 302,
    type: 'vocabulary',
    category: '专业词汇',
    question: 'What is the meaning of "SQUAWK"?',
    options: [
      'Set transponder code',
      'Emergency landing',
      'Change frequency',
      'Report position'
    ],
    answer: 0,
    explanation: 'SQUAWK指设置应答机代码'
  }
]

/**
 * 情景对话题目
 */
const dialogueQuestions = [
  {
    id: 401,
    type: 'dialogue',
    category: '情景对话',
    scenario: 'Emergency fuel situation',
    dialogue: [
      { role: 'pilot', text: 'Shanghai Control, CA123, we have a fuel emergency.' },
      { role: 'atc', text: 'CA123, Shanghai Control, understand fuel emergency. State your fuel remaining and souls on board.' },
      { role: 'pilot', text: '___________' }
    ],
    question: 'What should the pilot say next?',
    options: [
      'CA123, fuel remaining 30 minutes, 180 souls on board.',
      'CA123, we need fuel immediately.',
      'CA123, request priority landing.',
      'CA123, declare emergency.'
    ],
    answer: 0,
    explanation: '在燃油紧急情况下，飞行员应明确报告剩余燃油时间和机上人数'
  }
]

/**
 * 获取指定分类的题目
 */
function getQuestionsByCategory(category) {
  switch(category) {
    case '听力理解':
      return listeningQuestions
    case '阅读理解':
      return readingQuestions
    case '口语表达':
      return speakingQuestions
    case '专业词汇':
      return vocabularyQuestions
    case '情景对话':
      return dialogueQuestions
    default:
      return []
  }
}

/**
 * 随机获取题目
 */
function getRandomQuestions(count = 10) {
  const allQuestions = [
    ...listeningQuestions,
    ...readingQuestions,
    ...vocabularyQuestions,
    ...dialogueQuestions
  ]
  
  // 随机打乱
  const shuffled = allQuestions.sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count)
}

/**
 * 获取题目总数
 */
function getTotalQuestionsCount() {
  return listeningQuestions.length + 
         readingQuestions.length + 
         speakingQuestions.length + 
         vocabularyQuestions.length + 
         dialogueQuestions.length
}

module.exports = {
  listeningQuestions,
  readingQuestions,
  speakingQuestions,
  vocabularyQuestions,
  dialogueQuestions,
  getQuestionsByCategory,
  getRandomQuestions,
  getTotalQuestionsCount
}

