import type { ShadowingFocusCategory } from '../server/pronunciationCoach';

export interface ShadowingDrill {
  id: string;
  category: ShadowingFocusCategory;
  cefr: 'A2' | 'B1' | 'B2';
  sentenceEn: string;
  ipaHint: string;
  meaningVi: string;
  focusWords: string[];
}

export interface ShadowingCategoryMeta {
  id: ShadowingFocusCategory;
  labelVi: string;
  shortTag: string;
  descriptionVi: string;
  accentColor: string;
}

export const SHADOWING_CATEGORY_META: Record<ShadowingFocusCategory, ShadowingCategoryMeta> = {
  ending_sounds: {
    id: 'ending_sounds',
    labelVi: 'Âm Cuối (/s/, /z/, /t/, /d/, /ed/)',
    shortTag: 'Ending Sounds',
    descriptionVi:
      'Rèn bật rõ phụ âm cuối mà người Việt hay nuốt mất để người bản xứ nghe chuẩn ngay từ lần đầu.',
    accentColor: '#38bdf8',
  },
  word_stress: {
    id: 'word_stress',
    labelVi: 'Trọng Âm Học Thuật & IT',
    shortTag: 'Word Stress',
    descriptionVi:
      'Luyện nhấn đúng trọng âm các từ đa âm tiết chuyên ngành công nghệ, công sở và học thuật.',
    accentColor: '#c084fc',
  },
  intonation: {
    id: 'intonation',
    labelVi: 'Ngữ Điệu & Nhấn Nhá Phỏng Vấn',
    shortTag: 'Intonation',
    descriptionVi:
      'Làm chủ ngữ điệu câu hỏi đuôi, chuỗi liệt kê và cách nhấn ý thuyết phục khi phỏng vấn.',
    accentColor: '#f59e0b',
  },
};

export const SHADOWING_CATEGORY_ORDER: readonly ShadowingFocusCategory[] = [
  'ending_sounds',
  'word_stress',
  'intonation',
];

