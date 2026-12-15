// ============================================================
// src/lib/health-form-content.ts
// ============================================================
// Text for the guest health & allergy questionnaire (/health-form),
// in English, Simplified Chinese and Thai. Owner request 2026-12-15:
// move the questionnaire off systeme.io onto our own site. The
// questions and the waiver are the ones the systeme.io form used
// (typos fixed); a short optional "which one?" box was added under
// each Yes so the instructor knows what to avoid.
//
// The Chinese and Thai versions were translated by Claude — have a
// native speaker read them before the form goes live.
// ============================================================

export type Lang = 'en' | 'zh' | 'th';
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
  { code: 'th', label: 'ไทย' },
];

/** Days a form is kept before the nightly job deletes it (see the migration). */
export const HEALTH_FORM_KEEP_DAYS = 30;

/** Ingredient keys stay English in the database; labels are translated. */
export const INGREDIENTS = [
  'dairy', 'eggs', 'citrus', 'tomato', 'avocado', 'coffee', 'turmeric', 'cinnamon', 'honey',
  'coconut-oil', 'olive-oil', 'aloe-vera', 'essential-oils', 'herbs',
] as const;
export type IngredientKey = (typeof INGREDIENTS)[number];

export const HEARD_FROM = ['search', 'social', 'getyourguide', 'travel-site', 'hotel-agent', 'friend', 'other'] as const;
export type HeardFromKey = (typeof HEARD_FROM)[number];

export const INGREDIENT_LABELS_EN: Record<IngredientKey, string> = {
  dairy: 'Dairy products', eggs: 'Eggs', citrus: 'Citrus fruits', tomato: 'Tomatoes', avocado: 'Avocado',
  coffee: 'Coffee', turmeric: 'Turmeric', cinnamon: 'Cinnamon', honey: 'Honey', 'coconut-oil': 'Coconut oil',
  'olive-oil': 'Olive oil', 'aloe-vera': 'Aloe vera', 'essential-oils': 'Essential oils', herbs: 'Herbs / plants',
};

export const HEARD_FROM_LABELS_EN: Record<HeardFromKey, string> = {
  search: 'Google / online search / website', social: 'Social media', getyourguide: 'GetYourGuide',
  'travel-site': 'Other travel site', 'hotel-agent': 'Hotel or tour agent', friend: 'Friend or family', other: 'Other',
};

type Question = { q: string; hint?: string };

export interface HealthFormText {
  pageTitle: string;
  intro: string[];
  workshopDate: string;
  yes: string;
  no: string;
  detailsLabel: string;
  detailsPlaceholder: string;
  medical: Question;
  blood: Question;
  allergies: Question;
  ingredients: Question;
  ingredientLabels: Record<IngredientKey, string>;
  ingredientOther: string;
  aboutYou: string;
  name: string;
  age: string;
  country: string;
  phone: string;
  email: string;
  optional: string;
  heardFrom: string;
  heardFromLabels: Record<HeardFromKey, string>;
  waiverTitle: string;
  waiverIntro: string;
  waiverPoints: string[];
  waiverAgree: string;
  newsletter: string;
  submit: string;
  sending: string;
  privacy: string;
  errAnswerAll: string;
  errName: string;
  errEmail: string;
  errWaiver: string;
  errServer: string;
  doneTitle: (name: string) => string;
  doneShow: string;
  doneNone: string;
  doneFlags: string;
  flagMedical: string;
  flagBlood: string;
  flagAllergies: string;
  flagIngredients: string;
}

