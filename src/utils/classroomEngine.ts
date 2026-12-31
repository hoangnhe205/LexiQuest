export type ClassroomKnightClass = 'duelist' | 'arcanist' | 'scholar';

export type ClassroomSessionStatus = 'lobby' | 'active' | 'finished';

export type ClassroomSourceType =
  | 'preset'
  | 'custom_text'
  | 'questions'
  | 'shared_dungeon'
  | 'captured_words';

export type ClassroomPresetId =
  | 'cefr_a1_a2'
  | 'cefr_a2_b1'
  | 'cefr_b1_b2'
  | 'it_english'
  | 'ja-jlpt'
  | 'zh-hsk';

export interface ClassroomQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  skillTag?: string;
  focusWord?: string;
}

export interface ClassroomPublicQuestion {
  id: string;
  index: number;
  prompt: string;
  options: string[];
  skillTag: string;
  focusWord?: string;
  correctIndex?: number;
  explanation?: string;
}

export interface ClassroomSettings {
  expectedStudents: number;
  timeLimitSec: number;
  sourceType?: ClassroomSourceType;
  presetId?: string;
  uiLanguage?: 'vi' | 'en';
  answerRevealed?: boolean;
}

export interface ClassroomSessionPublic {
  roomCode: string;
  title: string;
  bossName: string;
  bossArchetype: string;
  bossMaxHp: number;
  bossCurrentHp: number;
  status: ClassroomSessionStatus;
  currentQuestionIndex: number;
  totalQuestions: number;
  questionStartedAt: string | null;
  answerRevealed: boolean;
  currentQuestion: ClassroomPublicQuestion | null;
  settings: ClassroomSettings;
  answeredCount: number;
  participantCount: number;
  createdAt: string;
}

export interface ClassroomSubmission {
  id?: string;
  roomCode: string;
  studentId: string;
  studentName: string;
  knightClass: ClassroomKnightClass;
  questionIndex: number;
  chosenIndex: number;
  isCorrect: boolean;
  damageDealt: number;
  responseMs: number;
  createdAt?: string;
}

export interface ClassroomLeaderboardEntry {
  rank: number;
  studentId: string;
  studentName: string;
  knightClass: ClassroomKnightClass;
  totalDamage: number;
  correctCount: number;
  answeredCount: number;
  accuracy: number;
  avgResponseMs: number;
}

export interface ClassroomMissedQuestionStat {
  questionIndex: number;
  prompt: string;
  correctOption: string;
  correctIndex: number;
  totalAttempts: number;
  wrongCount: number;
  wrongRate: number;
  explanation?: string;
  focusWord?: string;
}

export interface ClassroomReport {
  roomCode: string;
  title: string;
  bossName: string;
  bossArchetype: string;
  bossMaxHp: number;
  bossCurrentHp: number;
  bossDefeated: boolean;
  totalDamage: number;
  totalQuestions: number;
  totalSubmissions: number;
  classAccuracy: number;
  participantCount: number;
  leaderboard: ClassroomLeaderboardEntry[];
  topMissedQuestions: ClassroomMissedQuestionStat[];
  generatedAt: string;
}

export interface ClassroomAttackInput {
  isCorrect: boolean;
  responseMs: number;
  timeLimitMs: number;
  streak: number;
  knightClass: ClassroomKnightClass;
}

export interface ClassroomAttackResult {
  damage: number;
  isCrit: boolean;
}

export interface ClassroomBossProfile {
  archetype: string;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
}

export const CLASSROOM_BOSS_CATALOG: readonly ClassroomBossProfile[] = [
  {
    archetype: 'obsidian_dragon',
    nameVi: 'Hắc Long Cổ Ngữ Malakor',
    nameEn: 'Malakor the Obsidian Wyrm',
    subtitleVi: 'Chúa Tể Thành Trì · Sát khí Bóng Tối',
    subtitleEn: 'Citadel Overlord · Shadow Flame',
  },
  {
    archetype: 'chronos',
    nameVi: 'Cự Thần Thời Không Chronos',
    nameEn: 'Chronos the Clockwork Titan',
    subtitleVi: 'Thủ Hộ Tháp Đồng Hồ · Lệch Nhịp Thời Gian',
    subtitleEn: 'Clocktower Warden · Temporal Shift',
  },
  {
    archetype: 'slime_king',
    nameVi: 'Đại Vương Slime Cổ Ngữ',
    nameEn: 'Arch-King Rune Slime',
    subtitleVi: 'Bá Chủ Thảo Nguyên · Giáp Mực Xanh',
    subtitleEn: 'Meadow Sovereign · Emerald Gel',
  },
  {
    archetype: 'wraith',
    nameVi: 'Hồn Ma Thư Viện Hư Không',
    nameEn: 'Void Lexicon Wraith',
    subtitleVi: 'Thực Thể Lãng Quên · Nuốt Chửng Từ Vựng',
    subtitleEn: 'Phantom Archivist · Word Eater',
  },
];

export const CLASSROOM_PRESET_DECKS: Record<
  ClassroomPresetId,
  {
    id: ClassroomPresetId;
    labelVi: string;
    labelEn: string;
    cefr: string;
    defaultBossArchetype: string;
    questions: ClassroomQuestion[];
  }
