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

// =============================================================================
// Đợt 25: AI Đấu Khẩu Nhập Vai 3–4 Lượt Với Boss/NPC (6 Kịch Bản)
// =============================================================================

export type RoleplayDuelCefr = 'A2' | 'B1' | 'B2' | 'C1';

export type RoleplayDuelScenarioId =
  | 'tech_internship_interview'
  | 'goblin_merchant_negotiation'
  | 'clear_name_before_lord'
  | 'production_incident_standup'
  | 'midnight_tavern_parley'
  | 'debate_ancient_archmage';

export interface RoleplayDuelScenario {
  id: RoleplayDuelScenarioId;
  titleVi: string;
  titleEn: string;
  npcName: string;
  npcRole: string;
  bossArchetype: string;
  cefr: RoleplayDuelCefr;
  maxTurns: 3 | 4;
  bossWillpower: number;
  openingLineEn: string;
  missionGoalVi: string;
  missionGoalEn: string;
  targetKeywords: string[];
  suggestedOpenersEn: string[];
}

export const ROLEPLAY_DUEL_SCENARIOS: RoleplayDuelScenario[] = [
  {
    id: 'tech_internship_interview',
    titleVi: 'Phỏng Vấn Thực Tập IT',
    titleEn: 'Tech Internship Interview',
    npcName: 'Elena Vance',
    npcRole: 'Engineering Manager',
    bossArchetype: 'clockwork',
    cefr: 'B1',
    maxTurns: 4,
    bossWillpower: 160,
    openingLineEn:
      'Welcome to the engineering interview! Tell me about a software project you built recently, a tough bug you fixed, and how you collaborated with your team.',
    missionGoalVi:
      'Trả lời mạch lạc về dự án đã làm, cách tìm và sửa lỗi (debugging), và kỹ năng phối hợp nhóm.',
    missionGoalEn:
      'Explain your recent project, how you debugged a tricky issue, and how you collaborated with teammates.',
    targetKeywords: ['project', 'debug', 'teamwork', 'feature', 'test', 'solution'],
    suggestedOpenersEn: [
      'I recently built a full-stack web app and debugged an API caching issue with my team.',
      'In my last project, I wrote unit tests to isolate a tricky bug and shared the fix in code review.',
    ],
  },
  {
    id: 'goblin_merchant_negotiation',
    titleVi: 'Mặc Cả Thương Nhân Goblin',
    titleEn: 'Goblin Merchant Negotiation',
    npcName: 'Grizzlefang',
    npcRole: 'Goblin Relic Trader',
    bossArchetype: 'goblin',
    cefr: 'A2',
    maxTurns: 3,
    bossWillpower: 120,
    openingLineEn:
      'Hehe, shiny armor, traveler! This enchanted blade costs 250 gold coins. Why should Grizzlefang give you a discount today?',
    missionGoalVi:
      'Thương lượng giá trang bị một cách lịch sự, đưa ra lý do hoặc đề xuất mua kèm hợp lý.',
    missionGoalEn:
      'Negotiate a fairer price politely using clear reasons or a bundle deal.',
    targetKeywords: ['discount', 'price', 'offer', 'fair', 'gold', 'deal'],
    suggestedOpenersEn: [
      'That price is a little high for me. Could you offer a fair discount if I pay in cash right now?',
      'Would you accept 180 gold coins as a deal? I will also recommend your shop to my guild.',
    ],
  },
  {
    id: 'clear_name_before_lord',
    titleVi: 'Giải Oan Trước Lãnh Chúa',
    titleEn: 'Clear Your Name Before the Lord',
    npcName: 'Lord Aldric',
    npcRole: 'Sovereign of the Citadel',
    bossArchetype: 'undead_knight',
    cefr: 'B2',
    maxTurns: 3,
    bossWillpower: 140,
    openingLineEn:
      'My guards claim you entered the restricted archive after curfew. Present your evidence clearly before I pass judgment.',
    missionGoalVi:
      'Trình bày lý lẽ thuyết phục, nêu bằng chứng ngoại phạm và cam kết bảo vệ thành trì.',
    missionGoalEn:
      'Present logical arguments, clear evidence of innocence, and your commitment to protecting the citadel.',
    targetKeywords: ['evidence', 'innocent', 'witness', 'reason', 'protect', 'truth'],
    suggestedOpenersEn: [
      'My Lord, I am innocent. I entered the archive only to stop a thief, and the night watchman can witness this.',
      'Please examine the evidence carefully: the truth is that I was protecting the royal scrolls from harm.',
    ],
  },
  {
    id: 'production_incident_standup',
    titleVi: 'Báo Cáo Sự Cố Production',
    titleEn: 'Incident Standup Report',
    npcName: 'Marcus Chen',
    npcRole: 'Principal SRE Lead',
    bossArchetype: 'clockwork',
    cefr: 'B2',
    maxTurns: 4,
    bossWillpower: 170,
    openingLineEn:
      'Checkout latency spiked to 4 seconds in production ten minutes ago. Give me the root cause, current impact, and your mitigation plan.',
    missionGoalVi:
      'Giải thích rõ nguyên nhân gốc rễ (root cause), mức độ ảnh hưởng và kế hoạch rollback/khắc phục.',
    missionGoalEn:
      'Summarize the root cause, user impact, and immediate rollback or mitigation steps concisely.',
    targetKeywords: ['latency', 'rollback', 'database', 'monitor', 'mitigate', 'cause'],
    suggestedOpenersEn: [
      'The root cause was an unindexed database query after the deploy; I recommend an immediate rollback.',
      'Traffic latency is affecting 15% of users, so we will mitigate it by scaling workers and monitoring error logs.',
    ],
  },
  {
    id: 'midnight_tavern_parley',
    titleVi: 'Đàm Phán Tại Quán Trọ Đêm',
    titleEn: 'Midnight Tavern Parley',
    npcName: 'Mira Hearth',
    npcRole: 'Lantern Tavern Keeper',
    bossArchetype: 'slime',
    cefr: 'A2',
    maxTurns: 3,
    bossWillpower: 115,
    openingLineEn:
      'Welcome in from the rain, adventurer! We are nearly full tonight. Are you looking for a warm meal, a quiet room, or rumors from the road?',
    missionGoalVi:
      'Hỏi thăm thông tin đường đi, gọi món ăn nóng hoặc đặt phòng nghỉ qua đêm rõ ràng, lịch sự.',
    missionGoalEn:
      'Politely ask for travel directions, order warm food, or book a quiet room for the night.',
    targetKeywords: ['room', 'order', 'quiet', 'directions', 'tonight', 'please'],
    suggestedOpenersEn: [
      'Good evening! Could I book a quiet room for tonight and order a warm soup, please?',
      'Excuse me, I need a room for one night and some directions to the northern tower tomorrow.',
    ],
  },
  {
    id: 'debate_ancient_archmage',
    titleVi: 'Tranh Biện Với Pháp Sư Cổ Đại',
    titleEn: 'Debate the Ancient Archmage',
    npcName: 'Archmage Solon',
    npcRole: 'Keeper of Forbidden Lore',
    bossArchetype: 'dragon_boss',
    cefr: 'C1',
    maxTurns: 4,
    bossWillpower: 190,
    openingLineEn:
      'You argue that arcane knowledge—and modern AI—should be shared openly rather than guarded by a few elites. Defend your thesis against the risks of misuse.',
    missionGoalVi:
      'Bảo vệ quan điểm học thuật sắc bén: cân bằng giữa tính minh bạch, giáo dục cộng đồng và cơ chế kiểm soát rủi ro.',
    missionGoalEn:
      'Defend your academic stance with nuanced reasoning balancing open access, education, and responsible governance.',
    targetKeywords: ['transparency', 'governance', 'equity', 'accountable', 'benefit', 'safeguard'],
    suggestedOpenersEn: [
      'Open access accelerates peer review and equity, provided we establish transparent governance and clear safeguards.',
      'While misuse is a valid concern, concentrating knowledge undermines accountability; education and regulation mitigate risk far better.',
    ],
  },
];

export function getRoleplayDuelScenarioById(
  scenarioId: string | undefined | null
): RoleplayDuelScenario | undefined {
  if (!scenarioId) return undefined;
  return ROLEPLAY_DUEL_SCENARIOS.find((s) => s.id === scenarioId);
}
