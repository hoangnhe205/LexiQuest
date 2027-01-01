/**
 * Rule-of-Three Cloze Encounters (Wave 37)
 * 12 encounters total: 8 English (ruin_diary / npc_testimony / labyrinth_scroll)
 * and 4 Eastern Archive encounters (2 Japanese N5–N4, 2 Chinese HSK 1–2).
 * Every target word follows the Law of Repetition (contextual clues in >= 2 clauses/sentences).
 */

export type ClozeLanguage = 'en' | 'ja' | 'zh';

export type ClozeCategory =
  | 'ruin_diary'
  | 'npc_testimony'
  | 'labyrinth_scroll'
  | 'eastern_archive';

export interface ClozeSlot {
  index: 0 | 1 | 2;
  answer: string;
  conceptId: string;
  meaningVi: string;
  meaningEn: string;
  readingHint?: string;
}

export type ClozeSegment =
  | { type: 'text'; value: string }
  | { type: 'slot'; slotIndex: 0 | 1 | 2 };

export interface ClozeWordBankItem {
  word: string;
  readingHint?: string;
}

export interface ClozeEncounter {
  id: string;
  language: ClozeLanguage;
  category: ClozeCategory;
  levelTag: string;
  titleVi: string;
  titleEn: string;
  segments: ClozeSegment[];
  slots: [ClozeSlot, ClozeSlot, ClozeSlot];
  wordBank: ClozeWordBankItem[];
  resolvedTextNative: string;
  resolvedTextVi: string;
  resolvedTextEn: string;
  rewardGold: number;
  rewardXp: number;
}

