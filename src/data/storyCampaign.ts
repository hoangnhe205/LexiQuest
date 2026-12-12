import type {
  StoryChoiceTone,
  StoryEndingId,
  StoryExpression,
  StoryNpcId,
} from '../types/game';

export type StoryLocationId = 'gate' | 'archive' | 'underpass' | 'sanctum';

export interface StoryChoiceCondition {
  requiredFlag?:
    | string
    | {
        key: string;
        value: boolean | string;
      };
  minAffinity?: {
    npc: StoryNpcId;
    value: number;
  };
}

export interface StoryChoice {
  id: string;
  labelEn: string;
  labelVi: string;
  tone: StoryChoiceTone;
  nextSceneId: string | null;
  affinityDelta?: Partial<Record<StoryNpcId, number>>;
  setFlags?: Record<string, boolean | string>;
  condition?: StoryChoiceCondition;
  completesChapter?: boolean;
  triggersEnding?: boolean;
  noteEn?: string;
  noteVi?: string;
}

export interface StoryScene {
  id: string;
  location: StoryLocationId;
  locationLabelEn: string;
  locationLabelVi: string;
  speaker: StoryNpcId | 'hero';
  speakerNameEn: string;
  speakerNameVi: string;
  expression: StoryExpression;
  textEn: string;
  textVi: string;
  choices: StoryChoice[];
}

export interface StoryChapter {
  id: string;
  order: number;
  titleEn: string;
  titleVi: string;
  subtitleEn: string;
  subtitleVi: string;
  featuredNpc: StoryNpcId;
  location: StoryLocationId;
  startSceneId: string;
  scenes: StoryScene[];
}

export interface StoryEndingDefinition {
  endingId: StoryEndingId;
  npcId: StoryNpcId;
  titleEn: string;
  titleVi: string;
  summaryEn: string;
  summaryVi: string;
  rewardGold: number;
  rewardCloakTheme: 'dawn_gold' | 'arcane_violet' | 'shadow_crimson';
  titleBadgeEn: string;
  titleBadgeVi: string;
  accentColor: string;
}