export const HEALTH_FORM_TEXT: Record<Lang, HealthFormText> = {
  en: {
    pageTitle: 'Health & Allergy Questionnaire',
    intro: [
      'Welcome to Uri Herbs Workshop!',
      'To keep you safe and comfortable, please answer a few short questions before your workshop. Your answers help your instructor choose the right ingredients and recipes for you.',
      'Your answers are private. Only our team sees them, and we delete them after 30 days.',
    ],
    workshopDate: 'Workshop date',
    yes: 'Yes',
    no: 'No',
    detailsLabel: 'Which one? (optional)',
    detailsPlaceholder: 'A few words are enough, or tell your instructor in person.',
    medical: {
      q: 'Do you have any current or previous medical conditions that might affect your participation in the workshop?',
      hint: 'For example: skin conditions, breathing problems, heart conditions, autoimmune diseases.',
    },
    blood: { q: 'Do you have problems with high or low blood pressure or blood sugar?' },
    allergies: {
      q: 'Do you have any known allergies or skin sensitivities?',
      hint: 'For example: food, environmental or medication allergies, eczema, psoriasis, easily irritated skin.',
    },
    ingredients: { q: 'Are you allergic or sensitive to any of these workshop ingredients?', hint: 'Tick all that apply.' },
    ingredientLabels: INGREDIENT_LABELS_EN,
    ingredientOther: 'Which essential oils, herbs or other ingredients? (optional)',
    aboutYou: 'About you',
    name: 'Your name',
    age: 'Age',
    country: 'Country',
    phone: 'Phone',
    email: 'Email',
    optional: 'optional',
    heardFrom: 'How did you first hear about Uri Herbs Workshop?',
    heardFromLabels: HEARD_FROM_LABELS_EN,
    waiverTitle: 'Before you start',
    waiverIntro:
      'I understand that Uri Herbs Workshop uses natural ingredients, including fresh produce, herbs, essential oils and other common kitchen items. While these are generally safe, individual sensitivities and allergies can occur.',
    waiverPoints: [
      'I confirm that the information I have given about my health and allergies is accurate and complete to the best of my knowledge.',
      'I understand that not telling the team about relevant medical conditions or allergies may lead to adverse reactions, for which Uri Herbs Workshop cannot be held responsible.',
      'I release Uri Herbs Workshop, its instructors and staff from liability for injuries, adverse reactions or damages arising from my participation, especially where these relate to undisclosed medical conditions or allergies, or to not following instructions.',
      'I agree to follow the instructors’ instructions for my safety and the safety of others.',
    ],
    waiverAgree: 'I have read, understood and agree to the terms above.',
    newsletter: 'Send me occasional news, offers and natural wellness tips by email. I can unsubscribe at any time. (optional)',
    submit: 'Send my answers',
    sending: 'Sending…',
    privacy: 'We use your answers only to keep you safe during the workshop, never for marketing.',
    errAnswerAll: 'Please answer Yes or No to each question.',
    errName: 'Please enter your name.',
    errEmail: 'Please enter a valid email address.',
    errWaiver: 'Please tick the box to agree to the terms.',
    errServer: 'Something went wrong. Please show this screen to your instructor.',
    doneTitle: (n) => `Thank you, ${n}!`,
    doneShow: 'Please show this screen to your instructor.',
    doneNone: 'No health conditions or allergies reported.',
    doneFlags: 'Please tell your instructor about:',
    flagMedical: 'Medical condition',
    flagBlood: 'Blood pressure or blood sugar',
    flagAllergies: 'Allergies or skin sensitivity',
    flagIngredients: 'Sensitive to workshop ingredients',
  },

  zh: {
    pageTitle: '健康与过敏问卷',
    intro: [
      '欢迎来到 Uri Herbs Workshop！',
      '为了您的安全和舒适，请在课程开始前回答几个简短的问题。您的回答可以帮助老师为您选择合适的材料和配方。',
      '您的回答将被保密，只有我们的团队可以查看，并会在 30 天后删除。',
    ],
    workshopDate: '课程日期',
    yes: '是',
    no: '否',
    detailsLabel: '具体是什么？（选填）',
    detailsPlaceholder: '简单写几个字即可，也可以当面告诉老师。',
    medical: {
      q: '您目前或过去是否有可能影响参加课程的疾病或健康问题？',
      hint: '例如：皮肤病、呼吸系统问题、心脏病、自身免疫性疾病等。',
    },
    blood: { q: '您是否有高血压、低血压或血糖方面的问题？' },
    allergies: {
      q: '您是否有已知的过敏或皮肤敏感？',
      hint: '例如：食物、环境或药物过敏，湿疹、银屑病、皮肤容易受刺激。',
    },
    ingredients: { q: '您是否对以下课程材料过敏或敏感？', hint: '请勾选所有适用项。' },
    ingredientLabels: {
      dairy: '乳制品', eggs: '鸡蛋', citrus: '柑橘类水果', tomato: '番茄', avocado: '牛油果', coffee: '咖啡',
      turmeric: '姜黄', cinnamon: '肉桂', honey: '蜂蜜', 'coconut-oil': '椰子油', 'olive-oil': '橄榄油',
      'aloe-vera': '芦荟', 'essential-oils': '精油', herbs: '草药 / 植物',
    },
    ingredientOther: '具体是哪些精油、草药或其他材料？（选填）',
    aboutYou: '您的信息',
    name: '姓名',
    age: '年龄',
    country: '国家/地区',
    phone: '电话',
    email: '电子邮箱',
    optional: '选填',
    heardFrom: '您最初是如何知道 Uri Herbs Workshop 的？',
    heardFromLabels: {
      search: 'Google / 网络搜索 / 网站', social: '社交媒体（小红书等）', getyourguide: 'GetYourGuide',
      'travel-site': '其他旅游网站', 'hotel-agent': '酒店或旅行社', friend: '朋友或家人', other: '其他',
    },
    waiverTitle: '开始之前',
    waiverIntro:
      '我了解 Uri Herbs Workshop 使用天然材料，包括新鲜农产品、草药、精油和其他常见厨房用品。这些材料一般是安全的，但个人仍可能出现敏感或过敏反应。',
    waiverPoints: [
      '我确认，就我所知，我提供的健康和过敏信息准确完整。',
      '我了解，如未告知相关疾病或过敏，可能会引起不良反应，Uri Herbs Workshop 对此不承担责任。',
      '我免除 Uri Herbs Workshop 及其老师和员工因我参加课程而产生的伤害、不良反应或损失的责任，特别是与未告知的疾病、过敏或未遵守指示有关的情况。',
      '我同意遵守老师的指示，以保障自己和他人的安全。',
    ],
    waiverAgree: '我已阅读、理解并同意以上条款。',
    newsletter: '通过电子邮件给我发送不定期的新闻、优惠和自然健康小贴士。我可以随时退订。（选填）',
    submit: '提交',
    sending: '正在提交…',
    privacy: '您的回答只用于保障您在课程中的安全，绝不会用于营销。',
    errAnswerAll: '请对每个问题选择“是”或“否”。',
    errName: '请输入您的姓名。',
    errEmail: '请输入有效的电子邮箱。',
    errWaiver: '请勾选同意以上条款。',
    errServer: '出现问题，请把此页面给老师看。',
    doneTitle: (n) => `谢谢您，${n}！`,
    doneShow: '请把此页面给老师看。',
    doneNone: '未报告任何健康问题或过敏。',
    doneFlags: '请告诉老师以下情况：',
    flagMedical: '疾病或健康问题',
    flagBlood: '血压或血糖问题',
    flagAllergies: '过敏或皮肤敏感',
    flagIngredients: '对课程材料敏感',
  },

  th: {
    pageTitle: 'แบบสอบถามสุขภาพและอาการแพ้',
    intro: [
      'ยินดีต้อนรับสู่ Uri Herbs Workshop!',
      'เพื่อความปลอดภัยและความสบายของคุณ กรุณาตอบคำถามสั้น ๆ ก่อนเริ่มเวิร์กช็อป คำตอบของคุณช่วยให้ผู้สอนเลือกวัตถุดิบและสูตรที่เหมาะกับคุณ',
      'คำตอบของคุณเป็นความลับ มีเพียงทีมงานของเราที่เห็น และเราจะลบข้อมูลหลังจาก 30 วัน',
    ],
    workshopDate: 'วันที่เข้าเวิร์กช็อป',
    yes: 'ใช่',
    no: 'ไม่ใช่',
    detailsLabel: 'คืออะไร? (ไม่บังคับ)',
    detailsPlaceholder: 'เขียนสั้น ๆ ก็พอ หรือบอกผู้สอนด้วยตัวเอง',
    medical: {
      q: 'คุณมีโรคประจำตัวหรือปัญหาสุขภาพ ทั้งในปัจจุบันหรือในอดีต ที่อาจมีผลต่อการเข้าร่วมเวิร์กช็อปหรือไม่?',
      hint: 'เช่น โรคผิวหนัง ปัญหาระบบทางเดินหายใจ โรคหัวใจ โรคภูมิต้านตนเอง',
    },
    blood: { q: 'คุณมีปัญหาความดันโลหิตสูงหรือต่ำ หรือปัญหาน้ำตาลในเลือดหรือไม่?' },
    allergies: {
      q: 'คุณมีอาการแพ้ที่ทราบอยู่แล้ว หรือผิวแพ้ง่ายหรือไม่?',
      hint: 'เช่น แพ้อาหาร แพ้สิ่งแวดล้อม แพ้ยา ผื่นผิวหนังอักเสบ สะเก็ดเงิน ผิวระคายเคืองง่าย',
    },
    ingredients: { q: 'คุณแพ้หรือระคายเคืองต่อวัตถุดิบเหล่านี้ที่ใช้ในเวิร์กช็อปหรือไม่?', hint: 'เลือกได้หลายข้อ' },
    ingredientLabels: {
      dairy: 'ผลิตภัณฑ์จากนม', eggs: 'ไข่', citrus: 'ผลไม้ตระกูลส้ม', tomato: 'มะเขือเทศ', avocado: 'อะโวคาโด',
      coffee: 'กาแฟ', turmeric: 'ขมิ้น', cinnamon: 'อบเชย', honey: 'น้ำผึ้ง', 'coconut-oil': 'น้ำมันมะพร้าว',
      'olive-oil': 'น้ำมันมะกอก', 'aloe-vera': 'ว่านหางจระเข้', 'essential-oils': 'น้ำมันหอมระเหย', herbs: 'สมุนไพร / พืช',
    },
    ingredientOther: 'น้ำมันหอมระเหย สมุนไพร หรือวัตถุดิบอื่นชนิดใด? (ไม่บังคับ)',
    aboutYou: 'ข้อมูลของคุณ',
    name: 'ชื่อ',
    age: 'อายุ',
    country: 'ประเทศ',
    phone: 'เบอร์โทรศัพท์',
    email: 'อีเมล',
    optional: 'ไม่บังคับ',
    heardFrom: 'คุณรู้จัก Uri Herbs Workshop ครั้งแรกจากที่ใด?',
    heardFromLabels: {
      search: 'Google / ค้นหาออนไลน์ / เว็บไซต์', social: 'โซเชียลมีเดีย', getyourguide: 'GetYourGuide',
      'travel-site': 'เว็บไซต์ท่องเที่ยวอื่น', 'hotel-agent': 'โรงแรมหรือบริษัททัวร์', friend: 'เพื่อนหรือครอบครัว', other: 'อื่น ๆ',
    },
    waiverTitle: 'ก่อนเริ่มเวิร์กช็อป',
    waiverIntro:
      'ข้าพเจ้าเข้าใจว่า Uri Herbs Workshop ใช้วัตถุดิบจากธรรมชาติ รวมถึงผักผลไม้สด สมุนไพร น้ำมันหอมระเหย และของใช้ในครัวทั่วไป แม้วัตถุดิบเหล่านี้โดยทั่วไปจะปลอดภัย แต่อาจเกิดอาการแพ้หรือระคายเคืองเฉพาะบุคคลได้',
    waiverPoints: [
      'ข้าพเจ้ายืนยันว่าข้อมูลสุขภาพและอาการแพ้ที่ให้ไว้ถูกต้องและครบถ้วนตามที่ข้าพเจ้าทราบ',
      'ข้าพเจ้าเข้าใจว่าการไม่แจ้งโรคประจำตัวหรืออาการแพ้ที่เกี่ยวข้องอาจทำให้เกิดอาการไม่พึงประสงค์ ซึ่ง Uri Herbs Workshop ไม่สามารถรับผิดชอบได้',
      'ข้าพเจ้ายกเว้นความรับผิดของ Uri Herbs Workshop ผู้สอน และพนักงาน ต่อการบาดเจ็บ อาการไม่พึงประสงค์ หรือความเสียหายที่เกิดจากการเข้าร่วมเวิร์กช็อป โดยเฉพาะที่เกี่ยวกับโรคหรืออาการแพ้ที่ไม่ได้แจ้ง หรือการไม่ปฏิบัติตามคำแนะนำ',
      'ข้าพเจ้าตกลงปฏิบัติตามคำแนะนำของผู้สอนเพื่อความปลอดภัยของตนเองและผู้อื่น',
    ],
    waiverAgree: 'ข้าพเจ้าได้อ่าน เข้าใจ และยอมรับข้อตกลงข้างต้น',
    newsletter: 'ส่งข่าวสาร โปรโมชั่น และเคล็ดลับสุขภาพจากธรรมชาติทางอีเมลเป็นครั้งคราว ยกเลิกได้ทุกเมื่อ (ไม่บังคับ)',
    submit: 'ส่งคำตอบ',
    sending: 'กำลังส่ง…',
    privacy: 'เราใช้คำตอบของคุณเพื่อความปลอดภัยระหว่างเวิร์กช็อปเท่านั้น ไม่ใช้เพื่อการตลาด',
    errAnswerAll: 'กรุณาตอบ ใช่ หรือ ไม่ใช่ ทุกข้อ',
    errName: 'กรุณากรอกชื่อ',
    errEmail: 'กรุณากรอกอีเมลที่ถูกต้อง',
    errWaiver: 'กรุณาทำเครื่องหมายเพื่อยอมรับข้อตกลง',
    errServer: 'เกิดข้อผิดพลาด กรุณาแสดงหน้าจอนี้ให้ผู้สอนดู',
    doneTitle: (n) => `ขอบคุณค่ะ คุณ${n}!`,
    doneShow: 'กรุณาแสดงหน้าจอนี้ให้ผู้สอนดู',
    doneNone: 'ไม่มีการแจ้งปัญหาสุขภาพหรืออาการแพ้',
    doneFlags: 'กรุณาแจ้งผู้สอนเรื่อง:',
    flagMedical: 'โรคประจำตัว / ปัญหาสุขภาพ',
    flagBlood: 'ความดันโลหิตหรือน้ำตาลในเลือด',
    flagAllergies: 'อาการแพ้หรือผิวแพ้ง่าย',
    flagIngredients: 'แพ้วัตถุดิบในเวิร์กช็อป',
  },
};
