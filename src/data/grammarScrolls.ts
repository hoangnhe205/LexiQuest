export type GrammarScrollTier = 'communication' | 'toeic' | 'academic_it';

export type GrammarBugCategory =
  | 'tense'
  | 'agreement'
  | 'preposition'
  | 'word_form'
  | 'collocation';

export interface GrammarScrollBug {
  category: GrammarBugCategory;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanationVi: string;
}

export interface GrammarScrollSegment {
  id: string;
  text: string;
  bug?: GrammarScrollBug;
}

export interface GrammarScrollDefinition {
  id: string;
  tier: GrammarScrollTier;
  titleVi: string;
  monsterNameVi: string;
  segments: GrammarScrollSegment[];
}

export interface GrammarTierMeta {
  id: GrammarScrollTier;
  labelVi: string;
  cefrTag: string;
  descriptionVi: string;
  accentColor: string;
}

export const GRAMMAR_TIER_META: Record<GrammarScrollTier, GrammarTierMeta> = {
  communication: {
    id: 'communication',
    labelVi: 'Giao Tiếp Đời Sống',
    cefrTag: 'A2 – B1',
    descriptionVi:
      'Săn lỗi chia thì, hòa hợp chủ-vị và giới từ thường gặp trong hội thoại và email hằng ngày.',
    accentColor: '#10b981',
  },
  toeic: {
    id: 'toeic',
    labelVi: 'TOEIC Công Sở (Part 5–6)',
    cefrTag: 'B1 – B2',
    descriptionVi:
      'Thanh tẩy các bẫy từ loại, cụm từ cố định và cấu trúc văn phòng kinh điển trong đề TOEIC.',
    accentColor: '#f59e0b',
  },
  academic_it: {
    id: 'academic_it',
    labelVi: 'Viết Học Thuật & IT',
    cefrTag: 'B2',
    descriptionVi:
      'Gỡ lời nguyền ngữ pháp trong báo cáo kỹ thuật, tài liệu kiến trúc phần mềm và bài luận học thuật.',
    accentColor: '#38bdf8',
  },
};

export const GRAMMAR_TIER_ORDER: readonly GrammarScrollTier[] = [
  'communication',
  'toeic',
  'academic_it',
];

export const GRAMMAR_BUG_CATEGORY_LABELS: Record<GrammarBugCategory, string> = {
  tense: 'Thì động từ',
  agreement: 'Hòa hợp Chủ – Vị',
  preposition: 'Giới từ',
  word_form: 'Từ loại (Word Form)',
  collocation: 'Cụm từ (Collocation)',
};