> = {
  cefr_a1_a2: {
    id: 'cefr_a1_a2',
    labelVi: 'Giao Tiếp & Đời Sống (CEFR A1–A2)',
    labelEn: 'Daily Communication (CEFR A1–A2)',
    cefr: 'A1-A2',
    defaultBossArchetype: 'slime_king',
    questions: [
      {
        id: 'a1_q1',
        prompt: 'Choose the best word: "Could you give me ___ to the nearest train station?"',
        options: ['directions', 'recipes', 'receipts', 'luggage'],
        correctIndex: 0,
        explanation: '"Give directions" là cụm chuẩn chỉ đường đi tới một địa điểm.',
        skillTag: 'vocab',
        focusWord: 'directions',
      },
      {
        id: 'a1_q2',
        prompt: 'Complete the sentence: "She usually ___ coffee before starting her morning classes."',
        options: ['drinks', 'drink', 'drinking', 'drank'],
        correctIndex: 0,
        explanation: 'Thì hiện tại đơn với trạng từ "usually" và chủ ngữ số ít "She" dùng động từ thêm -s ("drinks").',
        skillTag: 'grammar',
        focusWord: 'usually',
      },
      {
        id: 'a1_q3',
        prompt: 'What does "appointment" mean in "I have a dentist appointment at 3 PM"?',
        options: ['Cuộc hẹn đã đặt trước', 'Đơn thuốc khẩn cấp', 'Hóa đơn thanh toán', 'Phòng chờ bệnh viện'],
        correctIndex: 0,
        explanation: '"Appointment" nghĩa là cuộc hẹn đã sắp xếp trước (với bác sĩ, đối tác...).',
        skillTag: 'vocab',
        focusWord: 'appointment',
      },
      {
        id: 'a1_q4',
        prompt: 'Choose the correct preposition: "Our English club meets ___ Friday afternoons."',
        options: ['on', 'in', 'at', 'to'],
        correctIndex: 0,
        explanation: 'Dùng giới từ "on" trước các ngày trong tuần hoặc buổi gắn với thứ cụ thể ("on Friday afternoons").',
        skillTag: 'grammar',
        focusWord: 'on',
      },
      {
        id: 'a1_q5',
        prompt: 'Which word is the closest opposite of "expensive"?',
        options: ['affordable', 'crowded', 'delicious', 'fragile'],
        correctIndex: 0,
        explanation: '"Affordable" (giá cả phải chăng) trái nghĩa tự nhiên với "expensive" (đắt đỏ).',
        skillTag: 'vocab',
        focusWord: 'affordable',
      },
      {
        id: 'a1_q6',
        prompt: 'Complete the dialogue: "Would you mind opening the window?" — "___"',
        options: ['Not at all, go ahead!', 'Yes, I closed it yesterday.', 'No, thank you for dinner.', 'It is twenty dollars.'],
        correctIndex: 0,
        explanation: 'Câu hỏi "Would you mind...?" được đáp lịch sự đồng ý bằng "Not at all!" (Không phiền chút nào).',
        skillTag: 'reading',
        focusWord: 'Would you mind',
      },
      {
        id: 'a1_q7',
        prompt: 'Choose the right past tense form: "We ___ a fantastic museum exhibition last weekend."',
        options: ['visited', 'visit', 'visiting', 'visits'],
        correctIndex: 0,
        explanation: 'Dấu hiệu "last weekend" yêu cầu thì quá khứ đơn ("visited").',
        skillTag: 'grammar',
        focusWord: 'visited',
      },
      {
        id: 'a1_q8',
        prompt: 'What is a "passenger"?',
        options: ['Hành khách đi trên phương tiện', 'Người kiểm soát vé tàu', 'Bản đồ tuyến xe buýt', 'Quầy đổi ngoại tệ'],
        correctIndex: 0,
        explanation: '"Passenger" là hành khách trên tàu, xe, máy bay.',
        skillTag: 'vocab',
        focusWord: 'passenger',
      },
    ],
  },
  cefr_a2_b1: {
    id: 'cefr_a2_b1',
    labelVi: 'Công Sở & TOEIC Thực Chiến (CEFR A2–B1)',
    labelEn: 'Workplace & Practical TOEIC (CEFR A2–B1)',
    cefr: 'A2-B1',
    defaultBossArchetype: 'chronos',
    questions: [
      {
        id: 'b1_q1',
        prompt: 'All team members must submit their expense reports prior ___ Friday.',
        options: ['to', 'with', 'for', 'at'],
        correctIndex: 0,
        explanation: 'Cụm giới từ chuẩn trong TOEIC là "prior to" (= before: trước khi).',
        skillTag: 'grammar',
        focusWord: 'prior to',
      },
      {
        id: 'b1_q2',
        prompt: 'The marketing seminar was ___ until next Wednesday due to severe weather.',
        options: ['postponed', 'promoted', 'purchased', 'persuaded'],
        correctIndex: 0,
        explanation: '"Postponed" nghĩa là hoãn lại sang thời điểm muộn hơn.',
        skillTag: 'vocab',
        focusWord: 'postponed',
      },
      {
        id: 'b1_q3',
        prompt: 'Ms. Lan reviewed the contract ___ to ensure every clause was accurate.',
        options: ['thoroughly', 'thorough', 'thoroughness', 'more thorough'],
        correctIndex: 0,
        explanation: 'Cần trạng từ "thoroughly" (một cách kỹ lưỡng) để bổ nghĩa cho động từ "reviewed".',
        skillTag: 'grammar',
        focusWord: 'thoroughly',
      },
      {
        id: 'b1_q4',
        prompt: 'What does "deadline" mean in project management?',
        options: ['Hạn chót hoàn thành công việc', 'Ngân sách dự phòng', 'Biên bản cuộc họp', 'Bảng lương hàng tháng'],
        correctIndex: 0,
        explanation: '"Deadline" là thời hạn cuối cùng phải hoàn tất nhiệm vụ.',
        skillTag: 'vocab',
        focusWord: 'deadline',
      },
      {
        id: 'b1_q5',
        prompt: 'If the supplier ___ the parts today, we will finish assembly tomorrow.',
        options: ['delivers', 'delivered', 'will deliver', 'delivering'],
        correctIndex: 0,
        explanation: 'Câu điều kiện loại 1: mệnh đề "If" dùng hiện tại đơn ("delivers"), mệnh đề chính dùng "will + V".',
        skillTag: 'grammar',
        focusWord: 'delivers',
      },
      {
        id: 'b1_q6',
        prompt: 'Customers with a valid receipt are ___ for a full refund within 14 days.',
        options: ['eligible', 'reluctant', 'fragile', 'temporary'],
        correctIndex: 0,
        explanation: '"Eligible for" nghĩa là đủ điều kiện / hợp lệ để nhận quyền lợi.',
        skillTag: 'vocab',
        focusWord: 'eligible',
      },
      {
        id: 'b1_q7',
        prompt: 'We need a more ___ solution that saves both time and operating costs.',
        options: ['efficient', 'efficiency', 'efficiently', 'effect'],
        correctIndex: 0,
        explanation: 'Trước danh từ "solution" cần tính từ "efficient" (hiệu quả, tối ưu nguồn lực).',
        skillTag: 'grammar',
        focusWord: 'efficient',
      },
      {
        id: 'b1_q8',
        prompt: 'Which phrase best replaces "collaborate with" in a workplace email?',
        options: ['work closely with', 'compete against', 'apologize for', 'withdraw from'],
        correctIndex: 0,
        explanation: '"Collaborate with" đồng nghĩa với "work closely with" (hợp tác chặt chẽ cùng).',
        skillTag: 'reading',
        focusWord: 'collaborate',
      },
    ],
  },
  cefr_b1_b2: {
    id: 'cefr_b1_b2',
    labelVi: 'Học Thuật & IELTS Reading (CEFR B1–B2)',
    labelEn: 'Academic & IELTS Mastery (CEFR B1–B2)',
    cefr: 'B1-B2',
    defaultBossArchetype: 'wraith',
    questions: [
      {
        id: 'b2_q1',
        prompt: 'Coastal wetlands play a vital role in helping ___ flood damage during storms.',
        options: ['mitigate', 'exaggerate', 'proliferate', 'replicate'],
        correctIndex: 0,
        explanation: '"Mitigate" nghĩa là giảm nhẹ mức độ nghiêm trọng hoặc thiệt hại.',
        skillTag: 'vocab',
        focusWord: 'mitigate',
      },
      {
        id: 'b2_q2',
        prompt: '___ the initial funding shortage, the research team published groundbreaking findings.',
        options: ['Despite', 'Although', 'Because', 'Unless'],
        correctIndex: 0,
        explanation: 'Trước cụm danh từ "the initial funding shortage" dùng giới từ "Despite" (Mặc dù).',
        skillTag: 'grammar',
        focusWord: 'Despite',
      },
      {
        id: 'b2_q3',
        prompt: 'What is the closest meaning of "ubiquitous" in "Smartphones have become ubiquitous"?',
        options: ['Present everywhere', 'Extremely fragile', 'Rarely observed', 'Financially risky'],
        correctIndex: 0,
        explanation: '"Ubiquitous" nghĩa là phổ biến ở khắp mọi nơi (present everywhere).',
        skillTag: 'vocab',
        focusWord: 'ubiquitous',
      },
      {
        id: 'b2_q4',
        prompt: 'Had the committee reviewed the data earlier, they ___ a different policy.',
        options: ['would have adopted', 'will adopt', 'adopted', 'would adopt'],
        correctIndex: 0,
        explanation: 'Đảo ngữ câu điều kiện loại 3 ("Had + S + V3") đi với mệnh đề chính "would have + V3".',
        skillTag: 'grammar',
        focusWord: 'would have adopted',
      },
      {
        id: 'b2_q5',
        prompt: 'The author provides ___ evidence to support the hypothesis on renewable energy.',
        options: ['compelling', 'ambiguous', 'negligible', 'obsolete'],
        correctIndex: 0,
        explanation: '"Compelling evidence" là bằng chứng thuyết phục, có sức nặng học thuật.',
        skillTag: 'vocab',
        focusWord: 'compelling',
      },
      {
        id: 'b2_q6',
        prompt: 'What does "pragmatic" describe?',
        options: ['Thực tế, hướng tới giải pháp khả thi', 'Mơ hồ và thiếu căn cứ', 'Xa hoa lãng phí', 'Bảo thủ cực đoan'],
        correctIndex: 0,
        explanation: '"Pragmatic" chỉ cách tiếp cận thực tế, coi trọng tính hiệu quả thực tiễn.',
        skillTag: 'vocab',
        focusWord: 'pragmatic',
      },
      {
        id: 'b2_q7',
        prompt: 'Not only ___ carbon emissions, but the new transit line also eases traffic congestion.',
        options: ['does it reduce', 'it reduces', 'it does reduce', 'reducing'],
        correctIndex: 0,
        explanation: 'Đứng đầu câu bằng "Not only" bắt buộc đảo trợ động từ lên trước chủ ngữ ("does it reduce").',
        skillTag: 'grammar',
        focusWord: 'Not only',
      },
      {
        id: 'b2_q8',
        prompt: 'A "transient" phenomenon is one that is:',
        options: ['Short-lived and temporary', 'Permanent and irreversible', 'Globally standardized', 'Scientifically disproven'],
        correctIndex: 0,
        explanation: '"Transient" (tạm thời, thoáng qua) đồng nghĩa với "ephemeral / short-lived".',
        skillTag: 'reading',
        focusWord: 'transient',
      },
    ],
  },
  it_english: {
    id: 'it_english',
    labelVi: 'Tiếng Anh CNTT & System Design (IT English)',
    labelEn: 'Software Engineering & Cloud IT English',
    cefr: 'B1-B2',
    defaultBossArchetype: 'obsidian_dragon',
    questions: [
      {
        id: 'it_q1',
        prompt: 'What does an "idempotent" REST API endpoint guarantee when a client retries a request?',
        options: [
          'Repeating the identical request produces the same state without duplicate side effects',
          'The response latency is always zero milliseconds',
          'Database indexes are rebuilt on every HTTP call',
          'Authentication tokens never expire',
        ],
        correctIndex: 0,
        explanation: 'Tính chất "idempotent" (bất biến khi lặp lại) đảm bảo gửi trùng request không gây nhân đôi tác dụng phụ.',
        skillTag: 'it_english',
        focusWord: 'idempotent',
      },
      {
        id: 'it_q2',
        prompt: 'In distributed systems, "latency" refers to:',
        options: [
          'The time delay between sending a request and receiving a response',
          'The maximum storage size of a relational table',
          'The number of developers assigned to a sprint',
          'The encryption key length of an SSL certificate',
        ],
        correctIndex: 0,
        explanation: '"Latency" là độ trễ thời gian phản hồi từ lúc gửi yêu cầu tới khi nhận kết quả.',
        skillTag: 'it_english',
        focusWord: 'latency',
      },
      {
        id: 'it_q3',
        prompt: 'A ___ architecture continues operating gracefully even when one microservice fails.',
        options: ['resilient', 'resilience', 'resiliently', 'redundantness'],
        correctIndex: 0,
        explanation: 'Trước danh từ "architecture" cần tính từ "resilient" (bền bỉ, chịu lỗi tốt).',
        skillTag: 'grammar',
        focusWord: 'resilient',
      },
      {
        id: 'it_q4',
        prompt: 'Why do engineering teams implement "rate limiting" on public APIs?',
        options: [
          'To throttle excessive traffic and prevent abuse or DDoS overload',
          'To delete old Git branches automatically',
          'To convert TypeScript interfaces into CSS files',
          'To disable HTTPS encryption in production',
        ],
        correctIndex: 0,
        explanation: '"Rate limiting" giới hạn tần suất gọi API nhằm chống quá tải và lạm dụng tài nguyên.',
        skillTag: 'it_english',
        focusWord: 'rate limiting',
      },
      {
        id: 'it_q5',
        prompt: 'What does "throughput" measure in backend performance benchmarks?',
        options: [
          'The volume of requests or transactions processed per unit of time',
          'The font size of error logs in the terminal',
          'The physical weight of a rack server',
          'The total lines of comments in source code',
        ],
        correctIndex: 0,
        explanation: '"Throughput" (thông lượng) đo số lượng tác vụ/request xử lý được trên mỗi đơn vị thời gian (VD: req/s).',
        skillTag: 'it_english',
        focusWord: 'throughput',
      },
      {
        id: 'it_q6',
        prompt: 'When a feature is marked "deprecated" in documentation, developers should:',
        options: [
          'Avoid using it in new code and migrate to the recommended replacement',
          'Deploy it immediately without running tests',
          'Hardcode secret API keys inside it',
          'Assume it runs twice as fast as before',
        ],
        correctIndex: 0,
        explanation: '"Deprecated" báo hiệu tính năng lỗi thời, sắp ngừng hỗ trợ và cần chuyển sang API mới.',
        skillTag: 'it_english',
        focusWord: 'deprecated',
      },
      {
        id: 'it_q7',
        prompt: 'Caching frequently queried data in memory primarily helps reduce database ___.',
        options: ['bottlenecks', 'blueprints', 'bookmarks', 'broadcasts'],
        correctIndex: 0,
        explanation: '"Bottleneck" là nút thắt cổ chai gây nghẽn hiệu năng hệ thống.',
        skillTag: 'vocab',
        focusWord: 'bottlenecks',
      },
      {
        id: 'it_q8',
        prompt: 'In Git workflows, resolving a "merge conflict" means:',
        options: [
          'Reconciling competing edits made to the same lines of code across branches',
          'Upgrading the monitor resolution to 4K',
          'Deleting the production database backup',
          'Restarting the Wi-Fi router during standup',
        ],
        correctIndex: 0,
        explanation: '"Merge conflict" xảy ra khi hai nhánh cùng sửa một vùng mã và cần hòa giải thủ công.',
        skillTag: 'it_english',
        focusWord: 'merge conflict',
      },
    ],
  },
  'ja-jlpt': {
    id: 'ja-jlpt',
    labelVi: '🇯🇵 Tiếng Nhật JLPT N5–N3',
    labelEn: '🇯🇵 Japanese JLPT N5–N3',
    cefr: 'JLPT N5–N3',
    defaultBossArchetype: 'chronos',
    questions: [
      {
        id: 'ja_cls_1',
        prompt: 'Chọn trợ từ đúng: 「私（　）学生です。」 (わたし __ がくせいです)',
        options: ['は', 'を', 'で', 'へ'],
        correctIndex: 0,
        explanation: 'Trợ từ chủ đề は (đọc là wa) dùng để giới thiệu chủ đề câu.',
        skillTag: 'ja_grammar',
        focusWord: 'は',
      },
      {
        id: 'ja_cls_2',
        prompt: 'Nghĩa của từ 「図書館」(としょかん) là gì?',
        options: ['Bệnh viện', 'Thư viện', 'Nhà ga', 'Ngân hàng'],
        correctIndex: 1,
        explanation: '図書館 (としょかん / toshokan) nghĩa là thư viện.',
        skillTag: 'ja_vocab',
        focusWord: '図書館',
      },
      {
        id: 'ja_cls_3',
        prompt: 'Chọn trợ từ chỉ nơi diễn ra hành động: 「カフェ（　）勉強します。」',
        options: ['を', 'へ', 'で', 'は'],
        correctIndex: 2,
        explanation: 'Dùng trợ từ で sau địa điểm nơi hành động diễn ra (ở quán cà phê).',
        skillTag: 'ja_grammar',
        focusWord: 'で',
      },
      {
        id: 'ja_cls_4',
        prompt: 'Nghĩa của cụm 「食べてみてください」(たべてみてください) là gì?',
        options: ['Đừng ăn món này', 'Đã ăn xong rồi', 'Phải ăn ngay', 'Hãy thử ăn xem sao'],
        correctIndex: 3,
        explanation: 'Mẫu V-て + みる diễn tả ý "làm thử xem sao".',
        skillTag: 'ja_grammar',
        focusWord: 'てみる',
      },
      {
        id: 'ja_cls_5',
        prompt: 'Từ 「経験」(けいけん) nghĩa là gì?',
        options: ['Kinh nghiệm', 'Kế hoạch', 'Sức khỏe', 'Tương lai'],
        correctIndex: 0,
        explanation: '経験 (けいけん / keiken) nghĩa là kinh nghiệm.',
        skillTag: 'ja_vocab',
        focusWord: '経験',
      },
      {
        id: 'ja_cls_6',
        prompt: 'Chọn mẫu câu tích cực: 「先生のアドバイス（　）、合格しました。」',
        options: ['のせいで', 'のおかげで', 'に比べて', 'にとって'],
        correctIndex: 1,
        explanation: '〜のおかげで mang nghĩa tích cực "nhờ có... mà...".',
        skillTag: 'ja_grammar',
        focusWord: 'おかげで',
      },
      {
        id: 'ja_cls_7',
        prompt: 'Từ 「確認」(かくにん) dùng trong công sở có nghĩa là gì?',
        options: ['Từ chối', 'Phê bình', 'Xác nhận / kiểm tra lại', 'Trì hoãn'],
        correctIndex: 2,
        explanation: '確認 (かくにん / kakunin) nghĩa là xác nhận, kiểm tra.',
        skillTag: 'ja_vocab',
        focusWord: '確認',
      },
      {
        id: 'ja_cls_8',
        prompt: 'Câu 「電車が遅れていますので、地下鉄をご利用ください。」 nhắc điều gì?',
        options: [
          'Tàu chạy sớm hơn lịch',
          'Không còn vé tàu điện ngầm',
          'Trời sắp có bão lớn',
          'Tàu bị trễ, vui lòng đi tàu điện ngầm',
        ],
        correctIndex: 3,
        explanation: '遅れています (đang trễ), 地下鉄をご利用ください (vui lòng dùng tàu điện ngầm).',
        skillTag: 'ja_reading',
        focusWord: '遅れる',
      },
    ],
  },
  'zh-hsk': {
    id: 'zh-hsk',
    labelVi: '🇨🇳 Tiếng Trung HSK 1–3',
    labelEn: '🇨🇳 Chinese HSK 1–3',
    cefr: 'HSK 1–3',
    defaultBossArchetype: 'obsidian_dragon',
    questions: [
      {
        id: 'zh_cls_1',
        prompt: 'Từ 「医院」(yīyuàn) nghĩa là gì?',
        options: ['Bệnh viện', 'Trường học', 'Nhà hàng', 'Sân bay'],
        correctIndex: 0,
        explanation: '医院 (yīyuàn) nghĩa là bệnh viện.',
        skillTag: 'zh_vocab',
        focusWord: '医院',
      },
      {
        id: 'zh_cls_2',
        prompt: 'Chọn trợ từ hoàn thành câu: 「我昨天买（　）一本书。」',
        options: ['过', '了', '得', '地'],
        correctIndex: 1,
        explanation: 'Trợ từ động thái 了 đứng sau động từ biểu thị hành động đã hoàn tất.',
        skillTag: 'zh_grammar',
        focusWord: '了',
      },
      {
        id: 'zh_cls_3',
        prompt: 'Chọn giới từ so sánh hơn: 「哥哥（　）弟弟高。」',
        options: ['和', '把', '比', '在'],
        correctIndex: 2,
        explanation: 'Cấu trúc so sánh hơn trong tiếng Trung: A 比 B + Tính từ.',
        skillTag: 'zh_grammar',
        focusWord: '比',
      },
      {
        id: 'zh_cls_4',
        prompt: 'Chọn giới từ cho câu chữ 把: 「我（　）房间打扫干净了。」',
        options: ['被', '向', '跟', '把'],
        correctIndex: 3,
        explanation: 'Câu chữ 把 nhấn mạnh tác động làm thay đổi trạng thái của tân ngữ.',
        skillTag: 'zh_grammar',
        focusWord: '把',
      },
      {
        id: 'zh_cls_5',
        prompt: 'Chọn trợ từ đúng (的/得/地): 「她说汉语说（　）很流利。」',
        options: ['得', '的', '地', '了'],
        correctIndex: 0,
        explanation: 'Dùng 得 nối động từ với bổ ngữ trình độ phía sau (说得很流利).',
        skillTag: 'zh_grammar',
        focusWord: '得',
      },
      {
        id: 'zh_cls_6',
        prompt: 'Nghĩa của từ 「解决」(jiějué) là gì?',
        options: ['Trì hoãn', 'Giải quyết', 'Bắt chước', 'Từ bỏ'],
        correctIndex: 1,
        explanation: '解决 (jiějué) nghĩa là giải quyết vấn đề.',
        skillTag: 'zh_vocab',
        focusWord: '解决',
      },
      {
        id: 'zh_cls_7',
        prompt: 'Câu 「我的手机被弟弟拿走了。」 dùng cấu trúc gì?',
        options: ['So sánh hơn', 'Câu cầu khiến', 'Câu bị động (被)', 'Câu nghi vấn'],
        correctIndex: 2,
        explanation: 'Chữ 被 đánh dấu câu bị động: điện thoại bị em trai cầm đi mất.',
        skillTag: 'zh_grammar',
        focusWord: '被',
      },
      {
        id: 'zh_cls_8',
        prompt: 'Đọc câu: 「虽然很忙，但是他还是每天学习。」 ý chính là gì?',
        options: [
          'Anh ấy nghỉ học vì quá bận',
          'Anh ấy không có việc làm',
          'Hôm nay anh ấy chỉ ngủ thôi',
          'Tuy bận nhưng anh ấy vẫn học mỗi ngày',
        ],
        correctIndex: 3,
        explanation: 'Cặp liên từ 虽然...但是... mang nghĩa "tuy... nhưng...".',
        skillTag: 'zh_reading',
        focusWord: '虽然…但是',
      },
    ],
  },
};