export const SHADOWING_DRILLS: readonly ShadowingDrill[] = [
  // =========================================================================
  // 1. ENDING SOUNDS (6 drills) — /s/, /z/, /t/, /d/, /ed/
  // =========================================================================
  {
    id: 'end_01',
    category: 'ending_sounds',
    cefr: 'A2',
    sentenceEn: 'She checked six scripts and fixed both bugs before noon.',
    ipaHint: '/ʃiː tʃekt sɪks skrɪpts ænd fɪkst boʊθ bʌɡz bɪˈfɔːr nuːn/',
    meaningVi: 'Cô ấy đã kiểm tra sáu kịch bản và sửa cả hai lỗi trước buổi trưa.',
    focusWords: ['checked', 'scripts', 'fixed', 'bugs'],
  },
  {
    id: 'end_02',
    category: 'ending_sounds',
    cefr: 'A2',
    sentenceEn: 'My friends watched two movies and laughed at the best parts.',
    ipaHint: '/maɪ frendz wɒtʃt tuː ˈmuːviz ænd læft æt ðə best pɑːrts/',
    meaningVi: 'Bạn bè tôi đã xem hai bộ phim và cười vang ở những đoạn hay nhất.',
    focusWords: ['friends', 'watched', 'laughed', 'parts'],
  },
  {
    id: 'end_03',
    category: 'ending_sounds',
    cefr: 'B1',
    sentenceEn: 'The team released updated guides for all registered users.',
    ipaHint: '/ðə tiːm rɪˈliːst ʌpˈdeɪtɪd ɡaɪdz fɔːr ɔːl ˈredʒɪstərd ˈjuːzərz/',
    meaningVi: 'Đội ngũ đã phát hành tài liệu hướng dẫn cập nhật cho toàn bộ người dùng đã đăng ký.',
    focusWords: ['released', 'updated', 'guides', 'registered', 'users'],
  },
  {
    id: 'end_04',
    category: 'ending_sounds',
    cefr: 'B1',
    sentenceEn: 'He asked for exact facts and tested every single draft.',
    ipaHint: '/hiː æskt fɔːr ɪɡˈzækt fækts ænd ˈtestɪd ˈevri ˈsɪŋɡəl dræft/',
    meaningVi: 'Anh ấy yêu cầu số liệu chính xác và kiểm thử từng bản nháp một.',
    focusWords: ['asked', 'exact', 'facts', 'tested', 'draft'],
  },
  {
    id: 'end_05',
    category: 'ending_sounds',
    cefr: 'B1',
    sentenceEn: 'Our clients praised the fast speed and clean results.',
    ipaHint: '/ˈaʊər ˈklaɪənts preɪzd ðə fæst spiːd ænd kliːn rɪˈzʌlts/',
    meaningVi: 'Khách hàng khen ngợi tốc độ nhanh và kết quả gọn gàng.',
    focusWords: ['clients', 'praised', 'fast', 'speed', 'results'],
  },
  {
    id: 'end_06',
    category: 'ending_sounds',
    cefr: 'B2',
    sentenceEn: 'She noticed subtle shifts in trends and adjusted her plans.',
    ipaHint: '/ʃiː ˈnoʊtɪst ˈsʌtəl ʃɪfts ɪn trendz ænd əˈdʒʌstɪd hɜːr plænz/',
    meaningVi: 'Cô ấy nhận ra những chuyển biến tinh tế trong xu hướng và điều chỉnh kế hoạch.',
    focusWords: ['noticed', 'shifts', 'trends', 'adjusted', 'plans'],
  },

  // =========================================================================
  // 2. WORD STRESS (6 drills) — Academic & IT multi-syllable words
  // =========================================================================
  {
    id: 'stress_01',
    category: 'word_stress',
    cefr: 'B1',
    sentenceEn: 'We redesigned the system architecture to improve reliability.',
    ipaHint: '/wiː ˌriːdɪˈzaɪnd ðə ˈsɪstəm ˈɑːrkɪtektʃər tuː ɪmˈpruːv rɪˌlaɪəˈbɪləti/',
    meaningVi: 'Chúng tôi thiết kế lại kiến trúc hệ thống để nâng cao độ tin cậy.',
    focusWords: ['redesigned', 'architecture', 'reliability'],
  },
  {
    id: 'stress_02',
    category: 'word_stress',
    cefr: 'B1',
    sentenceEn: 'Developers constantly optimize database queries for better performance.',
    ipaHint: '/dɪˈveləpərz ˈkɒnstəntli ˈɒptɪmaɪz ˈdeɪtəbeɪs ˈkwɪəriz fɔːr ˈbetər pərˈfɔːrməns/',
    meaningVi: 'Lập trình viên liên tục tối ưu hóa truy vấn cơ sở dữ liệu để tăng hiệu năng.',
    focusWords: ['developers', 'optimize', 'performance'],
  },
  {
    id: 'stress_03',
    category: 'word_stress',
    cefr: 'B1',
    sentenceEn: 'Building academic vocabulary requires consistent daily repetition.',
    ipaHint: '/ˈbɪldɪŋ ˌækəˈdemɪk vəˈkæbjələri rɪˈkwaɪərz kənˈsɪstənt ˈdeɪli ˌrepəˈtɪʃən/',
    meaningVi: 'Xây dựng từ vựng học thuật đòi hỏi sự lặp lại đều đặn hằng ngày.',
    focusWords: ['academic', 'vocabulary', 'consistent', 'repetition'],
  },
  {
    id: 'stress_04',
    category: 'word_stress',
    cefr: 'B2',
    sentenceEn: 'Clear documentation accelerates collaboration across distributed teams.',
    ipaHint: '/klɪər ˌdɒkjumenˈteɪʃən ækˈseləreɪts kəˌlæbəˈreɪʃən əˈkrɒs dɪˈstrɪbjuːtɪd tiːmz/',
    meaningVi: 'Tài liệu rõ ràng giúp tăng tốc độ phối hợp giữa các nhóm làm việc phân tán.',
    focusWords: ['documentation', 'accelerates', 'collaboration', 'distributed'],
  },
  {
    id: 'stress_05',
    category: 'word_stress',
    cefr: 'B2',
    sentenceEn: 'Security analysts prioritize vulnerability assessment before deployment.',
    ipaHint: '/sɪˈkjʊərəti ˈænəlɪsts praɪˈɒrətaɪz ˌvʌlnərəˈbɪləti əˈsesmənt bɪˈfɔːr dɪˈplɔɪmənt/',
    meaningVi: 'Chuyên gia bảo mật ưu tiên đánh giá lỗ hổng trước khi triển khai.',
    focusWords: ['prioritize', 'vulnerability', 'assessment', 'deployment'],
  },
  {
    id: 'stress_06',
    category: 'word_stress',
    cefr: 'B2',
    sentenceEn: 'Cloud infrastructure offers remarkable scalability and flexibility.',
    ipaHint: '/klaʊd ˈɪnfrəstrʌktʃər ˈɒfərz rɪˈmɑːrkəbəl ˌskeɪləˈbɪləti ænd ˌfleksəˈbɪləti/',
    meaningVi: 'Hạ tầng đám mây mang lại khả năng mở rộng và tính linh hoạt vượt trội.',
    focusWords: ['infrastructure', 'remarkable', 'scalability', 'flexibility'],
  },

  // =========================================================================
  // 3. INTONATION (6 drills) — Tag questions, lists & interview emphasis
  // =========================================================================
  {
    id: 'into_01',
    category: 'intonation',
    cefr: 'A2',
    sentenceEn: 'You have worked with React before, haven’t you?',
    ipaHint: '/juː hæv wɜːrkt wɪð riˈækt bɪˈfɔːr | ˈhævənt juː ↗/',
    meaningVi: 'Bạn đã từng làm việc với React trước đây rồi, phải không?',
    focusWords: ['worked', 'before', "haven't you"],
  },
  {
    id: 'into_02',
    category: 'intonation',
    cefr: 'B1',
    sentenceEn: 'Our sprint focuses on speed, stability, and user experience.',
    ipaHint: '/ˈaʊər sprɪnt ˈfoʊkəsɪz ɒn spiːd ↗ | stəˈbɪləti ↗ | ænd ˈjuːzər ɪkˈspɪəriəns ↘/',
    meaningVi: 'Giai đoạn nước rút của chúng tôi tập trung vào tốc độ, độ ổn định và trải nghiệm người dùng.',
    focusWords: ['speed', 'stability', 'user experience'],
  },
  {
    id: 'into_03',
    category: 'intonation',
    cefr: 'B1',
    sentenceEn: 'That deployment went much smoother than expected, didn’t it?',
    ipaHint: '/ðæt dɪˈplɔɪmənt went mʌtʃ ˈsmuːðər ðæn ɪkˈspektɪd | ˈdɪdənt ɪt ↘/',
    meaningVi: 'Đợt triển khai đó diễn ra suôn sẻ hơn dự kiến nhiều, đúng không nào?',
    focusWords: ['much smoother', 'expected', "didn't it"],
  },
  {
    id: 'into_04',
    category: 'intonation',
    cefr: 'B1',
    sentenceEn: 'I didn’t just fix the bug; I also wrote automated tests.',
    ipaHint: '/aɪ ˈdɪdənt dʒʌst fɪks ðə bʌɡ | aɪ ˈɔːlsoʊ roʊt ˈɔːtəmeɪtɪd tests ↘/',
    meaningVi: 'Tôi không chỉ sửa lỗi đó; tôi còn viết thêm bộ kiểm thử tự động nữa.',
    focusWords: ["didn't just", 'also', 'automated tests'],
  },
  {
    id: 'into_05',
    category: 'intonation',
    cefr: 'B2',
    sentenceEn: 'What excites me most about this role is solving real user problems.',
    ipaHint: '/wʌt ɪkˈsaɪts miː moʊst əˈbaʊt ðɪs roʊl | ɪz ˈsɒlvɪŋ rɪəl ˈjuːzər ˈprɒbləmz ↘/',
    meaningVi: 'Điều khiến tôi hào hứng nhất ở vị trí này là giải quyết các bài toán thực tế cho người dùng.',
    focusWords: ['excites me most', 'real user problems'],
  },
  {
    id: 'into_06',
    category: 'intonation',
    cefr: 'B2',
    sentenceEn: 'First we analyze the data, then we prototype, and finally we measure impact.',
    ipaHint: '/fɜːrst wiː ˈænəlaɪz ðə ˈdeɪtə ↗ | ðen wiː ˈproʊtətaɪp ↗ | ænd ˈfaɪnəli wiː ˈmeʒər ˈɪmpækt ↘/',
    meaningVi: 'Trước tiên ta phân tích dữ liệu, sau đó dựng bản mẫu, và cuối cùng đo lường tác động.',
    focusWords: ['First', 'then', 'finally', 'measure impact'],
  },
];

export function getDrillsByCategory(category: ShadowingFocusCategory): ShadowingDrill[] {
  return SHADOWING_DRILLS.filter((d) => d.category === category);
}