export const CLOZE_ENCOUNTERS: readonly ClozeEncounter[] = [
  // --- ENGLISH 1 ---
  {
    id: 'cloze-en-01',
    language: 'en',
    category: 'ruin_diary',
    levelTag: 'B1',
    titleVi: 'Nhật ký người giữ ngọn hải đăng cổ',
    titleEn: 'Keeper’s Ruin Diary',
    segments: [
      { type: 'text', value: 'Every night, thick sea fog tries to hide the coast, so I keep the brass ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: ' burning bright. Its warm beam gives sailors a clear warning against the jagged rocks. Last winter, a storm snapped our iron ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' before dawn, leaving our ship drifting helplessly toward the cliff. Only by keeping a calm ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' under pressure did the crew find the narrow channel home.' },
    ],
    slots: [
      {
        index: 0,
        answer: 'lantern',
        conceptId: 'en:lantern',
        meaningVi: 'đèn lồng / ngọn đèn hải đăng',
        meaningEn: 'portable light case / beacon lamp',
      },
      {
        index: 1,
        answer: 'anchor',
        conceptId: 'en:anchor',
        meaningVi: 'mỏ neo tàu',
        meaningEn: 'heavy iron hook that holds a ship',
      },
      {
        index: 2,
        answer: 'mind',
        conceptId: 'en:mind',
        meaningVi: 'tâm trí bình tĩnh',
        meaningEn: 'calm mental focus',
      },
    ],
    wordBank: [
      { word: 'lantern' },
      { word: 'anchor' },
      { word: 'mind' },
      { word: 'carpet' },
      { word: 'feather' },
      { word: 'saddle' },
    ],
    resolvedTextNative:
      'Every night, thick sea fog tries to hide the coast, so I keep the brass lantern burning bright. Its warm beam gives sailors a clear warning against the jagged rocks. Last winter, a storm snapped our iron anchor before dawn, leaving our ship drifting helplessly toward the cliff. Only by keeping a calm mind under pressure did the crew find the narrow channel home.',
    resolvedTextVi:
      'Mỗi đêm, sương biển dày đặc che khuất bờ biển nên tôi luôn giữ ngọn đèn đồng cháy sáng. Tia sáng ấm áp cảnh báo thủy thủ tránh khỏi những mỏm đá lởm chởm. Mùa đông năm ngoái, cơn bão làm đứt mỏ neo sắt trước rạng đông khiến con tàu trôi vô vọng về phía vách đá. Chỉ nhờ giữ tâm trí bình tĩnh dưới áp lực mà thủy thủ đoàn mới tìm được luồng hẹp trở về.',
    resolvedTextEn:
      'The keeper relies on a burning lantern against fog, an iron anchor to hold the ship, and a calm mind to navigate the storm.',
    rewardGold: 70,
    rewardXp: 55,
  },
  // --- ENGLISH 2 ---
  {
    id: 'cloze-en-02',
    language: 'en',
    category: 'npc_testimony',
    levelTag: 'B1',
    titleVi: 'Lời khai của Thợ Đồng Hồ Già',
    titleEn: 'The Clockmaker’s Testimony',
    segments: [
      { type: 'text', value: 'I never left the workshop until midnight because the grand bell needed a tiny gold ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: ' to turn smoothly. Without that toothed wheel, the clock hands stop completely. A hooded visitor claimed he only wanted to buy oil, yet he kept glancing at the locked ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' holding my blueprints. When the guard arrived, the stranger escaped and left a muddy ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' beside the back door that matched his left boot.' },
    ],
    slots: [
      {
        index: 0,
        answer: 'gear',
        conceptId: 'en:gear',
        meaningVi: 'bánh răng đồng hồ',
        meaningEn: 'toothed wheel in a machine',
      },
      {
        index: 1,
        answer: 'drawer',
        conceptId: 'en:drawer',
        meaningVi: 'ngăn kéo có khóa',
        meaningEn: 'sliding storage compartment',
      },
      {
        index: 2,
        answer: 'footprint',
        conceptId: 'en:footprint',
        meaningVi: 'dấu chân',
        meaningEn: 'mark left by a shoe or foot',
      },
    ],
    wordBank: [
      { word: 'gear' },
      { word: 'drawer' },
      { word: 'footprint' },
      { word: 'curtain' },
      { word: 'whistle' },
    ],
    resolvedTextNative:
      'I never left the workshop until midnight because the grand bell needed a tiny gold gear to turn smoothly. Without that toothed wheel, the clock hands stop completely. A hooded visitor claimed he only wanted to buy oil, yet he kept glancing at the locked drawer holding my blueprints. When the guard arrived, the stranger escaped and left a muddy footprint beside the back door that matched his left boot.',
    resolvedTextVi:
      'Tôi không rời xưởng trước nửa đêm vì chiếc chuông lớn cần một bánh răng vàng nhỏ để quay mượt mà. Thiếu bánh xe có răng ấy, kim đồng hồ sẽ ngừng hẳn. Một vị khách trùm mũ nói chỉ muốn mua dầu nhưng cứ liếc về ngăn kéo khóa đựng bản vẽ của tôi. Khi lính gác tới, kẻ lạ tẩu thoát và để lại một dấu chân lấm bùn cạnh cửa sau khớp với chiếc ủng trái của hắn.',
    resolvedTextEn:
      'A toothed gear drives the clock, blueprints stay inside a locked drawer, and a muddy footprint matches the stranger’s boot.',
    rewardGold: 75,
    rewardXp: 60,
  },
  // --- ENGLISH 3 ---
  {
    id: 'cloze-en-03',
    language: 'en',
    category: 'labyrinth_scroll',
    levelTag: 'B2',
    titleVi: 'Bí kíp Mê Cung: Luật Cân Bằng',
    titleEn: 'Labyrinth Scroll: Law of Balance',
    segments: [
      { type: 'text', value: 'If you rush ahead blindly, traps will punish haste; therefore, cultivate ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: ' and wait for the pendulum to swing clear. Listen to the hollow stones beneath your boots to detect a hidden ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' before stepping over the empty floor. Above all, share water with your ally, for mutual ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' outlasts any single sword in the dark.' },
    ],
    slots: [
      {
        index: 0,
        answer: 'patience',
        conceptId: 'en:patience',
        meaningVi: 'sự kiên nhẫn',
        meaningEn: 'calm ability to wait',
      },
      {
        index: 1,
        answer: 'pit',
        conceptId: 'en:pit',
        meaningVi: 'hố bẫy sâu',
        meaningEn: 'deep hidden hole in the ground',
      },
      {
        index: 2,
        answer: 'trust',
        conceptId: 'en:trust',
        meaningVi: 'niềm tin lẫn nhau',
        meaningEn: 'confidence in one another',
      },
    ],
    wordBank: [
      { word: 'patience' },
      { word: 'pit' },
      { word: 'trust' },
      { word: 'envy' },
      { word: 'roof' },
      { word: 'noise' },
    ],
    resolvedTextNative:
      'If you rush ahead blindly, traps will punish haste; therefore, cultivate patience and wait for the pendulum to swing clear. Listen to the hollow stones beneath your boots to detect a hidden pit before stepping over the empty floor. Above all, share water with your ally, for mutual trust outlasts any single sword in the dark.',
    resolvedTextVi:
      'Nếu lao đi mù quáng, cạm bẫy sẽ trừng phạt sự vội vàng; vì vậy hãy rèn sự kiên nhẫn và đợi con lắc quét qua. Lắng nghe những phiến đá rỗng dưới chân để phát hiện hố bẫy ẩn trước khi bước qua khoảng sàn trống. Trên hết, hãy sẻ chia nước với đồng đội vì niềm tin lẫn nhau bền bỉ hơn bất kỳ thanh kiếm đơn độc nào trong bóng tối.',
    resolvedTextEn:
      'Waiting safely demands patience, hollow stones warn of a hidden pit, and sharing supplies builds mutual trust.',
    rewardGold: 80,
    rewardXp: 65,
  },
  // --- ENGLISH 4 ---
  {
    id: 'cloze-en-04',
    language: 'en',
    category: 'ruin_diary',
    levelTag: 'A2',
    titleVi: 'Trang sổ của Nhà Thực Vật Học',
    titleEn: 'Botanist’s Ruin Notebook',
    segments: [
      { type: 'text', value: 'Dry desert winds scorch the surface, yet a small green ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: ' survives by drinking morning dew. Its wide petals open after sunrise to catch warm ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' and turn it into sweet nectar. I packed three tiny ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' inside a clay jar so we can plant them in the meadow garden.' },
    ],
    slots: [
      {
        index: 0,
        answer: 'flower',
        conceptId: 'en:flower',
        meaningVi: 'bông hoa',
        meaningEn: 'blooming plant with petals',
      },
      {
        index: 1,
        answer: 'sunlight',
        conceptId: 'en:sunlight',
        meaningVi: 'ánh nắng mặt trời',
        meaningEn: 'bright light from the sun',
      },
      {
        index: 2,
        answer: 'seeds',
        conceptId: 'en:seeds',
        meaningVi: 'hạt giống',
        meaningEn: 'small grains used to grow plants',
      },
    ],
    wordBank: [
      { word: 'flower' },
      { word: 'sunlight' },
      { word: 'seeds' },
      { word: 'hammers' },
      { word: 'coins' },
    ],
    resolvedTextNative:
      'Dry desert winds scorch the surface, yet a small green flower survives by drinking morning dew. Its wide petals open after sunrise to catch warm sunlight and turn it into sweet nectar. I packed three tiny seeds inside a clay jar so we can plant them in the meadow garden.',
    resolvedTextVi:
      'Gió sa mạc khô rát thiêu đốt mặt đất, vậy mà một bông hoa nhỏ xanh tươi vẫn sống sót nhờ uống sương sớm. Những cánh hoa rộng mở ra sau bình minh để đón ánh nắng ấm áp và biến nó thành mật ngọt. Tôi đã cất ba hạt giống nhỏ trong hũ đất sét để gieo trong vườn thảo nguyên.',
    resolvedTextEn:
      'Petals and nectar reveal a flower, sunrise brings sunlight, and what you plant in a garden are seeds.',
    rewardGold: 60,
    rewardXp: 45,
  },
  // --- ENGLISH 5 ---
  {
    id: 'cloze-en-05',
    language: 'en',
    category: 'npc_testimony',
    levelTag: 'B1',
    titleVi: 'Bản tường trình của Thủ Thư Lưu Đày',
    titleEn: 'Exiled Librarian’s Report',
    segments: [
      { type: 'text', value: 'Someone smudged the ink across the ancient index, leaving each chapter title completely ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: ' to ordinary readers. Fortunately, I kept a backup copy sealed in wax beneath the oak ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' where visitors rarely kneel. Compare the original handwriting carefully to prove the forged note is a clever ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' written by the spy.' },
    ],
    slots: [
      {
        index: 0,
        answer: 'unreadable',
        conceptId: 'en:unreadable',
        meaningVi: 'không thể đọc được',
        meaningEn: 'too smudged or unclear to read',
      },
      {
        index: 1,
        answer: 'desk',
        conceptId: 'en:desk',
        meaningVi: 'bàn gỗ làm việc',
        meaningEn: 'writing table in a library',
      },
      {
        index: 2,
        answer: 'lie',
        conceptId: 'en:lie',
        meaningVi: 'lời nói dối / giả mạo',
        meaningEn: 'false statement meant to deceive',
      },
    ],
    wordBank: [
      { word: 'unreadable' },
      { word: 'desk' },
      { word: 'lie' },
      { word: 'bright' },
      { word: 'harbor' },
      { word: 'bridge' },
    ],
    resolvedTextNative:
      'Someone smudged the ink across the ancient index, leaving each chapter title completely unreadable to ordinary readers. Fortunately, I kept a backup copy sealed in wax beneath the oak desk where visitors rarely kneel. Compare the original handwriting carefully to prove the forged note is a clever lie written by the spy.',
    resolvedTextVi:
      'Ai đó đã làm nhòe mực khắp mục lục cổ khiến tiêu đề mỗi chương trở nên hoàn toàn không thể đọc được với người thường. May mắn thay, tôi giữ một bản sao niêm sáp dưới chiếc bàn gỗ sồi nơi khách hiếm khi cúi xuống. Hãy đối chiếu kỹ nét chữ gốc để chứng minh mảnh giấy giả mạo chỉ là lời nói dối tinh vi của tên gián điệp.',
    resolvedTextEn:
      'Smudged ink makes titles unreadable, the backup waits beneath the oak desk, and a forged note is a lie.',
    rewardGold: 75,
    rewardXp: 60,
  },
  // --- ENGLISH 6 ---
  {
    id: 'cloze-en-06',
    language: 'en',
    category: 'labyrinth_scroll',
    levelTag: 'B2',
    titleVi: 'Khắc chữ tại Cổng Gương',
    titleEn: 'Inscription at the Mirror Gate',
    segments: [
      { type: 'text', value: 'A silver pane shows your face yet reverses left and right; judge truth by action rather than mere ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: '. If the corridor echoes with false praise, stay humble and seek honest ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' from a trusted mentor. When you admit an error quickly, it becomes a stepping stone toward genuine ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: '.' },
    ],
    slots: [
      {
        index: 0,
        answer: 'reflection',
        conceptId: 'en:reflection',
        meaningVi: 'hình ảnh phản chiếu',
        meaningEn: 'mirrored image on a smooth surface',
      },
      {
        index: 1,
        answer: 'feedback',
        conceptId: 'en:feedback',
        meaningVi: 'phản hồi góp ý chân thành',
        meaningEn: 'constructive commentary on performance',
      },
      {
        index: 2,
        answer: 'wisdom',
        conceptId: 'en:wisdom',
        meaningVi: 'trí tuệ chân chính',
        meaningEn: 'deep judgment gained from experience',
      },
    ],
    wordBank: [
      { word: 'reflection' },
      { word: 'feedback' },
      { word: 'wisdom' },
      { word: 'panic' },
      { word: 'thunder' },
    ],
    resolvedTextNative:
      'A silver pane shows your face yet reverses left and right; judge truth by action rather than mere reflection. If the corridor echoes with false praise, stay humble and seek honest feedback from a trusted mentor. When you admit an error quickly, it becomes a stepping stone toward genuine wisdom.',
    resolvedTextVi:
      'Tấm kính bạc phản chiếu khuôn mặt bạn nhưng đảo ngược trái phải; hãy xét sự thật qua hành động thay vì chỉ hình ảnh phản chiếu. Nếu hành lang vang lên những lời khen giả tạo, hãy khiêm tốn tìm kiếm phản hồi chân thành từ người thầy đáng tin. Khi sớm nhận lỗi, sai lầm sẽ trở thành bước đệm đến trí tuệ chân chính.',
    resolvedTextEn:
      'A reversed mirror image is a reflection, mentors offer honest feedback, and learning from errors leads to wisdom.',
    rewardGold: 85,
    rewardXp: 70,
  },
  // --- ENGLISH 7 ---
  {
    id: 'cloze-en-07',
    language: 'en',
    category: 'ruin_diary',
    levelTag: 'B2',
    titleVi: 'Thư cuối của Kiến Trúc Sư Hắc Diện',
    titleEn: 'Obsidian Architect’s Final Letter',
    segments: [
      { type: 'text', value: 'We designed the underground river to carry fresh ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: ' into the tower so no siege could force us to surrender from thirst. Every stone archway shares the roof’s immense ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' evenly, preventing cracks during earthquakes. Should the upper seal weaken, strike the bell three times to trigger an immediate ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' toward the southern hill.' },
    ],
    slots: [
      {
        index: 0,
        answer: 'water',
        conceptId: 'en:water',
        meaningVi: 'nguồn nước sạch',
        meaningEn: 'liquid essential to prevent thirst',
      },
      {
        index: 1,
        answer: 'weight',
        conceptId: 'en:weight',
        meaningVi: 'trọng lượng đè nặng',
        meaningEn: 'heavy downward force',
      },
      {
        index: 2,
        answer: 'evacuation',
        conceptId: 'en:evacuation',
        meaningVi: 'cuộc sơ tán khẩn cấp',
        meaningEn: 'urgent organized departure from danger',
      },
    ],
    wordBank: [
      { word: 'water' },
      { word: 'weight' },
      { word: 'evacuation' },
      { word: 'smoke' },
      { word: 'melody' },
      { word: 'ribbon' },
    ],
    resolvedTextNative:
      'We designed the underground river to carry fresh water into the tower so no siege could force us to surrender from thirst. Every stone archway shares the roof’s immense weight evenly, preventing cracks during earthquakes. Should the upper seal weaken, strike the bell three times to trigger an immediate evacuation toward the southern hill.',
    resolvedTextVi:
      'Chúng tôi thiết kế con sông ngầm dẫn nước sạch vào tòa tháp để không cuộc vây hãm nào ép chúng tôi đầu hàng vì khát. Mỗi vòm đá san đều trọng lượng khổng lồ của mái vòm để chống nứt khi động đất. Nếu phong ấn phía trên suy yếu, hãy gióng chuông ba hồi để kích hoạt cuộc sơ tán ngay lập tức về ngọn đồi phía nam.',
    resolvedTextEn:
      'A river prevents thirst with water, stone arches distribute roof weight, and the alarm bell starts an evacuation.',
    rewardGold: 85,
    rewardXp: 70,
  },
  // --- ENGLISH 8 ---
  {
    id: 'cloze-en-08',
    language: 'en',
    category: 'npc_testimony',
    levelTag: 'A2',
    titleVi: 'Ghi chép của Người Gác Chợ',
    titleEn: 'Market Warden’s Log',
    segments: [
      { type: 'text', value: 'At sunrise, bakers pull warm loaves from the oven so the sweet ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: ' fills the narrow street. Buyers bring woven baskets and count their copper ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' before paying at the wooden stall. When evening rain begins, merchants fold their cloth ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' to keep spices dry overnight.' },
    ],
    slots: [
      {
        index: 0,
        answer: 'smell',
        conceptId: 'en:smell',
        meaningVi: 'hương thơm, mùi vị',
        meaningEn: 'scent carried in the air',
      },
      {
        index: 1,
        answer: 'coins',
        conceptId: 'en:coins',
        meaningVi: 'đồng xu tiền tệ',
        meaningEn: 'round metal money',
      },
      {
        index: 2,
        answer: 'tents',
        conceptId: 'en:tents',
        meaningVi: 'mái lều vải che mưa',
        meaningEn: 'foldable cloth shelters',
      },
    ],
    wordBank: [
      { word: 'smell' },
      { word: 'coins' },
      { word: 'tents' },
      { word: 'drums' },
      { word: 'ladders' },
    ],
    resolvedTextNative:
      'At sunrise, bakers pull warm loaves from the oven so the sweet smell fills the narrow street. Buyers bring woven baskets and count their copper coins before paying at the wooden stall. When evening rain begins, merchants fold their cloth tents to keep spices dry overnight.',
    resolvedTextVi:
      'Lúc bình minh, thợ bánh lấy những ổ bánh nóng ra khỏi lò khiến mùi thơm ngọt ngào lan khắp con phố hẹp. Người mua mang giỏ đan và đếm những đồng xu đồng trước khi trả tiền ở quầy gỗ. Khi mưa chiều bắt đầu, thương nhân gấp lại lều vải để giữ gia vị khô ráo suốt đêm.',
    resolvedTextEn:
      'Warm bread spreads a sweet smell, copper coins pay at stalls, and cloth tents shelter spices from rain.',
    rewardGold: 60,
    rewardXp: 45,
  },

  // --- JAPANESE 1 (N5–N4) ---
  {
    id: 'cloze-ja-01',
    language: 'ja',
    category: 'eastern_archive',
    levelTag: 'N5',
    titleVi: 'Nhật ký sân ga Kyoto (JLPT N5)',
    titleEn: 'Kyoto Station Diary (JLPT N5)',
    segments: [
      { type: 'text', value: '朝、電車に乗る前に ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: ' で切符を買いました。雨が降りそうなので、かばんの中に ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' を入れました。友達と昼ごはんを食べるために、おいしい ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' を探しています。' },
    ],
    slots: [
      {
        index: 0,
        answer: '駅',
        conceptId: 'ja:駅',
        meaningVi: 'nhà ga tàu',
        meaningEn: 'train station',
        readingHint: 'えき (eki)',
      },
      {
        index: 1,
        answer: '傘',
        conceptId: 'ja:傘',
        meaningVi: 'cây dù / ô che mưa',
        meaningEn: 'umbrella',
        readingHint: 'かさ (kasa)',
      },
      {
        index: 2,
        answer: '店',
        conceptId: 'ja:店',
        meaningVi: 'cửa hàng / quán ăn',
        meaningEn: 'shop / restaurant',
        readingHint: 'みせ (mise)',
      },
    ],
    wordBank: [
      { word: '駅', readingHint: 'えき (eki)' },
      { word: '傘', readingHint: 'かさ (kasa)' },
      { word: '店', readingHint: 'みせ (mise)' },
      { word: '山', readingHint: 'やま (yama)' },
      { word: '靴', readingHint: 'くつ (kutsu)' },
    ],
    resolvedTextNative:
      '朝、電車に乗る前に駅で切符を買いました。雨が降りそうなので、かばんの中に傘を入れました。友達と昼ごはんを食べるために、おいしい店を探しています。',
    resolvedTextVi:
      'Buổi sáng, trước khi lên tàu tôi đã mua vé tại nhà ga. Vì trời sắp mưa nên tôi bỏ cây dù vào trong cặp. Tôi đang tìm một quán ăn ngon để ăn trưa cùng bạn.',
    resolvedTextEn:
      'Before boarding the train I bought a ticket at the station, packed an umbrella for the rain, and searched for a tasty shop for lunch.',
    rewardGold: 75,
    rewardXp: 60,
  },
  // --- JAPANESE 2 (N4) ---
  {
    id: 'cloze-ja-02',
    language: 'ja',
    category: 'eastern_archive',
    levelTag: 'N4',
    titleVi: 'Ghi chú thư viện cổ (JLPT N4)',
    titleEn: 'Archive Library Note (JLPT N4)',
    segments: [
      { type: 'text', value: '明日のテストに向けて、静かな ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: ' で勉強しています。わからない漢字があれば、机の上の ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' を引いて意味を確認します。夜遅くなる前に、大切な ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' を忘れずにかばんにしまって帰ります。' },
    ],
    slots: [
      {
        index: 0,
        answer: '図書館',
        conceptId: 'ja:図書館',
        meaningVi: 'thư viện',
        meaningEn: 'library',
        readingHint: 'としょかん (toshokan)',
      },
      {
        index: 1,
        answer: '辞書',
        conceptId: 'ja:辞書',
        meaningVi: 'từ điển',
        meaningEn: 'dictionary',
        readingHint: 'じしょ (jisho)',
      },
      {
        index: 2,
        answer: '鍵',
        conceptId: 'ja:鍵',
        meaningVi: 'chìa khóa',
        meaningEn: 'key',
        readingHint: 'かぎ (kagi)',
      },
    ],
    wordBank: [
      { word: '図書館', readingHint: 'としょかん (toshokan)' },
      { word: '辞書', readingHint: 'じしょ (jisho)' },
      { word: '鍵', readingHint: 'かぎ (kagi)' },
      { word: '牛乳', readingHint: 'ぎゅうにゅう (gyūnyū)' },
      { word: '公園', readingHint: 'こうえん (kōen)' },
    ],
    resolvedTextNative:
      '明日のテストに向けて、静かな図書館で勉強しています。わからない漢字があれば、机の上の辞書を引いて意味を確認します。夜遅くなる前に、大切な鍵を忘れずにかばんにしまって帰ります。',
    resolvedTextVi:
      'Để chuẩn bị cho bài kiểm tra ngày mai, tôi đang học trong thư viện yên tĩnh. Nếu gặp Kanji không biết, tôi tra từ điển trên bàn để kiểm tra nghĩa. Trước khi trời tối muộn, tôi nhớ cất chiếc chìa khóa quan trọng vào cặp rồi mới về.',
    resolvedTextEn:
      'Studying quietly at the library, checking unfamiliar Kanji with a dictionary, and keeping the important key safe in my bag.',
    rewardGold: 85,
    rewardXp: 70,
  },

  // --- CHINESE 1 (HSK 1–2) ---
  {
    id: 'cloze-zh-01',
    language: 'zh',
    category: 'eastern_archive',
    levelTag: 'HSK 1',
    titleVi: 'Bưu thiếp buổi sáng ở Bắc Kinh (HSK 1)',
    titleEn: 'Morning Postcard from Beijing (HSK 1)',
    segments: [
      { type: 'text', value: '今天天气很冷，出门前我喝了一杯热 ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: '。我和同学去 ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: ' 买了几本中文书，下午还要在教室里跟 ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' 一起练习说话。' },
    ],
    slots: [
      {
        index: 0,
        answer: '茶',
        conceptId: 'zh:茶',
        meaningVi: 'trà nóng',
        meaningEn: 'tea',
        readingHint: 'chá',
      },
      {
        index: 1,
        answer: '商店',
        conceptId: 'zh:商店',
        meaningVi: 'cửa hàng / hiệu sách',
        meaningEn: 'shop / store',
        readingHint: 'shāngdiàn',
      },
      {
        index: 2,
        answer: '老师',
        conceptId: 'zh:老师',
        meaningVi: 'giáo viên / thầy cô',
        meaningEn: 'teacher',
        readingHint: 'lǎoshī',
      },
    ],
    wordBank: [
      { word: '茶', readingHint: 'chá' },
      { word: '商店', readingHint: 'shāngdiàn' },
      { word: '老师', readingHint: 'lǎoshī' },
      { word: '苹果', readingHint: 'píngguǒ' },
      { word: '火车', readingHint: 'huǒchē' },
    ],
    resolvedTextNative:
      '今天天气很冷，出门前我喝了一杯热茶。我和同学去商店买了几本中文书，下午还要在教室里跟老师一起练习说话。',
    resolvedTextVi:
      'Hôm nay trời rất lạnh, trước khi ra ngoài tôi uống một tách trà nóng. Tôi cùng bạn học đến cửa hàng mua vài quyển sách tiếng Trung, buổi chiều còn phải ở lớp luyện nói cùng thầy giáo.',
    resolvedTextEn:
      'On a cold morning I drank hot tea, visited the shop to buy Chinese books, and practiced speaking with the teacher.',
    rewardGold: 75,
    rewardXp: 60,
  },
  // --- CHINESE 2 (HSK 2) ---
  {
    id: 'cloze-zh-02',
    language: 'zh',
    category: 'eastern_archive',
    levelTag: 'HSK 2',
    titleVi: 'Nhật ký chuyến đi Thượng Hải (HSK 2)',
    titleEn: 'Shanghai Travel Log (HSK 2)',
    segments: [
      { type: 'text', value: '明天早上我要坐飞机去旅行，今晚先整理好行李和 ' },
      { type: 'slot', slotIndex: 0 },
      { type: 'text', value: '。去机场的路很远，所以我决定早一点叫 ' },
      { type: 'slot', slotIndex: 1 },
      { type: 'text', value: '。到达酒店后，我会给你发一条短信告诉你我的 ' },
      { type: 'slot', slotIndex: 2 },
      { type: 'text', value: ' 号码。' },
    ],
    slots: [
      {
        index: 0,
        answer: '票',
        conceptId: 'zh:票',
        meaningVi: 'vé máy bay',
        meaningEn: 'ticket',
        readingHint: 'piào',
      },
      {
        index: 1,
        answer: '出租车',
        conceptId: 'zh:出租车',
        meaningVi: 'xe taxi',
        meaningEn: 'taxi',
        readingHint: 'chūzūchē',
      },
      {
        index: 2,
        answer: '房间',
        conceptId: 'zh:房间',
        meaningVi: 'phòng khách sạn',
        meaningEn: 'room',
        readingHint: 'fángjiān',
      },
    ],
    wordBank: [
      { word: '票', readingHint: 'piào' },
      { word: '出租车', readingHint: 'chūzūchē' },
      { word: '房间', readingHint: 'fángjiān' },
      { word: '西瓜', readingHint: 'xīguā' },
      { word: '牛奶', readingHint: 'niúnǎi' },
    ],
    resolvedTextNative:
      '明天早上我要坐飞机去旅行，今晚先整理好行李和票。去机场的路很远，所以我决定早一点叫出租车。到达酒店后，我会给你发一条短信告诉你我的房间号码。',
    resolvedTextVi:
      'Sáng mai tôi phải bay đi du lịch nên tối nay soạn sẵn hành lý và vé. Đường ra sân bay rất xa nên tôi quyết định gọi taxi sớm một chút. Khi đến khách sạn, tôi sẽ nhắn tin báo cho bạn số phòng của mình.',
    resolvedTextEn:
      'Packing luggage and ticket for tomorrow’s flight, calling a taxi early to the airport, and texting my hotel room number.',
    rewardGold: 85,
    rewardXp: 70,
  },
];