const FALLBACK_VOCAB_DISTRACTORS: readonly string[] = [
  'Độ trễ truyền tải dữ liệu mạng',
  'Khả năng tự phục hồi sau sự cố',
  'Hạn chót bàn giao dự án',
  'Cuộc hẹn đã đặt lịch trước',
  'Bằng chứng học thuật thuyết phục',
  'Giải pháp tiết kiệm chi phí vận hành',
];

export function normalizeClassroomCode(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/[\s-]+/g, '');
}

export function isValidClassroomCode(raw: string): boolean {
  return /^[1-9]\d{5}$/.test(normalizeClassroomCode(raw));
}

export function formatClassroomCodeDisplay(raw: string): string {
  const clean = normalizeClassroomCode(raw);
  if (clean.length === 6) {
    return `${clean.slice(0, 3)} ${clean.slice(3)}`;
  }
  return clean;
}

/**
 * Sinh mã phòng Đấu Trường Lớp Học đúng 6 chữ số ("100000"–"999999").
 */
export function generateClassroomCode(
  randomFn: () => number = Math.random
): string {
  const rawRand = randomFn();
  const safeRand = Number.isFinite(rawRand)
    ? Math.max(0, Math.min(0.999999999, rawRand))
    : 0.5;
  const codeNum = Math.floor(100000 + safeRand * 900000);
  return String(Math.max(100000, Math.min(999999, codeNum)));
}

