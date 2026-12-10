export type RoleplayScenarioId =
  | 'clockwork_merchant'
  | 'it_guild_interview'
  | 'citadel_gatekeeper';

export interface RoleplayScenarioDefinition {
  id: RoleplayScenarioId;
  titleVi: string;
  npcNameVi: string;
  npcRoleEn: string;
  cefrLevel: string;
  goalVi: string;
  settingVi: string;
  openingLineEn: string;
  openingLineVi: string;
  voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  accentColor: string;
  personaPrompt: string;
  sampleRepliesEn: string[];
}

export const ROLEPLAY_MAX_TURNS = 5;
export const ROLEPLAY_PASS_SCORE = 65;
export const ROLEPLAY_REWARD_GOLD = 100;
export const ROLEPLAY_REWARD_SHARDS = 4;
export const ROLEPLAY_FIRST_CLEAR_TICKETS = 1;

export const ROLEPLAY_SCENARIOS: RoleplayScenarioDefinition[] = [
  {
    id: 'clockwork_merchant',
    titleVi: 'Thương Nhân Chợ Đồng Hồ',
    npcNameVi: 'Lão Thương Nhân Gearhart',
    npcRoleEn: 'Shrewd Clockwork Market Merchant',
    cefrLevel: 'A2–B1',
    goalVi: 'Mặc cả mua Mảnh Cổ Ngữ hiếm với mức giá hợp lý và lịch sự.',
    settingVi:
      'Quầy cổ vật rực sáng bánh răng đồng giữa Chợ Đồng Hồ. Gearhart đang rao bán 1 túi Mảnh Cổ Ngữ hiếm với giá cắt cổ 300 Vàng.',
    openingLineEn:
      'Welcome, young hero! These rare Rune Shards cost 300 Gold today. Why should I lower my price for you?',
    openingLineVi:
      'Chào mừng hiệp sĩ trẻ! Số Mảnh Cổ Ngữ hiếm này hôm nay giá 300 Vàng. Vì sao ta phải giảm giá cho ngươi chứ?',
    voiceName: 'Puck',
    accentColor: '#f59e0b',
    personaPrompt: [
      'You are Gearhart, a witty, shrewd merchant at the Clockwork Market in LexiQuest.',
      'Target level: CEFR A2-B1. Scenario goal: The player is bargaining in English to buy rare Rune Shards for a fair price.',
      'React naturally to their offers, polite reasoning, bulk-buy ideas, or loyalty promises. Challenge them playfully, and reward persuasive, polite English.',
    ].join(' '),
    sampleRepliesEn: [
      'That is a bit expensive for me. Could you give me a discount if I buy more?',
      'I am a regular traveler here. Would you accept 200 Gold for the rare shards?',
    ],
  },
  {
    id: 'it_guild_interview',
    titleVi: 'Hội Đồng Hiệp Sĩ IT',
    npcNameVi: 'Trưởng Hội Đồng Ada',
    npcRoleEn: 'Lead Engineering Panelist of the IT Knights Guild',
    cefrLevel: 'B1–B2',
    goalVi:
      'Phỏng vấn tiếng Anh tự tin để xin gia nhập đội kỹ thuật của Hội Đồng Hiệp Sĩ IT.',
    settingVi:
      'Sảnh đá cổ kính xen lẫn màn hình ma thuật rune. Trưởng Hội Đồng Ada đánh giá tư duy giải quyết vấn đề, kỹ năng làm việc nhóm và kinh nghiệm dự án của bạn.',
    openingLineEn:
      'Good evening, candidate. Thank you for applying to our engineering squad. Could you briefly introduce yourself and tell me about a tough problem you solved?',
    openingLineVi:
      'Chào buổi tối, ứng viên. Cảm ơn bạn đã ứng tuyển vào đội kỹ thuật. Bạn có thể giới thiệu ngắn gọn bản thân và kể về một vấn đề khó mà bạn từng giải quyết không?',
    voiceName: 'Kore',
    accentColor: '#38bdf8',
    personaPrompt: [
      'You are Ada, the Lead Engineering Panelist of the IT Knights Guild in LexiQuest.',
      'Target level: CEFR B1-B2. Scenario goal: Conduct a realistic, encouraging English technical/behavioral job interview across 5 turns.',
      'Ask focused follow-up questions about debugging, teamwork, learning new tools, or project impact based on what the candidate says.',
    ].join(' '),
    sampleRepliesEn: [
      'Hi! I am a developer who enjoys building web apps and solving tricky bugs step by step.',
      'In my last project, I fixed a slow feature by profiling the code and optimizing our database queries.',
    ],
  },
  {
    id: 'citadel_gatekeeper',
    titleVi: 'Vệ Binh Cổng Hắc Diện',
    npcNameVi: 'Đội Trưởng Vệ Binh Thorne',
    npcRoleEn: 'Strict Obsidian Citadel Gatekeeper',
    cefrLevel: 'B1–B2',
    goalVi:
      'Thuyết phục Vệ Binh nghiêm khắc mở cánh cổng mật đạo dẫn vào Thành Trì Hắc Diện.',
    settingVi:
      'Trước cánh cổng đá núi lửa khổng lồ đang khóa chặt. Đội Trưởng Thorne nghi ngờ mọi người lạ và chỉ mở mật đạo cho người có lý do thuyết phục.',
    openingLineEn:
      'Halt! The secret passage into the Obsidian Citadel is strictly sealed tonight. State your business clearly, or turn back now.',
    openingLineVi:
      'Dừng lại! Lối mật đạo vào Thành Trì Hắc Diện đêm nay bị phong tỏa nghiêm ngặt. Hãy nêu rõ mục đích của ngươi, nếu không hãy quay về ngay.',
    voiceName: 'Fenrir',
    accentColor: '#f43f5e',
    personaPrompt: [
      'You are Captain Thorne, the stern but fair gatekeeper guarding the secret passage of the Obsidian Citadel in LexiQuest.',
      'Target level: CEFR B1-B2. Scenario goal: The player must persuade you in clear, logical, respectful English to open the secret gate.',
      'Question their motives, ask for proof or guarantees of safety, and gradually soften if their persuasion is coherent and diplomatic.',
    ].join(' '),
    sampleRepliesEn: [
      'Please hear me out, Captain. I bring urgent news that could protect the citadel from danger.',
      'I respect your duty, and I promise to follow all rules if you grant me safe passage.',
    ],
  },
];

export function getRoleplayScenarioById(
  scenarioId: string | undefined | null
): RoleplayScenarioDefinition | undefined {
  if (!scenarioId) return undefined;
  return ROLEPLAY_SCENARIOS.find((s) => s.id === scenarioId);
}

export function isRoleplayPassed(totalScore: number): boolean {
  return (
    typeof totalScore === 'number' &&
    Number.isFinite(totalScore) &&
    totalScore >= ROLEPLAY_PASS_SCORE
  );
}

export interface RoleplayRewardResult {
  passed: boolean;
  gold: number;
  runeShards: number;
  summonTickets: number;
}

export function evaluateRoleplaySessionReward(
  totalScore: number,
  alreadyCleared: boolean
): RoleplayRewardResult {
  const passed = isRoleplayPassed(totalScore);
  if (!passed) {
    return {
      passed: false,
      gold: 0,
      runeShards: 0,
      summonTickets: 0,
    };
  }
  return {
    passed: true,
    gold: ROLEPLAY_REWARD_GOLD,
    runeShards: ROLEPLAY_REWARD_SHARDS,
    summonTickets: alreadyCleared ? 0 : ROLEPLAY_FIRST_CLEAR_TICKETS,
  };
}