export const GRAMMAR_SCROLLS: readonly GrammarScrollDefinition[] = [
  // =========================================================================
  // TIER 1: COMMUNICATION (A2–B1) — 5 Scrolls
  // =========================================================================
  {
    id: 'comm_01',
    tier: 'communication',
    titleVi: 'Bức Thư Trễ Hẹn Quán Cà Phê',
    monsterNameVi: 'Bóng Ma Trễ Giờ',
    segments: [
      { id: 's1', text: 'Yesterday evening,' },
      {
        id: 's2',
        text: 'I go to the new coffee shop',
        bug: {
          category: 'tense',
          options: [
            'I went to the new coffee shop',
            'I am going to the new coffee shop',
            'I gone to the new coffee shop',
          ],
          correctIndex: 0,
          explanationVi: 'Có mốc thời gian quá khứ "Yesterday evening" nên phải chia quá khứ đơn "went".',
        },
      },
      { id: 's3', text: 'near the station to meet my sister.' },
      {
        id: 's4',
        text: 'She were waiting',
        bug: {
          category: 'agreement',
          options: [
            'She are waiting',
            'She was waiting',
            'She waiting',
          ],
          correctIndex: 1,
          explanationVi: 'Chủ ngữ số ít "She" đi với "was", không dùng "were".',
        },
      },
      { id: 's5', text: 'by the window with two warm cups.' },
      {
        id: 's6',
        text: 'I apologized about being late',
        bug: {
          category: 'preposition',
          options: [
            'I apologized with being late',
            'I apologized at being late',
            'I apologized for being late',
          ],
          correctIndex: 2,
          explanationVi: 'Cấu trúc chuẩn là "apologize for + V-ing/N" (xin lỗi vì điều gì).',
        },
      },
      { id: 's7', text: 'and we talked happily for an hour.' },
    ],
  },
  {
    id: 'comm_02',
    tier: 'communication',
    titleVi: 'Kế Hoạch Du Lịch Cuối Tuần',
    monsterNameVi: 'Yêu Tinh Lạc Đường',
    segments: [
      { id: 's1', text: 'Next Saturday, my friends and I plan' },
      {
        id: 's2',
        text: 'to do a trip',
        bug: {
          category: 'collocation',
          options: ['to take a trip', 'to tell a trip', 'to say a trip'],
          correctIndex: 0,
          explanationVi: 'Collocation tự nhiên là "take a trip" (đi du lịch/chuyến đi), không dùng "do a trip".',
        },
      },
      { id: 's3', text: 'to the coastal town.' },
      {
        id: 's4',
        text: 'Everyone are excited',
        bug: {
          category: 'agreement',
          options: ['Everyone am excited', 'Everyone is excited', 'Everyone be excited'],
          correctIndex: 1,
          explanationVi: 'Đại từ bất định "Everyone" luôn chia động từ số ít ("is").',
        },
      },
      { id: 's5', text: 'because the weather forecast looks sunny.' },
      {
        id: 's6',
        text: 'We will arrive to the beach',
        bug: {
          category: 'preposition',
          options: [
            'We will arrive at the beach',
            'We will arrive on the beach',
            'We will arrive for the beach',
          ],
          correctIndex: 0,
          explanationVi: 'Dùng "arrive at" cho địa điểm cụ thể nhỏ (như bãi biển, nhà ga), không dùng "arrive to".',
        },
      },
      { id: 's7', text: 'before nine in the morning.' },
    ],
  },
  {
    id: 'comm_03',
    tier: 'communication',
    titleVi: 'Thói Quen Học Tiếng Anh Mỗi Sáng',
    monsterNameVi: 'Lời Nguyền Lười Biếng',
    segments: [
      { id: 's1', text: 'Every morning before breakfast,' },
      {
        id: 's2',
        text: 'Minh listen to a short podcast',
        bug: {
          category: 'agreement',
          options: [
            'Minh listens to a short podcast',
            'Minh listening to a short podcast',
            'Minh are listening to a short podcast',
          ],
          correctIndex: 0,
          explanationVi: 'Thói quen hằng ngày với chủ ngữ ngôi thứ 3 số ít "Minh" cần thêm "-s" vào động từ ("listens").',
        },
      },
      { id: 's3', text: 'to warm up his ears.' },
      {
        id: 's4',
        text: 'He is very interesting in',
        bug: {
          category: 'word_form',
          options: [
            'He is very interest in',
            'He is very interestingly in',
            'He is very interested in',
          ],
          correctIndex: 2,
          explanationVi: 'Diễn tả cảm xúc/sự hứng thú của con người dùng tính từ đuôi -ed: "interested in".',
        },
      },
      { id: 's5', text: 'technology stories and travel blogs.' },
      {
        id: 's6',
        text: 'Since last month, he practiced',
        bug: {
          category: 'tense',
          options: [
            'Since last month, he has practiced',
            'Since last month, he will practice',
            'Since last month, he is practice',
          ],
          correctIndex: 0,
          explanationVi: 'Cụm "Since + mốc quá khứ" dùng thì hiện tại hoàn thành ("has practiced").',
        },
      },
      { id: 's7', text: 'for twenty minutes without skipping a day.' },
    ],
  },
  {
    id: 'comm_04',
    tier: 'communication',
    titleVi: 'Bữa Tối Gia Đình Ấm Cúng',
    monsterNameVi: 'Quỷ Gia Vị Hỗn Loạn',
    segments: [
      { id: 's1', text: 'Tonight our family is celebrating my mother’s birthday at home.' },
      {
        id: 's2',
        text: 'My father has make a delicious soup',
        bug: {
          category: 'tense',
          options: [
            'My father has made a delicious soup',
            'My father has making a delicious soup',
            'My father have made a delicious soup',
          ],
          correctIndex: 0,
          explanationVi: 'Hiện tại hoàn thành cần phân từ hai (V3): "has made", không dùng "has make".',
        },
      },
      { id: 's3', text: 'while my younger brother sets the table.' },
      {
        id: 's4',
        text: 'The living room smells wonderfully',
        bug: {
          category: 'word_form',
          options: [
            'The living room smells wonder',
            'The living room smells wonderful',
            'The living room smells wondered',
          ],
          correctIndex: 1,
          explanationVi: 'Sau động từ tri giác/liên kết "smell" dùng tính từ ("wonderful"), không dùng trạng từ.',
        },
      },
      { id: 's5', text: 'thanks to the fresh flowers on the shelf.' },
      {
        id: 's6',
        text: 'I am looking forward to see',
        bug: {
          category: 'preposition',
          options: [
            'I am looking forward to seeing',
            'I am looking forward to saw',
            'I am looking forward for seeing',
          ],
          correctIndex: 0,
          explanationVi: 'Trong "look forward to", "to" là giới từ nên động từ theo sau phải ở dạng V-ing ("seeing").',
        },
      },
      { id: 's7', text: 'her smile when she opens our gift.' },
    ],
  },
  {
    id: 'comm_05',
    tier: 'communication',
    titleVi: 'Nhật Ký Tập Thể Dục Công Viên',
    monsterNameVi: 'Hồn Ma Hụt Hơi',
    segments: [
      { id: 's1', text: 'Running in the park helps me stay healthy and focused.' },
      {
        id: 's2',
        text: 'Last week I didn’t went jogging',
        bug: {
          category: 'tense',
          options: [
            'Last week I didn’t go jogging',
            'Last week I wasn’t go jogging',
            'Last week I don’t went jogging',
          ],
          correctIndex: 0,
          explanationVi: 'Sau trợ động từ "didn’t" luôn dùng động từ nguyên mẫu không "to": "didn’t go".',
        },
      },
      { id: 's3', text: 'because of the heavy storm.' },
      {
        id: 's4',
        text: 'This morning I made a quick decision',
        bug: undefined,
      },
      {
        id: 's5',
        text: 'to wake up early on six o’clock',
        bug: {
          category: 'preposition',
          options: [
            'to wake up early in six o’clock',
            'to wake up early by six o’clock',
            'to wake up early at six o’clock',
          ],
          correctIndex: 2,
          explanationVi: 'Trước giờ cụ thể luôn dùng giới từ "at" ("at six o’clock").',
        },
      },
      { id: 's6', text: 'and stretch carefully.' },
      {
        id: 's7',
        text: 'Now my legs feels much stronger',
        bug: {
          category: 'agreement',
          options: [
            'Now my legs feel much stronger',
            'Now my legs is feeling much stronger',
            'Now my legs feeling much stronger',
          ],
          correctIndex: 0,
          explanationVi: 'Chủ ngữ số nhiều "my legs" đi với động từ nguyên thể "feel".',
        },
      },
      { id: 's8', text: 'than they did a month ago.' },
    ],
  },

  // =========================================================================
  // TIER 2: TOEIC PART 5–6 (B1–B2) — 5 Scrolls
  // =========================================================================
  {
    id: 'toeic_01',
    tier: 'toeic',
    titleVi: 'Thông Báo Bảo Trì Văn Phòng',
    monsterNameVi: 'Quan Chấp Bút TOEIC',
    segments: [
      { id: 's1', text: 'Please be advised that the maintenance team will inspect the elevators' },
      {
        id: 's2',
        text: 'on Friday morning very careful',
        bug: {
          category: 'word_form',
          options: [
            'on Friday morning very carefully',
            'on Friday morning very care',
            'on Friday morning very carefulness',
          ],
          correctIndex: 0,
          explanationVi: 'Cần trạng từ "carefully" để bổ nghĩa cho động từ "inspect".',
        },
      },
      { id: 's3', text: 'between 7:00 AM and 9:00 AM.' },
      {
        id: 's4',
        text: 'All employee are encouraged',
        bug: {
          category: 'agreement',
          options: [
            'All employee is encouraged',
            'All employees are encouraged',
            'All employees was encouraged',
          ],
          correctIndex: 1,
          explanationVi: 'Sau "All" với danh từ đếm được cần dạng số nhiều "All employees" để hòa hợp với "are".',
        },
      },
      { id: 's5', text: 'to use the east staircase during this period.' },
      {
        id: 's6',
        text: 'We appreciate your patient',
        bug: {
          category: 'word_form',
          options: [
            'We appreciate your patiently',
            'We appreciate your patients',
            'We appreciate your patience',
          ],
          correctIndex: 2,
          explanationVi: 'Sau tính từ sở hữu "your" cần danh từ chỉ sự kiên nhẫn: "patience".',
        },
      },
      { id: 's7', text: 'while we upgrade building safety.' },
    ],
  },
  {
    id: 'toeic_02',
    tier: 'toeic',
    titleVi: 'Email Xác Nhận Đơn Hàng B2B',
    monsterNameVi: 'Thủ Quỹ Hóa Đơn Nguyền',
    segments: [
      { id: 's1', text: 'Thank you for placing an order with Northstar Supplies.' },
      {
        id: 's2',
        text: 'Your shipment have already left',
        bug: {
          category: 'agreement',
          options: [
            'Your shipment has already left',
            'Your shipment are already left',
            'Your shipment leaving',
          ],
          correctIndex: 0,
          explanationVi: 'Danh từ số ít "Your shipment" phải đi với trợ động từ "has".',
        },
      },
      { id: 's3', text: 'our central warehouse in Busan.' },
      {
        id: 's4',
        text: 'In case of any delay, please do a call',
        bug: {
          category: 'collocation',
          options: [
            'In case of any delay, please build a call',
            'In case of any delay, please make a call',
            'In case of any delay, please say a call',
          ],
          correctIndex: 1,
          explanationVi: 'Cụm từ chuẩn trong tiếng Anh thương mại là "make a call", không dùng "do a call".',
        },
      },
      { id: 's5', text: 'to our support desk with your invoice code.' },
      {
        id: 's6',
        text: 'Customers are responsible of checking',
        bug: {
          category: 'preposition',
          options: [
            'Customers are responsible for checking',
            'Customers are responsible with checking',
            'Customers are responsible to checking',
          ],
          correctIndex: 0,
          explanationVi: 'Tính từ "responsible" đi với giới từ "for": "be responsible for + V-ing".',
        },
      },
      { id: 's7', text: 'the package quantity upon delivery.' },
    ],
  },
  {
    id: 'toeic_03',
    tier: 'toeic',
    titleVi: 'Thư Mời Hội Thảo Khách Hàng',
    monsterNameVi: 'Bóng Ma Hội Nghị',
    segments: [
      { id: 's1', text: 'Apex Consulting is delighted to invite you to our annual summit.' },
      {
        id: 's2',
        text: 'The keynote speaker will discuss about',
        bug: {
          category: 'preposition',
          options: [
            'The keynote speaker will discuss',
            'The keynote speaker will discuss on',
            'The keynote speaker will discuss for',
          ],
          correctIndex: 0,
          explanationVi: '"Discuss" là ngoại động từ đi trực tiếp với tân ngữ, không thêm "about".',
        },
      },
      { id: 's3', text: 'emerging retail strategies across Asia.' },
      {
        id: 's4',
        text: 'Because seats are limit,',
        bug: {
          category: 'word_form',
          options: [
            'Because seats are limitation,',
            'Because seats are limiting,',
            'Because seats are limited,',
          ],
          correctIndex: 2,
          explanationVi: 'Cần tính từ bị động "limited" (có giới hạn) sau động từ to-be "are".',
        },
      },
      { id: 's5', text: 'early registration is strongly advised.' },
      {
        id: 's6',
        text: 'Each attendee who register before May 5',
        bug: {
          category: 'agreement',
          options: [
            'Each attendee who registers before May 5',
            'Each attendee who registering before May 5',
            'Each attendee who are register before May 5',
          ],
          correctIndex: 0,
          explanationVi: '"Each attendee" là chủ ngữ số ít nên động từ trong mệnh đề quan hệ phải thêm "-s": "registers".',
        },
      },
      { id: 's7', text: 'will receive a complimentary workshop handbook.' },
    ],
  },
  {
    id: 'toeic_04',
    tier: 'toeic',
    titleVi: 'Báo Cáo Doanh Thu Quý III',
    monsterNameVi: 'Kiểm Toán Viên Hắc Ám',
    segments: [
      { id: 's1', text: 'During the third quarter, regional sales rose by twelve percent.' },
      {
        id: 's2',
        text: 'The marketing division achieves strong growth',
        bug: {
          category: 'tense',
          options: [
            'The marketing division achieved strong growth',
            'The marketing division achieving strong growth',
            'The marketing division will achieved strong growth',
          ],
          correctIndex: 0,
          explanationVi: 'Đoạn báo cáo đang tường thuật kết quả quý 3 đã qua ("rose") nên cần chia quá khứ đơn "achieved".',
        },
      },
      { id: 's3', text: 'after launching the loyalty app.' },
      {
        id: 's4',
        text: 'However, operational costs increased significant',
        bug: {
          category: 'word_form',
          options: [
            'However, operational costs increased significance',
            'However, operational costs increased significantly',
            'However, operational costs increased signify',
          ],
          correctIndex: 1,
          explanationVi: 'Bổ nghĩa cho động từ "increased" phải dùng trạng từ "significantly".',
        },
      },
      { id: 's5', text: 'due to higher shipping fees.' },
      {
        id: 's6',
        text: 'Management plans to take a final decision',
        bug: {
          category: 'collocation',
          options: [
            'Management plans to make a final decision',
            'Management plans to do a final decision',
            'Management plans to put a final decision',
          ],
          correctIndex: 0,
          explanationVi: 'Collocation chuẩn trong TOEIC là "make a decision" (đưa ra quyết định).',
        },
      },
      { id: 's7', text: 'on next year’s budget by Friday.' },
    ],
  },
  {
    id: 'toeic_05',
    tier: 'toeic',
    titleVi: 'Chính Sách Làm Việc Linh Hoạt',
    monsterNameVi: 'Ác Linh Nội Quy',
    segments: [
      { id: 's1', text: 'Starting next Monday, full-time staff may work remotely two days a week.' },
      {
        id: 's2',
        text: 'Employees must comply to',
        bug: {
          category: 'preposition',
          options: [
            'Employees must comply with',
            'Employees must comply on',
            'Employees must comply at',
          ],
          correctIndex: 0,
          explanationVi: 'Cụm động từ cố định là "comply with" (tuân thủ quy định).',
        },
      },
      { id: 's3', text: 'all data security guidelines while working off-site.' },
      {
        id: 's4',
        text: 'A list of approved tools are posted',
        bug: {
          category: 'agreement',
          options: [
            'A list of approved tools were posted',
            'A list of approved tools be posted',
            'A list of approved tools is posted',
          ],
          correctIndex: 2,
          explanationVi: 'Chủ ngữ chính là danh từ số ít "A list", không phải "tools" -> chia "is posted".',
        },
      },
      { id: 's5', text: 'on the company intranet portal.' },
      {
        id: 's6',
        text: 'If you have any questions, contact HR for detail information',
        bug: {
          category: 'word_form',
          options: [
            'If you have any questions, contact HR for detailed information',
            'If you have any questions, contact HR for detailing information',
            'If you have any questions, contact HR for detailly information',
          ],
          correctIndex: 0,
          explanationVi: 'Trước danh từ "information" cần tính từ "detailed" (chi tiết).',
        },
      },
      { id: 's7', text: 'before submitting your schedule.' },
    ],
  },

  // =========================================================================
  // TIER 3: ACADEMIC & IT (B2) — 5 Scrolls
  // =========================================================================
  {
    id: 'acad_01',
    tier: 'academic_it',
    titleVi: 'Báo Cáo Sự Cố Hệ Thống Production',
    monsterNameVi: 'Rồng Lỗi Production',
    segments: [
      { id: 's1', text: 'At 02:15 UTC, the checkout API experienced a sudden latency spike.' },
      {
        id: 's2',
        text: 'A large number of requests was dropped',
        bug: {
          category: 'agreement',
          options: [
            'A large number of requests were dropped',
            'A large number of requests is dropped',
            'A large number of requests has dropped',
          ],
          correctIndex: 0,
          explanationVi: 'Cấu trúc "A number of + N số nhiều" luôn đi với động từ số nhiều ("were dropped").',
        },
      },
      { id: 's3', text: 'when the cache cluster ran out of memory.' },
      {
        id: 's4',
        text: 'Engineers quickly did an investigation',
        bug: {
          category: 'collocation',
          options: [
            'Engineers quickly spoke an investigation',
            'Engineers quickly conducted an investigation',
            'Engineers quickly built an investigation',
          ],
          correctIndex: 1,
          explanationVi: 'Trong văn phong kỹ thuật/học thuật, dùng collocation "conduct an investigation".',
        },
      },
      { id: 's5', text: 'and rolled back the faulty release.' },
      {
        id: 's6',
        text: 'The service depends heavily of automated health checks',
        bug: {
          category: 'preposition',
          options: [
            'The service depends heavily on automated health checks',
            'The service depends heavily in automated health checks',
            'The service depends heavily at automated health checks',
          ],
          correctIndex: 0,
          explanationVi: 'Động từ "depend" luôn đi với giới từ "on" ("depend on").',
        },
      },
      { id: 's7', text: 'to prevent cascading failures.' },
    ],
  },
  {
    id: 'acad_02',
    tier: 'academic_it',
    titleVi: 'Đề Xuất Kiến Trúc Microservices',
    monsterNameVi: 'Golem Cổ Chai Kiến Trúc',
    segments: [
      { id: 's1', text: 'Splitting the monolith into modular services offers clear benefits.' },
      {
        id: 's2',
        text: 'This approach improves system scalable',
        bug: {
          category: 'word_form',
          options: [
            'This approach improves system scalability',
            'This approach improves system scalably',
            'This approach improves system scaled',
          ],
          correctIndex: 0,
          explanationVi: 'Sau động từ "improves" và danh từ bổ nghĩa "system" cần danh từ "scalability" (khả năng mở rộng).',
        },
      },
      { id: 's3', text: 'and isolates team deployments.' },
      {
        id: 's4',
        text: 'By the end of next quarter, the backend team migrates',
        bug: {
          category: 'tense',
          options: [
            'By the end of next quarter, the backend team migrated',
            'By the end of next quarter, the backend team has migrated',
            'By the end of next quarter, the backend team will have migrated',
          ],
          correctIndex: 2,
          explanationVi: 'Cụm "By + mốc thời gian tương lai" dùng tương lai hoàn thành ("will have migrated").',
        },
      },
      { id: 's5', text: 'all billing endpoints to the new cluster.' },
      {
        id: 's6',
        text: 'Close attention must be paid on observability',
        bug: {
          category: 'preposition',
          options: [
            'Close attention must be paid to observability',
            'Close attention must be paid for observability',
            'Close attention must be paid at observability',
          ],
          correctIndex: 0,
          explanationVi: 'Cụm cố định là "pay attention to" (bị động: "attention must be paid to").',
        },
      },
      { id: 's7', text: 'so latency bottlenecks stay visible.' },
    ],
  },
  {
    id: 'acad_03',
    tier: 'academic_it',
    titleVi: 'Tóm Tắt Nghiên Cứu Trí Tuệ Nhân Tạo',
    monsterNameVi: 'Ma Thuật Dữ Liệu Nhiễu',
    segments: [
      { id: 's1', text: 'Recent studies examine how adaptive feedback supports language learners.' },
      {
        id: 's2',
        text: 'The data collected from five hundred students suggest',
        bug: {
          category: 'agreement',
          options: [
            'The evidence collected from five hundred students suggests',
            'The data collected from five hundred students suggesting',
            'The evidence collected from five hundred students are suggest',
          ],
          correctIndex: 0,
          explanationVi: 'Danh từ không đếm được "evidence" chia động từ số ít "suggests" (sửa rõ ràng và chuẩn học thuật).',
        },
      },
      { id: 's3', text: 'that immediate spoken feedback boosts retention.' },
      {
        id: 's4',
        text: 'However, the model struggled to cope up with',
        bug: {
          category: 'preposition',
          options: [
            'However, the model struggled to cope about',
            'However, the model struggled to cope with',
            'However, the model struggled to cope for',
          ],
          correctIndex: 1,
          explanationVi: 'Cụm chuẩn là "cope with" (xử lý/đối phó với), không có "up".',
        },
      },
      { id: 's5', text: 'heavy background noise in crowded classrooms.' },
      {
        id: 's6',
        text: 'Future experiments will play a decisive effect',
        bug: {
          category: 'collocation',
          options: [
            'Future experiments will play a decisive role',
            'Future experiments will make a decisive role',
            'Future experiments will do a decisive effect',
          ],
          correctIndex: 0,
          explanationVi: 'Collocation chuẩn là "play a role" (đóng vai trò), còn "effect" đi với "have an effect".',
        },
      },
      { id: 's7', text: 'in refining acoustic noise filtering.' },
    ],
  },
  {
    id: 'acad_04',
    tier: 'academic_it',
    titleVi: 'Hướng Dẫn Review Mã Nguồn Bảo Mật',
    monsterNameVi: 'Bóng Ma Lỗ Hổng XSS',
    segments: [
      { id: 's1', text: 'Before merging any pull request, reviewers should verify input sanitization.' },
      {
        id: 's2',
        text: 'Neither the client nor the API gateway validate',
        bug: {
          category: 'agreement',
          options: [
            'Neither the client nor the API gateway validates',
            'Neither the client nor the API gateway validating',
            'Neither the client nor the API gateway are validate',
          ],
          correctIndex: 0,
          explanationVi: 'Với "Neither A nor B", động từ chia theo chủ ngữ gần hơn B ("the API gateway" số ít -> "validates").',
        },
      },
      { id: 's3', text: 'raw HTML payloads in the legacy module.' },
      {
        id: 's4',
        text: 'Such an oversight could create seriously vulnerabilities',
        bug: {
          category: 'word_form',
          options: [
            'Such an oversight could create serious vulnerabilities',
            'Such an oversight could create seriousness vulnerabilities',
            'Such an oversight could create series vulnerabilities',
          ],
          correctIndex: 0,
          explanationVi: 'Trước danh từ "vulnerabilities" phải dùng tính từ "serious", không dùng trạng từ "seriously".',
        },
      },
      { id: 's5', text: 'for authenticated users.' },
      {
        id: 's6',
        text: 'Since the patch was deployed, no incidents occurred',
        bug: {
          category: 'tense',
          options: [
            'Since the patch was deployed, no incidents will occur',
            'Since the patch was deployed, no incidents occurring',
            'Since the patch was deployed, no incidents have occurred',
          ],
          correctIndex: 2,
          explanationVi: 'Mệnh đề chính đi với "Since + quá khứ đơn" chia hiện tại hoàn thành ("have occurred").',
        },
      },
      { id: 's7', text: 'across any production region.' },
    ],
  },
  {
    id: 'acad_05',
    tier: 'academic_it',
    titleVi: 'Bài Luận Về Tự Học Suốt Đời',
    monsterNameVi: 'Học Giả Mất Phương Hướng',
    segments: [
      { id: 's1', text: 'In a rapidly evolving job market, continuous learning is indispensable.' },
      {
        id: 's2',
        text: 'Professionals who adapt quick to emerging tools',
        bug: {
          category: 'word_form',
          options: [
            'Professionals who adapt quickly to emerging tools',
            'Professionals who adapt quickness to emerging tools',
            'Professionals who adapt quicker to emerging tools',
          ],
          correctIndex: 0,
          explanationVi: 'Bổ nghĩa cho động từ "adapt" cần dùng trạng từ "quickly".',
        },
      },
      { id: 's3', text: 'often uncover stronger career opportunities.' },
      {
        id: 's4',
        text: 'Consistent practice has a profound impact for',
        bug: {
          category: 'preposition',
          options: [
            'Consistent practice has a profound impact in',
            'Consistent practice has a profound impact on',
            'Consistent practice has a profound impact with',
          ],
          correctIndex: 1,
          explanationVi: 'Danh từ "impact" đi với giới từ "on" ("have an impact on something").',
        },
      },
      { id: 's5', text: 'both problem-solving speed and analytical confidence.' },
      {
        id: 's6',
        text: 'Therefore, learners should do steady progress',
        bug: {
          category: 'collocation',
          options: [
            'Therefore, learners should make steady progress',
            'Therefore, learners should take steady progress',
            'Therefore, learners should hold steady progress',
          ],
          correctIndex: 0,
          explanationVi: 'Collocation chuẩn là "make progress" (đạt tiến bộ), không dùng "do progress".',
        },
      },
      {
        id: 's7',
        text: 'while everyone in their peer group encourage them',
        bug: {
          category: 'agreement',
          options: [
            'while everyone in their peer group are encouraging them',
            'while everyone in their peer group encouraging them',
            'while everyone in their peer group encourages them',
          ],
          correctIndex: 2,
          explanationVi: '"Everyone" là chủ ngữ số ít nên động từ hiện tại đơn phải chia "encourages".',
        },
      },
      { id: 's8', text: 'to stay curious every single week.' },
    ],
  },
];

export function getScrollsByTier(tier: GrammarScrollTier): GrammarScrollDefinition[] {
  return GRAMMAR_SCROLLS.filter((s) => s.tier === tier);
}

export function getScrollBugCount(scroll: GrammarScrollDefinition): number {
  return scroll.segments.filter((seg) => Boolean(seg.bug)).length;
}