/**
 * Tự động cân bằng HP Boss theo sĩ số dự kiến và tổng số câu hỏi:
 * - Thiết kế sao cho lớp đạt ~65–70% tỷ lệ trả lời đúng (sát thương trung bình ~150–155/câu đúng)
 *   sẽ hạ gục Boss kịch tính ở những câu hỏi cuối cùng.
 * - Tối thiểu luôn đạt 1200 HP.
 */
export function calculateClassroomBossMaxHp(
  expectedStudents: number,
  totalQuestions: number
): number {
  const safeStudents = Number.isFinite(expectedStudents)
    ? Math.max(1, Math.min(500, Math.round(expectedStudents)))
    : 20;
  const safeQuestions = Number.isFinite(totalQuestions)
    ? Math.max(1, Math.min(100, Math.round(totalQuestions)))
    : 10;

  // ~68% tỉ lệ đúng * ~154 ST trung bình ≈ 105 HP mỗi lượt học viên-câu hỏi
  const scaledHp = Math.round((safeStudents * safeQuestions * 105) / 50) * 50;
  return Math.max(1200, scaledHp);
}

/**
 * Tính sát thương đòn đánh của học viên lên Boss lớp học (hàm thuần xác định 100%):
 * - Trả lời sai: damage = 0, isCrit = false.
 * - Trả lời đúng:
 *   * Sát thương cơ bản: 100
 *   * Thưởng tốc độ: 0..+60 dựa trên phần trăm thời gian còn lại
 *   * Hệ số chuỗi đúng liên tiếp (streak)
 *   * Đặc trưng & Chí Mạng theo chức nghiệp (duelist / arcanist / scholar)
 */