export const STORY_ENDINGS: Record<StoryEndingId, StoryEndingDefinition> = {
  sovereign_of_dawn: {
    endingId: 'sovereign_of_dawn',
    npcId: 'aldric',
    titleEn: 'Sovereign of Dawn',
    titleVi: 'Bình Minh Vương Quốc',
    summaryEn:
      'Standing shoulder to shoulder with Commander Aldric, you restored the Sunstone Charter in open daylight. Every citizen now learns the Ancient Tongue without fear of tyranny.',
    summaryVi:
      'Sát cánh cùng Chỉ huy Aldric, bạn khôi phục Hiến Chương Nhật Thạch giữa ban ngày. Mọi công dân đều được tự do học Cổ Ngữ dưới ánh sáng công lý.',
    rewardGold: 350,
    rewardCloakTheme: 'dawn_gold',
    titleBadgeEn: 'Sovereign of Dawn',
    titleBadgeVi: 'Bình Minh Vương Quốc',
    accentColor: '#f59e0b',
  },
  keeper_of_lexicon: {
    endingId: 'keeper_of_lexicon',
    npcId: 'lyra',
    titleEn: 'Keeper of the Forbidden Lexicon',
    titleVi: 'Người Giữ Cổ Ngữ',
    summaryEn:
      'Archmage Lyra entrusted you with the Seventh Codex. By mastering nuance and scholarly precision, you sealed the rift and transformed the Forbidden Archive into a living sanctuary of knowledge.',
    summaryVi:
      'Đại Pháp Sư Lyra trao cho bạn Thất Thư Cổ Ngữ. Nhờ sự tinh tường học thuật, bạn hàn gắn vết nứt thời không và biến Thư Viện Cấm Kỵ thành thánh đường tri thức.',
    rewardGold: 350,
    rewardCloakTheme: 'arcane_violet',
    titleBadgeEn: 'Keeper of the Lexicon',
    titleBadgeVi: 'Người Giữ Cổ Ngữ',
    accentColor: '#a855f7',
  },
  shadow_diplomat: {
    endingId: 'shadow_diplomat',
    npcId: 'vex',
    titleEn: 'Shadow Diplomat',
    titleVi: 'Bậc Thầy Đàm Phán Bóng Đêm',
    summaryEn:
      'Through Vex’s twilight network, you outmaneuvered corrupt nobles without spilling a drop of ink or blood. Peace in Lexiconia now rests on unspoken treaties whispered between lanterns.',
    summaryVi:
      'Qua mạng lưới hoàng hôn của Vex, bạn khuất phục phe quý tộc tham lam mà chẳng tốn giọt mực hay máu nào. Hòa bình Lexiconia được giữ vững bằng những hiệp ước ngầm khôn ngoan.',
    rewardGold: 350,
    rewardCloakTheme: 'shadow_crimson',
    titleBadgeEn: 'Shadow Diplomat',
    titleBadgeVi: 'Đàm Phán Bóng Đêm',
    accentColor: '#f43f5e',
  },
};

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'ch1_oath_of_gate',
    order: 1,
    titleEn: 'Chapter 1: Oath of the Gate',
    titleVi: 'Chương 1: Lời Thề Cổng Thành',
    subtitleEn: 'Negotiate your passage with Commander Aldric at Sunstone Gate.',
    subtitleVi: 'Thương lượng cùng Chỉ huy Aldric tại Cổng Nhật Thạch.',
    featuredNpc: 'aldric',
    location: 'gate',
    startSceneId: 'ch1_s1',
    scenes: [
      {
        id: 'ch1_s1',
        location: 'gate',
        locationLabelEn: 'Sunstone Gate',
        locationLabelVi: 'Cổng Thành Nhật Thạch',
        speaker: 'aldric',
        speakerNameEn: 'Commander Aldric',
        speakerNameVi: 'Chỉ huy Aldric',
        expression: 'angry',
        textEn:
          'Halt, traveler! The Lexicon Seals have been tampered with, and every merchant caravan is clamoring at the drawbridge. State your business clearly—no riddles.',
        textVi:
          'Dừng lại, lữ khách! Ấn Ký Cổ Ngữ đã bị xâm phạm, đoàn thương buôn đang náo loạn ngoài cầu treo. Hãy nói rõ mục đích của ngươi—đừng vòng vo.',
        choices: [
          {
            id: 'ch1_s1_diplomacy',
            labelEn:
              '"I come in peace, Commander. Let us de-escalate the crowd before we inspect the seal."',
            labelVi:
              '"Tôi đến với thiện chí, thưa Chỉ huy. Hãy xoa dịu đám đông trước khi kiểm tra ấn ký."',
            tone: 'diplomacy',
            nextSceneId: 'ch1_s2',
            affinityDelta: { aldric: 12 },
            setFlags: { gate_calm_approach: true },
          },
          {
            id: 'ch1_s1_bold',
            labelEn:
              '"Open the gate, Aldric. A true knight handles danger head-on instead of hiding behind iron bars."',
            labelVi:
              '"Mở cổng đi, Aldric. Hiệp sĩ thực thụ đối diện hiểm nguy trực diện chứ không nấp sau song sắt."',
            tone: 'bold',
            nextSceneId: 'ch1_s2',
            affinityDelta: { aldric: -5, vex: 6 },
          },
          {
            id: 'ch1_s1_scholarly',
            labelEn:
              '"Wait—look at the frost rune on the keystone. That inscription uses an archaic passive clause."',
            labelVi:
              '"Khoan đã—hãy nhìn ấn băng trên đá đỉnh cổng. Dòng khắc đó dùng mệnh đề bị động cổ."',
            tone: 'scholarly',
            nextSceneId: 'ch1_s2',
            affinityDelta: { aldric: 5, lyra: 8 },
          },
        ],
      },
      {
        id: 'ch1_s2',
        location: 'gate',
        locationLabelEn: 'Sunstone Gate',
        locationLabelVi: 'Cổng Thành Nhật Thạch',
        speaker: 'aldric',
        speakerNameEn: 'Commander Aldric',
        speakerNameVi: 'Chỉ huy Aldric',
        expression: 'neutral',
        textEn:
          'Hmm, sharp eyes. The Guild Council told me to compromise with the smugglers, yet my instincts say otherwise. What does "stand your ground" truly call for here?',
        textVi:
          'Hừm, mắt tinh đấy. Hội đồng bảo ta nhân nhượng bọn buôn lậu, nhưng trực giác ta mách bảo điều khác. Ở đây, cụm "stand your ground" đòi hỏi điều gì?',
        choices: [
          {
            id: 'ch1_s2_idiom_correct',
            labelEn:
              '"It means refusing to yield your principles under pressure—hold the line with honor."',
            labelVi:
              '"Nghĩa là kiên định giữ vững lập trường trước áp lực—không lùi bước trước danh dự."',
            tone: 'idiom_check',
            nextSceneId: 'ch1_s3_watch',
            affinityDelta: { aldric: 15 },
            setFlags: { oath_dawn: true, ch1_idiom_passed: true },
            noteEn: 'Idiom mastered: "stand your ground"',
            noteVi: 'Chuẩn sắc thái: "stand your ground"',
          },
          {
            id: 'ch1_s2_idiom_stall',
            labelEn:
              '"It means literally standing motionless until the merchants tire out and leave."',
            labelVi:
              '"Nghĩa là đứng yên bất động cho tới khi đám thương buôn chán nản bỏ đi."',
            tone: 'bold',
            nextSceneId: 'ch1_s3_bribe',
            affinityDelta: { aldric: -6 },
          },
          {
            id: 'ch1_s2_compromise',
            labelEn:
              '"Perhaps tactical flexibility is wiser—negotiate safe passage and trace the smugglers later."',
            labelVi:
              '"Có lẽ linh hoạt chiến thuật sẽ khôn ngoan hơn—cho thông hành rồi lần theo dấu sau."',
            tone: 'diplomacy',
            nextSceneId: 'ch1_s3_bribe',
            affinityDelta: { aldric: 4, vex: 10 },
          },
        ],
      },
      {
        id: 'ch1_s3_watch',
        location: 'gate',
        locationLabelEn: 'Sunstone Watchtower',
        locationLabelVi: 'Tháp Canh Nhật Thạch',
        speaker: 'aldric',
        speakerNameEn: 'Commander Aldric',
        speakerNameVi: 'Chỉ huy Aldric',
        expression: 'happy',
        textEn:
          'Spoken like a veteran of the Dawn Guard! Look across the courtyard—someone dropped a ciphered parchment near the parapet.',
        textVi:
          'Nói rất có khí phách của Cận Vệ Bình Minh! Nhìn ra sân thành kia—ai đó vừa làm rơi một cuộn mật thư gần tường chắn.',
        choices: [
          {
            id: 'ch1_s3_watch_inspect',
            labelEn:
              '"Let me examine the parchment and cross-check it with the Archive’s public registry."',
            labelVi:
              '"Để tôi xem mật thư đó và đối chiếu với sổ bộ công khai của Thư Viện."',
            tone: 'scholarly',
            nextSceneId: 'ch1_s4',
            affinityDelta: { aldric: 8, lyra: 6 },
          },
          {
            id: 'ch1_s3_watch_guard',
            labelEn:
              '"Post double sentries first; we deliver the evidence together at dawn."',
            labelVi:
              '"Hãy tăng gấp đôi lính gác trước; bình minh tới ta sẽ cùng trình chứng cứ."',
            tone: 'diplomacy',
            nextSceneId: 'ch1_s4',
            affinityDelta: { aldric: 10 },
            setFlags: { oath_dawn: true },
          },
        ],
      },
      {
        id: 'ch1_s3_bribe',
        location: 'gate',
        locationLabelEn: 'Gatehouse Courtyard',
        locationLabelVi: 'Sân Trong Cổng Thành',
        speaker: 'aldric',
        speakerNameEn: 'Commander Aldric',
        speakerNameVi: 'Chỉ huy Aldric',
        expression: 'shocked',
        textEn:
          'Wait—while we debated, a hooded courier slipped a dark token past the checkpoint! Even so, you kept the crowd from panicking.',
        textVi:
          'Khoan—trong lúc ta tranh luận, một kẻ trùm mũ đã tuồn thẻ bài hắc ám qua trạm kiểm soát! Dù vậy, ngươi đã ngăn được đám đông hỗn loạn.',
        choices: [
          {
            id: 'ch1_s3_bribe_track',
            labelEn:
              '"Then I will track that courier into the lower quarter and recover the stolen sigil."',
            labelVi:
              '"Vậy tôi sẽ lần theo kẻ đưa thư xuống khu hạ lưu để thu hồi ấn chương bị đánh cắp."',
            tone: 'bold',
            nextSceneId: 'ch1_s4',
            affinityDelta: { aldric: 6, vex: 5 },
          },
          {
            id: 'ch1_s3_bribe_report',
            labelEn:
              '"Let us document every witness statement accurately so no rumor twists the truth."',
            labelVi:
              '"Hãy ghi chép chính xác lời khai nhân chứng để không tin đồn nào bóp méo sự thật."',
            tone: 'diplomacy',
            nextSceneId: 'ch1_s4',
            affinityDelta: { aldric: 8 },
          },
        ],
      },
      {
        id: 'ch1_s4',
        location: 'gate',
        locationLabelEn: 'Sunstone Gate',
        locationLabelVi: 'Cổng Thành Nhật Thạch',
        speaker: 'aldric',
        speakerNameEn: 'Commander Aldric',
        speakerNameVi: 'Chỉ huy Aldric',
        expression: 'neutral',
        textEn:
          'The gate is open to you, knight. Beyond these walls lies the Forbidden Archive—Archmage Lyra rarely welcomes uninvited guests. Will you bear my Crest of Trust?',
        textVi:
          'Cổng thành đã mở cho ngươi, hiệp sĩ. Sau bức tường này là Thư Viện Cấm Kỵ—Đại Pháp Sư Lyra hiếm khi tiếp khách không mời. Ngươi có nhận Huy Hiệu Tín Nhiệm của ta không?',
        choices: [
          {
            id: 'ch1_s4_accept_crest',
            labelEn:
              '"With honor, Commander. Transparency and courage will guide my words."',
            labelVi:
              '"Tôi xin nhận với lòng trân trọng, Chỉ huy. Sự minh bạch và dũng khí sẽ dẫn lối lời nói của tôi."',
            tone: 'diplomacy',
            nextSceneId: null,
            affinityDelta: { aldric: 10 },
            setFlags: { oath_dawn: true, chapter1_complete: true },
            completesChapter: true,
          },
          {
            id: 'ch1_s4_neutral_pass',
            labelEn:
              '"Thank you, Aldric, though I prefer to judge the Archive with an independent mind."',
            labelVi:
              '"Cảm ơn Aldric, nhưng tôi muốn tự mình đánh giá Thư Viện với góc nhìn độc lập."',
            tone: 'scholarly',
            nextSceneId: null,
            affinityDelta: { lyra: 8, aldric: 2 },
            setFlags: { chapter1_complete: true },
            completesChapter: true,
          },
        ],
      },
    ],
  },
  {
    id: 'ch2_forbidden_archive',
    order: 2,
    titleEn: 'Chapter 2: The Forbidden Archive',
    titleVi: 'Chương 2: Thư Viện Cấm Kỵ',
    subtitleEn: 'Pass Archmage Lyra’s English nuance trial to unlock ancient secrets.',
    subtitleVi: 'Vượt qua thử thách sắc thái Anh ngữ của Đại Pháp Sư Lyra.',
    featuredNpc: 'lyra',
    location: 'archive',
    startSceneId: 'ch2_s1',
    scenes: [
      {
        id: 'ch2_s1',
        location: 'archive',
        locationLabelEn: 'Whispering Stacks',
        locationLabelVi: 'Hành Lang Sách Thì Thầm',
        speaker: 'lyra',
        speakerNameEn: 'Archmage Lyra',
        speakerNameVi: 'Đại Pháp Sư Lyra',
        expression: 'mysterious',
        textEn:
          'Steel footsteps echo loudly among living manuscripts, knight. Why seek the Seventh Codex when even seasoned scholars tremble at its syntax?',
        textVi:
          'Tiếng bước chân giáp sắt vang vọng quá lớn giữa những bản thảo sống, hiệp sĩ. Sao ngươi lại tìm Thất Thư Cổ Ngữ khi ngay cả học giả lão luyện cũng run sợ trước cú pháp của nó?',
        choices: [
          {
            id: 'ch2_s1_scholarly',
            labelEn:
              '"Knowledge locked away decays into myth. I seek to understand the glyph’s true etymology."',
            labelVi:
              '"Tri thức bị khóa kín sẽ hóa thành huyền thoại mơ hồ. Tôi muốn hiểu gốc rễ ngữ nghĩa thực sự của cổ tự."',
            tone: 'scholarly',
            nextSceneId: 'ch2_s2',
            affinityDelta: { lyra: 12 },
          },
          {
            id: 'ch2_s1_aldric_crest',
            labelEn:
              '"Commander Aldric vouched for me—someone forged a seal using Archive ink."',
            labelVi:
              '"Chỉ huy Aldric đã bảo lãnh cho tôi—có kẻ giả mạo ấn ký bằng mực của Thư Viện."',
            tone: 'diplomacy',
            nextSceneId: 'ch2_s2',
            affinityDelta: { lyra: 4, aldric: 6 },
            condition: { requiredFlag: 'oath_dawn' },
          },
          {
            id: 'ch2_s1_bold',
            labelEn:
              '"Because the realm cannot wait for ivory-tower debates while shadows gather outside."',
            labelVi:
              '"Bởi vương quốc không thể chờ những cuộc tranh luận tháp ngà trong khi bóng tối đang bủa vây."',
            tone: 'bold',
            nextSceneId: 'ch2_s2',
            affinityDelta: { lyra: -4 },
          },
        ],
      },
      {
        id: 'ch2_s2',
        location: 'archive',
        locationLabelEn: 'Hall of Nuance',
        locationLabelVi: 'Đại Sảnh Sắc Thái',
        speaker: 'lyra',
        speakerNameEn: 'Archmage Lyra',
        speakerNameVi: 'Đại Pháp Sư Lyra',
        expression: 'neutral',
        textEn:
          'Then prove your command of English nuance! An ancient margin note warns: "Take the chronicler’s boast with a grain of salt." What is the hidden instruction?',
        textVi:
          'Vậy hãy chứng minh sự tinh tế Anh ngữ của ngươi! Lời ghi lề cổ viết: "Take the chronicler’s boast with a grain of salt." Chỉ dẫn ẩn giấu ở đây là gì?',
        choices: [
          {
            id: 'ch2_s2_idiom_correct',
            labelEn:
              '"View the claim skeptically—do not accept exaggerated accounts at face value."',
            labelVi:
              '"Hãy giữ thái độ hoài nghi có chừng mực—đừng tin ngay những lời phóng đại bề ngoài."',
            tone: 'idiom_check',
            nextSceneId: 'ch2_s3_secret',
            affinityDelta: { lyra: 18 },
            setFlags: { archive_secret_unlocked: true },
            noteEn: 'Unlocked Forbidden Vault: "with a grain of salt"',
            noteVi: 'Mở khóa Kho Cấm: "with a grain of salt"',
          },
          {
            id: 'ch2_s2_literal',
            labelEn:
              '"Sprinkle ritual salt onto the parchment to reveal invisible ink."',
            labelVi:
              '"Rắc muối nghi lễ lên trang giấy để làm hiện ra nét mực tàng hình."',
            tone: 'bold',
            nextSceneId: 'ch2_s3_rotunda',
            affinityDelta: { lyra: -8 },
          },
          {
            id: 'ch2_s2_dismiss',
            labelEn:
              '"Discard the entire chronicle as complete fabrication and burn the scroll."',
            labelVi:
              '"Bác bỏ toàn bộ biên niên sử như chuyện bịa đặt hoàn toàn và đốt cuộn giấy."',
            tone: 'diplomacy',
            nextSceneId: 'ch2_s3_rotunda',
            affinityDelta: { lyra: -3 },
          },
        ],
      },
      {
        id: 'ch2_s3_secret',
        location: 'archive',
        locationLabelEn: 'Secret Codex Vault',
        locationLabelVi: 'Mật Thất Cổ Ngữ',
        speaker: 'lyra',
        speakerNameEn: 'Archmage Lyra',
        speakerNameVi: 'Đại Pháp Sư Lyra',
        expression: 'happy',
        textEn:
          'Splendid! The hidden shelf parts before you. Look—the Seventh Codex reveals that the High Chancellor himself erased three chapters of history!',
        textVi:
          'Tuyệt vời! Giá sách ẩn đã tự tách ra trước mặt ngươi. Nhìn xem—Thất Thư Cổ Ngữ tiết lộ chính Đại Tể Tướng đã xóa ba chương lịch sử!',
        choices: [
          {
            id: 'ch2_s3_secret_preserve',
            labelEn:
              '"We must preserve these unedited pages and expose the truth carefully."',
            labelVi:
              '"Chúng ta phải bảo tồn những trang nguyên bản này và công bố sự thật một cách thận trọng."',
            tone: 'scholarly',
            nextSceneId: 'ch2_s4',
            affinityDelta: { lyra: 12 },
            setFlags: { pact_archive: true },
          },
          {
            id: 'ch2_s3_secret_share_aldric',
            labelEn:
              '"Send a sealed copy to Commander Aldric—justice needs both sword and truth."',
            labelVi:
              '"Hãy gửi một bản niêm phong cho Chỉ huy Aldric—công lý cần cả gươm báu lẫn sự thật."',
            tone: 'diplomacy',
            nextSceneId: 'ch2_s4',
            affinityDelta: { lyra: 6, aldric: 10 },
          },
        ],
      },
      {
        id: 'ch2_s3_rotunda',
        location: 'archive',
        locationLabelEn: 'Archive Rotunda',
        locationLabelVi: 'Vòm Tròn Thư Viện',
        speaker: 'lyra',
        speakerNameEn: 'Archmage Lyra',
        speakerNameVi: 'Đại Pháp Sư Lyra',
        expression: 'shocked',
        textEn:
          'Not quite! The literal trap triggers a ward of silence, locking the inner vault. Yet I sense earnestness in your quest—let us read the outer index instead.',
        textVi:
          'Chưa chuẩn xác! Bẫy nghĩa đen đã kích hoạt kết giới im lặng khóa mật thất bên trong. Nhưng ta cảm nhận được sự chân thành của ngươi—hãy đọc mục lục ngoài vậy.',
        choices: [
          {
            id: 'ch2_s3_rotunda_study',
            labelEn:
              '"Thank you for the second chance, Archmage. Every mistake is a lesson in precision."',
            labelVi:
              '"Cảm ơn cơ hội thứ hai, Đại Pháp Sư. Mỗi sai lầm đều là bài học về sự chuẩn xác."',
            tone: 'scholarly',
            nextSceneId: 'ch2_s4',
            affinityDelta: { lyra: 10 },
          },
          {
            id: 'ch2_s3_rotunda_shadow',
            labelEn:
              '"A locked vault only proves someone fears what is written inside."',
            labelVi:
              '"Một mật thất bị khóa chỉ chứng tỏ có kẻ đang sợ hãi những gì viết bên trong."',
            tone: 'bold',
            nextSceneId: 'ch2_s4',
            affinityDelta: { vex: 8 },
          },
        ],
      },
      {
        id: 'ch2_s4',
        location: 'archive',
        locationLabelEn: 'Upper Observatory',
        locationLabelVi: 'Đài Quan Sát Tầng Thượng',
        speaker: 'lyra',
        speakerNameEn: 'Archmage Lyra',
        speakerNameVi: 'Đại Pháp Sư Lyra',
        expression: 'mysterious',
        textEn:
          'Before you depart for the Underpass, decide: will you guard the Forbidden Lexicon in my name, or test your wits against the shadow brokers below?',
        textVi:
          'Trước khi ngươi xuống Khu Ngầm, hãy chọn: ngươi sẽ bảo vệ Cổ Ngữ Cấm Kỵ dưới danh nghĩa của ta, hay đấu trí với những kẻ môi giới bóng đêm bên dưới?',
        choices: [
          {
            id: 'ch2_s4_secret_oath',
            labelEn:
              '"By the secret codex we uncovered, I pledge to protect the Lexicon above all factions."',
            labelVi:
              '"Nhân danh mật thư vừa giải mã, tôi thề bảo vệ Cổ Ngữ vượt trên mọi phe phái."',
            tone: 'scholarly',
            nextSceneId: null,
            affinityDelta: { lyra: 14 },
            setFlags: { pact_archive: true, chapter2_complete: true },
            condition: { requiredFlag: 'archive_secret_unlocked' },
            completesChapter: true,
          },
          {
            id: 'ch2_s4_pledge',
            labelEn:
              '"I will safeguard the Archive’s wisdom while seeking allies who value truth."',
            labelVi:
              '"Tôi sẽ giữ gìn trí tuệ của Thư Viện đồng thời tìm kiếm đồng minh coi trọng sự thật."',
            tone: 'diplomacy',
            nextSceneId: null,
            affinityDelta: { lyra: 8 },
            setFlags: { chapter2_complete: true },
            completesChapter: true,
          },
        ],
      },
    ],
  },
  {
    id: 'ch3_pact_in_shadows',
    order: 3,
    titleEn: 'Chapter 3: Pact in the Shadows',
    titleVi: 'Chương 3: Giao Kèo Trong Bóng Tối',
    subtitleEn: 'Outwit the enigmatic broker Vex in the Lantern Underpass.',
    subtitleVi: 'Đấu trí cùng Kẻ Ẩn Danh Vex tại Hành Lang Đèn Lồng.',
    featuredNpc: 'vex',
    location: 'underpass',
    startSceneId: 'ch3_s1',
    scenes: [
      {
        id: 'ch3_s1',
        location: 'underpass',
        locationLabelEn: 'Lantern Underpass',
        locationLabelVi: 'Hành Lang Đèn Lồng',
        speaker: 'vex',
        speakerNameEn: 'Vex the Shadow Broker',
        speakerNameVi: 'Kẻ Ẩn Danh Vex',
        expression: 'mysterious',
        textEn:
          'My, my—a shiny knight wandering beneath the cobblestones. Aldric marches by the book, Lyra hides in scrolls, yet both buy secrets from me. Care to make a deal?',
        textVi:
          'Chà chà—một hiệp sĩ sáng bóng lạc bước dưới nền đá cuội. Aldric hành quân theo sách, Lyra trốn trong cuộn giấy, nhưng cả hai đều mua tin từ ta. Muốn giao kèo không?',
        choices: [
          {
            id: 'ch3_s1_bold',
            labelEn:
              '"Show your face, Vex. Tell me straight what you want—do not beat around the bush."',
            labelVi:
              '"Lộ diện đi, Vex. Nói thẳng ngươi muốn gì—đừng vòng vo tam quốc nữa."',
            tone: 'bold',
            nextSceneId: 'ch3_s2',
            affinityDelta: { vex: 14 },
          },
          {
            id: 'ch3_s1_diplomacy',
            labelEn:
              '"Every shadow has its price. Let us discuss terms that spare innocent citizens."',
            labelVi:
              '"Bóng tối nào cũng có cái giá. Hãy bàn điều khoản không làm hại người dân vô tội."',
            tone: 'diplomacy',
            nextSceneId: 'ch3_s2',
            affinityDelta: { vex: 10, aldric: 4 },
          },
          {
            id: 'ch3_s1_scholarly',
            labelEn:
              '"Your ledger uses double-meaning idioms to mask bribes. Fascinating—and risky."',
            labelVi:
              '"Sổ cái của ngươi dùng thành ngữ hai nghĩa để che giấu hối lộ. Thú vị—và mạo hiểm đấy."',
            tone: 'scholarly',
            nextSceneId: 'ch3_s2',
            affinityDelta: { vex: 8, lyra: 5 },
          },
        ],
      },
      {
        id: 'ch3_s2',
        location: 'underpass',
        locationLabelEn: 'Velvet Ledger Room',
        locationLabelVi: 'Mật Phòng Sổ Nhung',
        speaker: 'vex',
        speakerNameEn: 'Vex the Shadow Broker',
        speakerNameVi: 'Kẻ Ẩn Danh Vex',
        expression: 'happy',
        textEn:
          'Haha, quick on the uptake! When a noble says "Let us keep this off the record and read between the lines," what are they really proposing?',
        textVi:
          'Haha, bắt nhịp nhanh đấy! Khi một quý tộc nói "Let us keep this off the record and read between the lines," họ thực sự đang đề nghị điều gì?',
        choices: [
          {
            id: 'ch3_s2_idiom_correct',
            labelEn:
              '"An unofficial arrangement where the real intent is implied rather than spoken aloud."',
            labelVi:
              '"Một thỏa thuận ngầm không ghi sổ, nơi ý đồ thực sự được ngầm hiểu thay vì nói thẳng."',
            tone: 'idiom_check',
            nextSceneId: 'ch3_s3',
            affinityDelta: { vex: 16 },
            setFlags: { vex_ledger_trusted: true },
            noteEn: 'Idiom mastered: "read between the lines"',
            noteVi: 'Chuẩn sắc thái: "read between the lines"',
          },
          {
            id: 'ch3_s2_literal',
            labelEn:
              '"To inspect the blank spaces between ink rows for spelling errors."',
            labelVi:
              '"Soi khoảng trắng giữa các dòng mực để tìm lỗi chính tả."',
            tone: 'scholarly',
            nextSceneId: 'ch3_s3',
            affinityDelta: { vex: -5 },
          },
        ],
      },
      {
        id: 'ch3_s3',
        location: 'underpass',
        locationLabelEn: 'Whispering Pier',
        locationLabelVi: 'Bến Thuyền Thì Thầm',
        speaker: 'vex',
        speakerNameEn: 'Vex the Shadow Broker',
        speakerNameVi: 'Kẻ Ẩn Danh Vex',
        expression: 'shocked',
        textEn:
          'Listen closely: three corrupt ministers plan to frame both Aldric and Lyra at tomorrow’s Conclave! I hold the forged signet—will you use my shadow network?',
        textVi:
          'Nghe kỹ đây: ba viên đại thần tham nhũng định gài bẫy cả Aldric lẫn Lyra tại Hội Nghị ngày mai! Ta đang giữ ấn tín giả—ngươi có dám dùng mạng lưới bóng đêm của ta không?',
        choices: [
          {
            id: 'ch3_s3_trust_vex',
            labelEn:
              '"Hand me the signet, Vex. Together we will turn their own trap against them."',
            labelVi:
              '"Đưa ấn tín đây, Vex. Ta sẽ dùng chính cái bẫy của chúng để phản công."',
            tone: 'bold',
            nextSceneId: 'ch3_s4',
            affinityDelta: { vex: 16 },
            setFlags: { pact_shadow: true },
            condition: { minAffinity: { npc: 'vex', value: 30 } },
          },
          {
            id: 'ch3_s3_balanced',
            labelEn:
              '"I appreciate the warning, Vex. Let us bring the proof into the light at the Conclave."',
            labelVi:
              '"Cảm ơn lời cảnh báo, Vex. Hãy đưa bằng chứng ra ánh sáng tại Hội Nghị."',
            tone: 'diplomacy',
            nextSceneId: 'ch3_s4',
            affinityDelta: { vex: 6, aldric: 8 },
          },
          {
            id: 'ch3_s3_scholarly_check',
            labelEn:
              '"Verify the signet’s ink composition first—Lyra can authenticate the forgery."',
            labelVi:
              '"Kiểm chứng thành phần mực của ấn tín trước—Lyra có thể xác thực bản giả mạo."',
            tone: 'scholarly',
            nextSceneId: 'ch3_s4',
            affinityDelta: { lyra: 10, vex: 4 },
          },
        ],
      },
      {
        id: 'ch3_s4',
        location: 'underpass',
        locationLabelEn: 'Lantern Stairway',
        locationLabelVi: 'Cầu Thang Đèn Lồng',
        speaker: 'vex',
        speakerNameEn: 'Vex the Shadow Broker',
        speakerNameVi: 'Kẻ Ẩn Danh Vex',
        expression: 'neutral',
        textEn:
          'The Conclave bell tolls at sunrise. Tell me cleanly before we part: whose banner does your heart truly answer to?',
        textVi:
          'Chuông Hội Nghị sẽ điểm lúc bình minh. Trước khi chia tay, hãy nói thật đi: trái tim ngươi thực sự hướng về ngọn cờ nào?',
        choices: [
          {
            id: 'ch3_s4_dawn',
            labelEn: '"The Sunstone Dawn—honor and open law above all."',
            labelVi: '"Bình Minh Nhật Thạch—danh dự và luật pháp minh bạch trên hết."',
            tone: 'diplomacy',
            nextSceneId: null,
            affinityDelta: { aldric: 10 },
            setFlags: { faction_choice: 'dawn', chapter3_complete: true },
            completesChapter: true,
          },
          {
            id: 'ch3_s4_lexicon',
            labelEn: '"The Living Lexicon—truth and wisdom must survive every era."',
            labelVi: '"Cổ Ngữ Vĩnh Cửu—chân lý và trí tuệ phải trường tồn qua mọi thời đại."',
            tone: 'scholarly',
            nextSceneId: null,
            affinityDelta: { lyra: 10 },
            setFlags: { faction_choice: 'lexicon', chapter3_complete: true },
            completesChapter: true,
          },
          {
            id: 'ch3_s4_shadow',
            labelEn: '"The Twilight Pact—silent leverage keeps peace better than speeches."',
            labelVi: '"Hiệp Ước Hoàng Hôn—đòn bẩy thầm lặng giữ hòa bình tốt hơn lời hứa suông."',
            tone: 'bold',
            nextSceneId: null,
            affinityDelta: { vex: 12 },
            setFlags: {
              faction_choice: 'shadow',
              pact_shadow: true,
              chapter3_complete: true,
            },
            completesChapter: true,
          },
        ],
      },
    ],
  },
  {
    id: 'ch4_judgment_lexicon',
    order: 4,
    titleEn: 'Chapter 4: Judgment of the Lexicon',
    titleVi: 'Chương 4: Phán Quyết Lexicon',
    subtitleEn: 'Unite your allies and shape one of three destinies for Lexiconia.',
    subtitleVi: 'Hội tụ đồng minh và định đoạt một trong ba kết cục cho Lexiconia.',
    featuredNpc: 'aldric',
    location: 'sanctum',
    startSceneId: 'ch4_s1',
    scenes: [
      {
        id: 'ch4_s1',
        location: 'sanctum',
        locationLabelEn: 'Grand Sanctum Conclave',
        locationLabelVi: 'Đại Điện Hội Nghị Cổ Ngữ',
        speaker: 'aldric',
        speakerNameEn: 'Commander Aldric',
        speakerNameVi: 'Chỉ huy Aldric',
        expression: 'neutral',
        textEn:
          'The Grand Sanctum is sealed. Aldric’s guards, Lyra’s mages, and Vex’s silent informants all await your opening statement before the Council.',
        textVi:
          'Đại Điện đã niêm phong. Vệ binh của Aldric, pháp sư của Lyra và tai mắt của Vex đều đang chờ lời mở đầu của ngươi trước Hội Đồng.',
        choices: [
          {
            id: 'ch4_s1_open_justice',
            labelEn:
              '"Order and accountability must anchor our realm—let every witness speak openly."',
            labelVi:
              '"Kỷ cương và trách nhiệm phải là nền tảng—hãy để mọi nhân chứng lên tiếng công khai."',
            tone: 'diplomacy',
            nextSceneId: 'ch4_s2',
            affinityDelta: { aldric: 8 },
          },
          {
            id: 'ch4_s1_open_wisdom',
            labelEn:
              '"Language shapes law. Let us examine the primary records before passing judgment."',
            labelVi:
              '"Ngôn từ định hình luật lệ. Hãy kiểm tra văn bản gốc trước khi tuyên phán."',
            tone: 'scholarly',
            nextSceneId: 'ch4_s2',
            affinityDelta: { lyra: 8 },
          },
          {
            id: 'ch4_s1_open_cunning',
            labelEn:
              '"Drop the ceremony—I already know who forged the seals and why."',
            labelVi:
              '"Bỏ qua nghi thức rườm rà đi—tôi đã nắm rõ kẻ giả mạo ấn ký và động cơ của chúng."',
            tone: 'bold',
            nextSceneId: 'ch4_s2',
            affinityDelta: { vex: 8 },
          },
        ],
      },
      {
        id: 'ch4_s2',
        location: 'sanctum',
        locationLabelEn: 'Dawn Dais',
        locationLabelVi: 'Bục Tuyên Thệ Bình Minh',
        speaker: 'aldric',
        speakerNameEn: 'Commander Aldric',
        speakerNameVi: 'Chỉ huy Aldric',
        expression: 'happy',
        textEn:
          'With your support, my banner holds firm. Yet the ministers claim only military rule can protect the border. How do you answer them?',
        textVi:
          'Có ngươi hậu thuẫn, ngọn cờ của ta vẫn đứng vững. Nhưng các đại thần cho rằng chỉ thiết quân luật mới bảo vệ được biên ải. Ngươi đáp sao?',
        choices: [
          {
            id: 'ch4_s2_dawn_oath',
            labelEn:
              '"Remember our Gate Oath: true strength protects citizens’ voices, never silences them."',
            labelVi:
              '"Hãy nhớ Lời Thề Cổng Thành: sức mạnh thật sự bảo vệ tiếng nói người dân, không bịt miệng họ."',
            tone: 'diplomacy',
            nextSceneId: 'ch4_s3',
            affinityDelta: { aldric: 14 },
            condition: { requiredFlag: 'oath_dawn' },
          },
          {
            id: 'ch4_s2_balance',
            labelEn:
              '"Rule of law works only when paired with clear education for every citizen."',
            labelVi:
              '"Pháp trị chỉ bền vững khi đi kèm nền giáo dục minh bạch cho mọi người dân."',
            tone: 'scholarly',
            nextSceneId: 'ch4_s3',
            affinityDelta: { aldric: 6, lyra: 6 },
          },
        ],
      },
      {
        id: 'ch4_s3',
        location: 'sanctum',
        locationLabelEn: 'Lexicon Pedestal',
        locationLabelVi: 'Đài Cổ Ngữ Trung Tâm',
        speaker: 'lyra',
        speakerNameEn: 'Archmage Lyra',
        speakerNameVi: 'Đại Pháp Sư Lyra',
        expression: 'mysterious',
        textEn:
          'The Seventh Codex resonates at the center of the chamber! Its pages demand a guardian who refuses to bend meaning for convenience.',
        textVi:
          'Thất Thư Cổ Ngữ đang cộng hưởng giữa đại điện! Trang sách đòi hỏi một người gác đền không bao giờ bẻ cong ngữ nghĩa vì lợi ích nhất thời.',
        choices: [
          {
            id: 'ch4_s3_secret_reveal',
            labelEn:
              '"Present the hidden pages we unlocked—their own handwritten decrees convict the ministers!"',
            labelVi:
              '"Trình những trang mật thư ta đã giải mã—chính sắc lệnh viết tay của chúng sẽ kết tội bọn đại thần!"',
            tone: 'scholarly',
            nextSceneId: 'ch4_s4',
            affinityDelta: { lyra: 16 },
            condition: { requiredFlag: 'archive_secret_unlocked' },
          },
          {
            id: 'ch4_s3_honor_lexicon',
            labelEn:
              '"Words are promises etched in time—let the Sanctum Archive remain open to all."',
            labelVi:
              '"Ngôn từ là lời hứa khắc vào thời gian—hãy để Thư Viện Đại Điện rộng mở với tất cả."',
            tone: 'diplomacy',
            nextSceneId: 'ch4_s4',
            affinityDelta: { lyra: 8 },
          },
        ],
      },
      {
        id: 'ch4_s4',
        location: 'sanctum',
        locationLabelEn: 'Sanctum Colonnade',
        locationLabelVi: 'Hàng Cột Bóng Tối',
        speaker: 'vex',
        speakerNameEn: 'Vex the Shadow Broker',
        speakerNameVi: 'Kẻ Ẩn Danh Vex',
        expression: 'happy',
        textEn:
          'The ministers are cornered, knight. One last whisper before the final seal locks: will you expose them with theatrical noise, or bend the underworld to serve you quietly?',
        textVi:
          'Lũ đại thần đã hết đường lui rồi, hiệp sĩ. Một lời thì thầm cuối cùng trước khi ấn định: ngươi muốn phanh phui ồn ào hay nắm luôn thế giới ngầm trong im lặng?',
        choices: [
          {
            id: 'ch4_s4_vex_masterstroke',
            labelEn:
              '"Pull the hidden strings, Vex—freeze their vaults silently before they even reach the door."',
            labelVi:
              '"Kéo sợi dây ngầm đi, Vex—phong tỏa kho bạc của chúng trong im lặng trước khi chúng kịp tẩu thoát."',
            tone: 'bold',
            nextSceneId: 'ch4_s5',
            affinityDelta: { vex: 16 },
            condition: { minAffinity: { npc: 'vex', value: 35 } },
          },
          {
            id: 'ch4_s4_clean_break',
            labelEn:
              '"Thank you for the leverage, Vex, but the realm deserves an open verdict."',
            labelVi:
              '"Cảm ơn đòn bẩy của ngươi, Vex, nhưng vương quốc xứng đáng một phán quyết quang minh."',
            tone: 'diplomacy',
            nextSceneId: 'ch4_s5',
            affinityDelta: { aldric: 6, lyra: 6 },
          },
        ],
      },
      {
        id: 'ch4_s5',
        location: 'sanctum',
        locationLabelEn: 'Lexicon Throne',
        locationLabelVi: 'Ngai Vàng Cổ Ngữ',
        speaker: 'hero',
        speakerNameEn: 'LexiQuest Knight',
        speakerNameVi: 'Hiệp Sĩ LexiQuest',
        expression: 'happy',
        textEn:
          'The Council chamber falls silent. Three paths shimmer upon the Lexicon Crown—choose the legacy your name will carry across Lexiconia forever.',
        textVi:
          'Cả đại điện lặng phắt. Ba con đường tỏa sáng trên Vương Miện Cổ Ngữ—hãy chọn di sản mà tên tuổi ngươi sẽ mang theo mãi mãi tại Lexiconia.',
        choices: [
          {
            id: 'ch4_s5_ending_dawn',
            labelEn:
              '"Raise the Banner of Dawn with Aldric—justice and daylight for all!"',
            labelVi:
              '"Giương cao Cờ Bình Minh cùng Aldric—công lý và ánh sáng cho muôn dân!"',
            tone: 'diplomacy',
            nextSceneId: null,
            affinityDelta: { aldric: 15 },
            setFlags: { verdict_choice: 'dawn', chapter4_complete: true },
            completesChapter: true,
            triggersEnding: true,
          },
          {
            id: 'ch4_s5_ending_lexicon',
            labelEn:
              '"Claim the Keeper’s Seal with Lyra—wisdom and pure language eternal!"',
            labelVi:
              '"Tiếp nhận Ấn Ký Cổ Ngữ cùng Lyra—trí tuệ và ngôn từ thuần khiết trường tồn!"',
            tone: 'scholarly',
            nextSceneId: null,
            affinityDelta: { lyra: 15 },
            setFlags: { verdict_choice: 'lexicon', chapter4_complete: true },
            completesChapter: true,
            triggersEnding: true,
          },
          {
            id: 'ch4_s5_ending_shadow',
            labelEn:
              '"Forge the Twilight Treaty with Vex—silent diplomacy ruling from behind the veil!"',
            labelVi:
              '"Khắc Hiệp Ước Hoàng Hôn cùng Vex—đàm phán thầm lặng xoay chuyển càn khôn!"',
            tone: 'bold',
            nextSceneId: null,
            affinityDelta: { vex: 15 },
            setFlags: { verdict_choice: 'shadow', chapter4_complete: true },
            completesChapter: true,
            triggersEnding: true,
          },
        ],
      },
    ],
  },
];

export function getStoryChapterById(chapterId: string): StoryChapter | undefined {
  return STORY_CHAPTERS.find((c) => c.id === chapterId);
}