export function calculateClassroomAttackDamage(
  input: ClassroomAttackInput
): ClassroomAttackResult {
  if (!input || !input.isCorrect) {
    return { damage: 0, isCrit: false };
  }

  const safeLimitMs =
    Number.isFinite(input.timeLimitMs) && input.timeLimitMs > 0
      ? Math.max(1000, input.timeLimitMs)
      : 20000;
  const clampedResponseMs = Number.isFinite(input.responseMs)
    ? Math.max(0, Math.min(safeLimitMs, input.responseMs))
    : safeLimitMs;

  const speedRatio = 1 - clampedResponseMs / safeLimitMs;
  const baseDamage = 100;
  const speedBonus = Math.round(60 * speedRatio);

  const safeStreak = Number.isFinite(input.streak)
    ? Math.max(0, Math.floor(input.streak))
    : 0;

  const knightClass: ClassroomKnightClass =
    input.knightClass === 'arcanist' || input.knightClass === 'scholar'
      ? input.knightClass
      : 'duelist';

  let streakMultiplier = 1;
  let classMultiplier = 1;
  let isCrit = false;
  let critMultiplier = 1;

  if (knightClass === 'duelist') {
    // Kiếm Sĩ Phản Xạ: thưởng chuỗi +10%/stack (tối đa +50%), nổ Chí Mạng Phản Xạ khi trả lời nhanh (<= 35% thời gian) hoặc streak >= 4
    streakMultiplier = 1 + Math.min(0.5, safeStreak * 0.1);
    isCrit = speedRatio >= 0.65 || safeStreak >= 4;
    critMultiplier = isCrit ? 1.35 : 1;
  } else if (knightClass === 'arcanist') {
    // Pháp Sư Cổ Ngữ: +8% uy lực phép cơ bản, thưởng chuỗi +10%/stack (tối đa +50%), nổ Chí Mạng Cổ Ngữ từ chuỗi >= 2 hoặc siêu tốc >= 80%
    classMultiplier = 1.08;
    streakMultiplier = 1 + Math.min(0.5, safeStreak * 0.1);
    isCrit = safeStreak >= 2 || speedRatio >= 0.8;
    critMultiplier = isCrit ? 1.35 : 1;
  } else {
    // Học Giả Bền Bỉ: hệ số chuỗi bền bỉ cao hơn (+12%/stack, tối đa +60%), nổ Chí Mạng Uyên Bác khi đạt chuỗi >= 3 hoặc tốc độ >= 75%
    streakMultiplier = 1 + Math.min(0.6, safeStreak * 0.12);
    isCrit = safeStreak >= 3 || speedRatio >= 0.75;
    critMultiplier = isCrit ? 1.3 : 1;
  }

  const rawDamage =
    (baseDamage + speedBonus) *
    classMultiplier *
    streakMultiplier *
    critMultiplier;

  return {
    damage: Math.max(100, Math.round(rawDamage)),
    isCrit,
  };
}

function parseCorrectIndexToken(rawToken: string | undefined): number {
  const token = String(rawToken ?? '').trim().toUpperCase();
  if (!token) return 0;
  if (token === 'A') return 0;
  if (token === 'B') return 1;
  if (token === 'C') return 2;
  if (token === 'D') return 3;

  const num = Number(token);
  if (Number.isInteger(num)) {
    if (num >= 0 && num <= 3) return num;
    if (num === 4) return 3;
  }
  return 0;
}

/**
 * Phân tích danh sách câu hỏi / từ vựng do giáo viên dán nhanh (100% cục bộ, không cần AI):
 * - Dạng 1 (Trắc nghiệm 4 lựa chọn): `question | A | B | C | D | correctIndex` (correctIndex hỗ trợ 0..3 hoặc A..D)
 * - Dạng 2 (Cặp từ vựng): `word | meaning` (tự động sinh câu hỏi trắc nghiệm + 3 phương án nhiễu từ các dòng còn lại)
 */
export function parseCustomClassroomLines(rawText: string): ClassroomQuestion[] {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return [];
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#') && !line.startsWith('//'));

  interface RawVocabPair {
    order: number;
    word: string;
    meaning: string;
    explanation?: string;
  }

  interface OrderedQuestionSlot {
    order: number;
    question?: ClassroomQuestion;
    vocab?: RawVocabPair;
  }

  const slots: OrderedQuestionSlot[] = [];
  const vocabPairs: RawVocabPair[] = [];

  for (let i = 0; i < lines.length && slots.length < 50; i += 1) {
    const line = lines[i];
    const delimiter = line.includes('|') ? '|' : line.includes('\t') ? '\t' : null;
    if (!delimiter) continue;

    const parts = line.split(delimiter).map((s) => s.trim());
    if (parts.length >= 5) {
      const prompt = parts[0];
      const options = parts.slice(1, 5).map((opt, idx) => opt || `Option ${idx + 1}`);
      if (!prompt || options.some((o) => !o.trim())) continue;

      const correctIndex = parseCorrectIndexToken(parts[5]);
      const explanation = parts[6]?.trim() || undefined;

      slots.push({
        order: i,
        question: {
          id: `custom_q_${i + 1}`,
          prompt,
          options,
          correctIndex,
          explanation,
          skillTag: 'custom',
        },
      });
    } else if (parts.length >= 2) {
      const cleanWord = parts[0].replace(/^\d+[.)]\s+/, '').trim();
      const cleanMeaning = parts[1].trim();
      if (!cleanWord || !cleanMeaning) continue;

      const pair: RawVocabPair = {
        order: i,
        word: cleanWord,
        meaning: cleanMeaning,
        explanation: parts[2]?.trim() || `${cleanWord}: ${cleanMeaning}`,
      };
      vocabPairs.push(pair);
      slots.push({ order: i, vocab: pair });
    }
  }

  if (slots.length === 0) {
    return [];
  }

  const allMeaningsPool: string[] = [];
  const seenMeanings = new Set<string>();
  for (const pair of vocabPairs) {
    const key = pair.meaning.toLowerCase();
    if (!seenMeanings.has(key)) {
      seenMeanings.add(key);
      allMeaningsPool.push(pair.meaning);
    }
  }
  for (const fb of FALLBACK_VOCAB_DISTRACTORS) {
    const key = fb.toLowerCase();
    if (!seenMeanings.has(key)) {
      seenMeanings.add(key);
      allMeaningsPool.push(fb);
    }
  }

  const questions: ClassroomQuestion[] = [];
  let vocabIdx = 0;

  for (let sIdx = 0; sIdx < slots.length; sIdx += 1) {
    const slot = slots[sIdx];
    if (slot.question) {
      questions.push({
        ...slot.question,
        id: `custom_q_${questions.length + 1}`,
      });
      continue;
    }

    if (slot.vocab) {
      const { word, meaning, explanation } = slot.vocab;
      const distractors: string[] = [];
      const candidateCount = allMeaningsPool.length;
      const startOffset = (vocabIdx + 1) % Math.max(1, candidateCount);

      for (let step = 0; step < candidateCount && distractors.length < 3; step += 1) {
        const candidate = allMeaningsPool[(startOffset + step) % candidateCount];
        if (
          candidate.toLowerCase() !== meaning.toLowerCase() &&
          !distractors.some((d) => d.toLowerCase() === candidate.toLowerCase())
        ) {
          distractors.push(candidate);
        }
      }

      while (distractors.length < 3) {
        distractors.push(`Phương án nhiễu ${distractors.length + 1}`);
      }

      const targetCorrectIdx = (vocabIdx * 3 + word.length) % 4;
      const options: string[] = [];
      let dCursor = 0;
      for (let optIdx = 0; optIdx < 4; optIdx += 1) {
        if (optIdx === targetCorrectIdx) {
          options.push(meaning);
        } else {
          options.push(distractors[dCursor]);
          dCursor += 1;
        }
      }

      questions.push({
        id: `custom_vocab_${questions.length + 1}`,
        prompt: `Từ vựng "${word}" có nghĩa phù hợp nhất là gì?`,
        options,
        correctIndex: targetCorrectIdx,
        explanation: explanation || `${word}: ${meaning}`,
        skillTag: 'vocab',
        focusWord: word,
      });

      vocabIdx += 1;
    }
  }

  return questions;
}

export function getClassroomPresetQuestions(
  presetId: string | undefined
): {
  preset: (typeof CLASSROOM_PRESET_DECKS)[ClassroomPresetId];
  questions: ClassroomQuestion[];
} {
  const key: ClassroomPresetId =
    presetId && presetId in CLASSROOM_PRESET_DECKS
      ? (presetId as ClassroomPresetId)
      : 'cefr_a2_b1';
  const preset = CLASSROOM_PRESET_DECKS[key];
  return {
    preset,
    questions: preset.questions.map((q) => ({
      ...q,
      options: [...q.options],
    })),
  };
}

export interface ClassroomAggregateSessionInput {
  roomCode: string;
  title: string;
  bossName: string;
  bossArchetype: string;
  bossMaxHp: number;
  questions: ClassroomQuestion[];
}

/**
 * Tổng hợp báo cáo kết quả trận Đấu Trường Lớp Học:
 * - Bảng xếp hạng học viên (ưu tiên Tổng sát thương giảm dần, phụ theo Tốc độ trung bình tăng dần).
 * - Tỷ lệ chính xác chung toàn lớp.
 * - Danh sách câu hỏi cả lớp sai nhiều nhất (sắp xếp theo tỷ lệ sai giảm dần).
 */
export function aggregateClassroomReport(
  session: ClassroomAggregateSessionInput,
  submissions: readonly ClassroomSubmission[]
): ClassroomReport {
  const safeMaxHp = Math.max(1, Math.round(Number(session.bossMaxHp) || 1200));
  const questions = Array.isArray(session.questions) ? session.questions : [];

  // Khử trùng lặp an toàn theo (studentId, questionIndex)
  const seenSubmissionKeys = new Set<string>();
  const uniqueSubmissions: ClassroomSubmission[] = [];

  for (const sub of submissions ?? []) {
    if (!sub || typeof sub.studentId !== 'string' || !sub.studentId.trim()) {
      continue;
    }
    const qIdx = Number(sub.questionIndex);
    if (!Number.isInteger(qIdx) || qIdx < 0) continue;

    const dedupeKey = `${sub.studentId.trim()}::${qIdx}`;
    if (seenSubmissionKeys.has(dedupeKey)) continue;
    seenSubmissionKeys.add(dedupeKey);
    uniqueSubmissions.push(sub);
  }

  interface StudentAccumulator {
    studentId: string;
    studentName: string;
    knightClass: ClassroomKnightClass;
    totalDamage: number;
    correctCount: number;
    answeredCount: number;
    totalResponseMs: number;
  }

  const studentMap = new Map<string, StudentAccumulator>();
  const questionStatsMap = new Map<
    number,
    { totalAttempts: number; wrongCount: number }
  >();

  let totalDamage = 0;
  let totalCorrect = 0;

  for (const sub of uniqueSubmissions) {
    const sid = sub.studentId.trim();
    const dmg = Math.max(0, Math.round(Number(sub.damageDealt) || 0));
    const respMs = Math.max(0, Math.round(Number(sub.responseMs) || 0));
    const correct = Boolean(sub.isCorrect);

    totalDamage += dmg;
    if (correct) {
      totalCorrect += 1;
    }

    const existing = studentMap.get(sid);
    const kClass: ClassroomKnightClass =
      sub.knightClass === 'arcanist' || sub.knightClass === 'scholar'
        ? sub.knightClass
        : 'duelist';

    if (!existing) {
      studentMap.set(sid, {
        studentId: sid,
        studentName: sub.studentName?.trim() || 'Hiệp Sĩ',
        knightClass: kClass,
        totalDamage: dmg,
        correctCount: correct ? 1 : 0,
        answeredCount: 1,
        totalResponseMs: respMs,
      });
    } else {
      existing.totalDamage += dmg;
      existing.correctCount += correct ? 1 : 0;
      existing.answeredCount += 1;
      existing.totalResponseMs += respMs;
      if (sub.studentName?.trim()) {
        existing.studentName = sub.studentName.trim();
      }
      existing.knightClass = kClass;
    }

    const qStat = questionStatsMap.get(sub.questionIndex) ?? {
      totalAttempts: 0,
      wrongCount: 0,
    };
    qStat.totalAttempts += 1;
    if (!correct) {
      qStat.wrongCount += 1;
    }
    questionStatsMap.set(sub.questionIndex, qStat);
  }

  const leaderboardRaw = Array.from(studentMap.values()).map((acc) => ({
    studentId: acc.studentId,
    studentName: acc.studentName,
    knightClass: acc.knightClass,
    totalDamage: acc.totalDamage,
    correctCount: acc.correctCount,
    answeredCount: acc.answeredCount,
    accuracy:
      acc.answeredCount > 0
        ? Math.round((acc.correctCount / acc.answeredCount) * 1000) / 10
        : 0,
    avgResponseMs:
      acc.answeredCount > 0
        ? Math.round(acc.totalResponseMs / acc.answeredCount)
        : 0,
  }));

  leaderboardRaw.sort((a, b) => {
    if (b.totalDamage !== a.totalDamage) return b.totalDamage - a.totalDamage;
    if (a.avgResponseMs !== b.avgResponseMs) {
      return a.avgResponseMs - b.avgResponseMs;
    }
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return a.studentName.localeCompare(b.studentName);
  });

  const leaderboard: ClassroomLeaderboardEntry[] = leaderboardRaw.map(
    (entry, index) => ({
      rank: index + 1,
      ...entry,
    })
  );

  const topMissedQuestions: ClassroomMissedQuestionStat[] = [];
  for (let qIdx = 0; qIdx < questions.length; qIdx += 1) {
    const q = questions[qIdx];
    const stat = questionStatsMap.get(qIdx);
    if (!stat || stat.totalAttempts === 0 || stat.wrongCount === 0) continue;

    const wrongRate =
      Math.round((stat.wrongCount / stat.totalAttempts) * 1000) / 10;
    const safeCorrectIdx =
      Number.isInteger(q.correctIndex) &&
      q.correctIndex >= 0 &&
      q.correctIndex < q.options.length
        ? q.correctIndex
        : 0;

    topMissedQuestions.push({
      questionIndex: qIdx,
      prompt: q.prompt,
      correctOption: q.options[safeCorrectIdx] ?? '',
      correctIndex: safeCorrectIdx,
      totalAttempts: stat.totalAttempts,
      wrongCount: stat.wrongCount,
      wrongRate,
      explanation: q.explanation,
      focusWord: q.focusWord,
    });
  }

  topMissedQuestions.sort((a, b) => {
    if (b.wrongRate !== a.wrongRate) return b.wrongRate - a.wrongRate;
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    return a.questionIndex - b.questionIndex;
  });

  const bossCurrentHp = Math.max(0, safeMaxHp - totalDamage);
  const bossDefeated = bossCurrentHp === 0;
  const totalSubmissions = uniqueSubmissions.length;
  const classAccuracy =
    totalSubmissions > 0
      ? Math.round((totalCorrect / totalSubmissions) * 1000) / 10
      : 0;

  return {
    roomCode: session.roomCode,
    title: session.title,
    bossName: session.bossName,
    bossArchetype: session.bossArchetype,
    bossMaxHp: safeMaxHp,
    bossCurrentHp,
    bossDefeated,
    totalDamage,
    totalQuestions: questions.length,
    totalSubmissions,
    classAccuracy,
    participantCount: leaderboard.length,
    leaderboard,
    topMissedQuestions,
    generatedAt: new Date().toISOString(),
  };
}

const CSV_FORMULA_PREFIXES = new Set(['=', '+', '-', '@']);

/**
 * Làm sạch 1 ô CSV:
 * - Chống CSV Formula Injection trên Excel / Google Sheets (thêm dấu nháy đơn `'` nếu bắt đầu bằng `=`, `+`, `-`, `@`).
 * - Escape dấu ngoặc kép `"` thành `""` và bọc trong `"..."` nếu chứa dấu phẩy, ngoặc kép hoặc xuống dòng.
 */
export function sanitizeClassroomCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = String(value);

  const trimmedLeft = str.replace(/^[\t\r\n ]+/, '');
  if (
    (str.length > 0 && CSV_FORMULA_PREFIXES.has(str[0])) ||
    (trimmedLeft.length > 0 && CSV_FORMULA_PREFIXES.has(trimmedLeft[0]))
  ) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function encodeCsvRow(cells: readonly unknown[]): string {
  return cells.map((cell) => sanitizeClassroomCsvCell(cell)).join(',');
}

/**
 * Xuất chuỗi báo cáo CSV chuẩn kèm UTF-8 BOM (`\uFEFF`) để Microsoft Excel hiển thị đúng tiếng Việt
 * và chống CSV Formula Injection cho mọi trường dữ liệu do người dùng nhập.
 */
export function buildClassroomReportCsv(report: ClassroomReport): string {
  const rows: string[] = [];

  rows.push(encodeCsvRow(['LexiQuest Classroom Arena Report']));
  rows.push(encodeCsvRow(['Room Code', report.roomCode]));
  rows.push(encodeCsvRow(['Session Title', report.title]));
  rows.push(encodeCsvRow(['Boss', report.bossName]));
  rows.push(
    encodeCsvRow([
      'Boss Outcome',
      report.bossDefeated ? 'DEFEATED (VICTORY)' : 'SURVIVED',
    ])
  );
  rows.push(
    encodeCsvRow([
      'Boss HP',
      `${report.bossCurrentHp} / ${report.bossMaxHp}`,
    ])
  );
  rows.push(encodeCsvRow(['Total Damage', report.totalDamage]));
  rows.push(encodeCsvRow(['Class Accuracy (%)', report.classAccuracy]));
  rows.push(encodeCsvRow(['Participants', report.participantCount]));
  rows.push('');

  rows.push(
    encodeCsvRow([
      'Rank',
      'Student Name',
      'Knight Class',
      'Total Damage',
      'Correct Answers',
      'Questions Answered',
      'Accuracy (%)',
      'Avg Speed (ms)',
    ])
  );

  for (const entry of report.leaderboard) {
    rows.push(
      encodeCsvRow([
        entry.rank,
        entry.studentName,
        entry.knightClass,
        entry.totalDamage,
        entry.correctCount,
        entry.answeredCount,
        entry.accuracy,
        entry.avgResponseMs,
      ])
    );
  }

  rows.push('');
  rows.push(
    encodeCsvRow([
      'Question #',
      'Missed Question Prompt',
      'Correct Answer',
      'Wrong Count',
      'Total Attempts',
      'Wrong Rate (%)',
    ])
  );

  for (const missed of report.topMissedQuestions) {
    rows.push(
      encodeCsvRow([
        missed.questionIndex + 1,
        missed.prompt,
        missed.correctOption,
        missed.wrongCount,
        missed.totalAttempts,
        missed.wrongRate,
      ])
    );
  }

  return `\uFEFF${rows.join('\r\n')}\r\n`;
}
