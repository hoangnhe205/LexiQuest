import { ENCOUNTERS } from '../data/gameData';
import type {
  ChapterId,
  EncounterNode,
  HeroSaveState,
  LabyrinthCurse,
  LabyrinthEvent,
  LabyrinthFloorMap,
  LabyrinthMerchantOffer,
  LabyrinthModifiers,
  LabyrinthNode,
  LabyrinthNodeType,
  LabyrinthRelic,
  LabyrinthRunState,
} from '../types/game';
import { computeHeroStats } from './stats';
import { computeActiveSetBonuses } from './tacticalBuild';

export const LABYRINTH_TOTAL_FLOORS = 3;
export const LABYRINTH_ROWS_PER_FLOOR = 5;
export const LABYRINTH_STARTING_GOLD = 70;
export const LABYRINTH_SKIP_RELIC_GOLD = 35;
export const LABYRINTH_POTION_PRICE = 45;
export const LABYRINTH_PURIFY_PRICE = 55;

export const LABYRINTH_FULL_CLEAR_REWARD = {
  gold: 250,
  runeShards: 12,
  summonTickets: 2,
} as const;

export const LABYRINTH_REPEAT_REWARD_RATIO = 0.45;

export const LABYRINTH_RELICS: LabyrinthRelic[] = [
  {
    id: 'relic_revive_rune',
    nameVi: 'Hồi Sinh Cổ Ngữ',
    rarity: 'rare',
    icon: '🕊️',
    descriptionVi:
      '1 lần mỗi lượt chạy: khi HP tụt về 0 sẽ tự hồi sinh ngay với 35% Max HP.',
    upgradedDescriptionVi:
      '1 lần mỗi lượt chạy: khi HP tụt về 0 sẽ tự hồi sinh ngay với 55% Max HP.',
    effect: { reviveOncePercent: 0.35 },
    upgradedEffect: { reviveOncePercent: 0.55 },
  },
  {
    id: 'relic_vanguard_buckler',
    nameVi: 'Khiên Khởi Hành',
    rarity: 'common',
    icon: '🛡️',
    descriptionVi: 'Bắt đầu mỗi trận nhận Lá Chắn 18% Max HP.',
    upgradedDescriptionVi: 'Bắt đầu mỗi trận nhận Lá Chắn 30% Max HP.',
    effect: { startShieldPercent: 0.18 },
    upgradedEffect: { startShieldPercent: 0.3 },
  },
  {
    id: 'relic_ink_blade',
    nameVi: 'Mực Kiếm Sắc Bén',
    rarity: 'common',
    icon: '🗡️',
    descriptionVi: '+14% ATK trong toàn bộ trận đấu Mê Cung.',
    upgradedDescriptionVi: '+24% ATK trong toàn bộ trận đấu Mê Cung.',
    effect: { atkPercent: 0.14 },
    upgradedEffect: { atkPercent: 0.24 },
  },
  {
    id: 'relic_chrono_pocket',
    nameVi: 'Đồng Hồ Bỏ Túi',
    rarity: 'common',
    icon: '⏱️',
    descriptionVi: '+2 giây thời gian phản xạ Parry & Né Đòn (Dodge).',
    upgradedDescriptionVi: '+3.5 giây thời gian phản xạ Parry & Né Đòn (Dodge).',
    effect: { extraParryDodgeSec: 2 },
    upgradedEffect: { extraParryDodgeSec: 3.5 },
  },
  {
    id: 'relic_crimson_quill',
    nameVi: 'Lông Ngỗng Đỏ',
    rarity: 'rare',
    icon: '🪶',
    descriptionVi: '+15% tỉ lệ Chí Mạng và +20% sát thương Chí Mạng.',
    upgradedDescriptionVi: '+25% tỉ lệ Chí Mạng và +35% sát thương Chí Mạng.',
    effect: { critRateBonus: 0.15, critDamageBonus: 0.2 },
    upgradedEffect: { critRateBonus: 0.25, critDamageBonus: 0.35 },
  },
  {
    id: 'relic_scholar_vial',
    nameVi: 'Lọ Mực Hồi Phục',
    rarity: 'common',
    icon: '🧪',
    descriptionVi: 'Hồi 6 HP mỗi lần trả lời đúng trong chiến đấu.',
    upgradedDescriptionVi: 'Hồi 11 HP mỗi lần trả lời đúng trong chiến đấu.',
    effect: { healOnCorrect: 6 },
    upgradedEffect: { healOnCorrect: 11 },
  },
  {
    id: 'relic_voice_amp',
    nameVi: 'Loa Cổ Ngữ',
    rarity: 'common',
    icon: '📣',
    descriptionVi: '+20% sát thương Trọng Kích & Hô Chú Ngữ (Voice Chant).',
    upgradedDescriptionVi: '+35% sát thương Trọng Kích & Hô Chú Ngữ (Voice Chant).',
    effect: { heavyAndVoiceDmgBonus: 0.2 },
    upgradedEffect: { heavyAndVoiceDmgBonus: 0.35 },
  },
  {
    id: 'relic_golden_abacus',
    nameVi: 'Bàn Tính Vàng',
    rarity: 'common',
    icon: '🧮',
    descriptionVi: '+35% Vàng Mê Cung nhận được sau mỗi phòng chiến đấu.',
    upgradedDescriptionVi: '+60% Vàng Mê Cung nhận được sau mỗi phòng chiến đấu.',
    effect: { labyrinthGoldBonusPercent: 0.35 },
    upgradedEffect: { labyrinthGoldBonusPercent: 0.6 },
  },
  {
    id: 'relic_obsidian_plate',
    nameVi: 'Giáp Đá Hắc Diện',
    rarity: 'rare',
    icon: '🪨',
    descriptionVi: 'Giảm 16% sát thương nhận vào và tăng +20 Max HP.',
    upgradedDescriptionVi: 'Giảm 26% sát thương nhận vào và tăng +40 Max HP.',
    effect: { damageReductionPercent: 0.16, maxHpBonus: 20 },
    upgradedEffect: { damageReductionPercent: 0.26, maxHpBonus: 40 },
  },
  {
    id: 'relic_breaker_hammer',
    nameVi: 'Búa Phá Ngữ',
    rarity: 'rare',
    icon: '🔨',
    descriptionVi: '+1 điểm Phá Khiên khi đánh trúng Điểm Yếu kẻ địch.',
    upgradedDescriptionVi: '+2 điểm Phá Khiên và +10% ATK trong Mê Cung.',
    effect: { bonusBreakPoints: 1 },
    upgradedEffect: { bonusBreakPoints: 2, atkPercent: 0.1 },
  },
  {
    id: 'relic_hearth_ember',
    nameVi: 'Than Lửa Trại',
    rarity: 'common',
    icon: '🔥',
    descriptionVi: 'Tự động hồi 15% Max HP sau mỗi chiến thắng trong Mê Cung.',
    upgradedDescriptionVi:
      'Tự động hồi 25% Max HP sau mỗi chiến thắng trong Mê Cung.',
    effect: { postBattleHealPercent: 0.15 },
    upgradedEffect: { postBattleHealPercent: 0.25 },
  },
  {
    id: 'relic_spirit_bell',
    nameVi: 'Chuông Linh Thú',
    rarity: 'rare',
    icon: '🔔',
    descriptionVi: 'Khởi đầu trận có sẵn +30 Nộ Linh Thú & +10% sát thương Chí Mạng.',
    upgradedDescriptionVi:
      'Khởi đầu trận có sẵn +50 Nộ Linh Thú & +20% sát thương Chí Mạng.',
    effect: { companionRageStart: 30, critDamageBonus: 0.1 },
    upgradedEffect: { companionRageStart: 50, critDamageBonus: 0.2 },
  },
];

export const LABYRINTH_CURSES: LabyrinthCurse[] = [
  {
    id: 'curse_heavy_tome',
    nameVi: 'Gánh Nặng Cổ Thư',
    icon: '📕',
    descriptionVi: 'Mất ngay 12 HP mỗi khi bước vào phòng chiến đấu.',
    effect: { startHpLoss: 12 },
  },
  {
    id: 'curse_rusted_clock',
    nameVi: 'Đồng Hồ Gỉ Sét',
    icon: '⏳',
    descriptionVi: 'Giảm 1.5 giây cửa sổ Parry & Né Đòn (Dodge).',
    effect: { parryDodgeTimeDeltaSec: -1.5 },
  },
  {
    id: 'curse_fragile_ink',
    nameVi: 'Mực Rạn Nứt',
    icon: '🩸',
    descriptionVi: 'Nhận thêm +15% sát thương từ đòn đánh của kẻ địch.',
    effect: { extraDamageTakenPercent: 0.15 },
  },
  {
    id: 'curse_dull_blade',
    nameVi: 'Lưỡi Kiếm Cùn',
    icon: '⛓️',
    descriptionVi: 'Giảm 10% sát thương tấn công (ATK) trong Mê Cung.',
    effect: { atkPercentDelta: -0.1 },
  },
];

export const LABYRINTH_EVENTS: LabyrinthEvent[] = [
  {
    id: 'event_whispering_fountain',
    titleVi: 'Đài Phun Nước Thì Thầm',
    titleEn: 'The Whispering Fountain',
    storyEn:
      'A glowing silver fountain murmurs ancient proverbs in the dark corridor. An inscription reads: "Drink for strength, or toss a coin for fortune."',
    hintVi:
      'Một đài phun nước ánh bạc thì thầm cổ ngữ: "Uống để hồi sinh lực, hoặc ném đồng xu cầu vận may."',
    choices: [
      {
        id: 'drink',
        labelEn: 'Drink the luminous water (+30% HP)',
        labelVi: 'Uống dòng nước phát sáng (Hồi 30% Max HP)',
        hpDeltaPercent: 0.3,
        outcomeVi: 'Dòng nước mát lạnh giúp bạn hồi phục 30% sinh lực!',
      },
      {
        id: 'toss_coin',
        labelEn: 'Toss 30 Labyrinth Gold into the basin (Gain 1 Relic)',
        labelVi: 'Ném 30 Vàng Mê Cung xuống hồ (Nhận 1 Di Vật ngẫu nhiên)',
        goldDelta: -30,
        grantRandomRelic: true,
        outcomeVi:
          'Mặt nước gợn sóng vàng rực và đẩy lên một Di Vật Cổ Ngữ!',
      },
      {
        id: 'leave',
        labelEn: 'Keep moving quietly (+20 Labyrinth Gold)',
        labelVi: 'Thu nhặt vài đồng xu rơi quanh bệ (+20 Vàng Mê Cung)',
        goldDelta: 20,
        outcomeVi: 'Bạn nhặt được 20 Vàng Mê Cung dọc chân đài phun nước.',
      },
    ],
  },
  {
    id: 'event_cursed_tome',
    titleVi: 'Cuốn Cổ Thư Phong Ấn',
    titleEn: 'The Sealed Grimoire',
    storyEn:
      'An obsidian book floats above a stone pedestal, humming with forbidden vocabulary. Touching it promises rare power at a dark cost.',
    hintVi:
      'Một cuốn cổ thư hắc diện lơ lửng trên bệ đá, hứa hẹn sức mạnh hiếm có nhưng kèm cái giá đen tối.',
    choices: [
      {
        id: 'read_tome',
        labelEn: 'Open the tome (Gain 1 Relic, suffer 1 Curse)',
        labelVi: 'Mở đọc Cổ Thư (Nhận 1 Di Vật, nhưng dính 1 Lời Nguyền)',
        grantRandomRelic: true,
        addRandomCurse: true,
        outcomeVi:
          'Tri thức cổ xưa ban cho bạn 1 Di Vật, nhưng bóng tối để lại 1 Lời Nguyền!',
      },
      {
        id: 'burn_tome',
        labelEn: 'Burn the dark pages (Purify 1 Curse, lose 10% HP)',
        labelVi: 'Đốt trang sách hắc ám (Gỡ 1 Lời Nguyền, mất 10% HP)',
        purifyRandomCurse: true,
        hpDeltaPercent: -0.1,
        outcomeVi:
          'Ngọn lửa bùng lên đốt cháy 1 Lời Nguyền, nhưng làm bạn bị bỏng nhẹ.',
      },
      {
        id: 'walk_away',
        labelEn: 'Step back safely (+15 Labyrinth Gold)',
        labelVi: 'Rời đi an toàn và giữ sức (+15 Vàng Mê Cung)',
        goldDelta: 15,
        outcomeVi: 'Bạn cẩn trọng rút lui và nhặt thêm 15 Vàng Mê Cung.',
      },
    ],
  },
  {
    id: 'event_clockwork_gambler',
    titleVi: 'Tay Bạc Đồng Hồ',
    titleEn: 'The Clockwork Gambler',
    storyEn:
      'A brass automaton shuffles three gleaming rune cards. "Care for a quick wager, traveler? Fortune favors bold scholars!"',
    hintVi:
      'Một người máy đồng thau xào 3 lá bài cổ ngữ và mời bạn đánh cược bằng chút sinh lực hoặc tiền vàng.',
    choices: [
      {
        id: 'bold_wager',
        labelEn: 'Accept the bold wager (-15% HP, +85 Labyrinth Gold)',
        labelVi: 'Chơi lớn (Mất 15% HP, thắng +85 Vàng Mê Cung)',
        hpDeltaPercent: -0.15,
        goldDelta: 85,
        outcomeVi: 'Bạn chịu một cú giật điện nhẹ nhưng thắng đậm +85 Vàng Mê Cung!',
      },
      {
        id: 'safe_trade',
        labelEn: 'Ask for a modest pouch (+35 Labyrinth Gold)',
        labelVi: 'Đổi vài câu đố lấy tiền lẻ (+35 Vàng Mê Cung)',
        goldDelta: 35,
        outcomeVi: 'Người máy gật gù thưởng bạn 35 Vàng Mê Cung.',
      },
    ],
  },
  {
    id: 'event_wandering_scribe',
    titleVi: 'Học Giả Lang Thang',
    titleEn: 'The Wandering Scribe',
    storyEn:
      'An elderly scribe sits beside a flickering lantern, repairing torn manuscripts. "Share a quiet moment, and I will mend your wounds or your spirit."',
    hintVi:
      'Một vị học giả già ngồi cạnh đèn dầu, sẵn lòng chữa lành vết thương hoặc thanh tẩy lời nguyền cho bạn.',
    choices: [
      {
        id: 'mend_wounds',
        labelEn: 'Ask for herbal tea (+25% HP)',
        labelVi: 'Nhận tách trà thảo mộc (Hồi 25% Max HP)',
        hpDeltaPercent: 0.25,
        outcomeVi: 'Tách trà ấm áp giúp bạn hồi phục 25% sinh lực.',
      },
      {
        id: 'cleanse_spirit',
        labelEn: 'Request a cleansing chant (Purify 1 Curse)',
        labelVi: 'Nhờ đọc chú thanh tẩy (Gỡ 1 Lời Nguyền)',
        purifyRandomCurse: true,
        outcomeVi: 'Tiếng tụng cổ ngữ êm dịu hóa giải 1 Lời Nguyền trên người bạn.',
      },
    ],
  },
  {
    id: 'event_obsidian_shrine',
    titleVi: 'Bệ Thờ Hắc Diện',
    titleEn: 'Shrine of Obsidian Echoes',
    storyEn:
      'A towering black altar demands a drop of vitality in exchange for a relic forged by ancient wordsmiths.',
    hintVi:
      'Bệ thờ hắc diện yêu cầu hiến một phần sinh lực để đổi lấy Di Vật rèn bởi các bậc thầy cổ ngữ.',
    choices: [
      {
        id: 'offer_blood',
        labelEn: 'Offer vitality (-20% HP, Gain 1 Relic)',
        labelVi: 'Hiến tế 20% HP để nhận 1 Di Vật ngẫu nhiên',
        hpDeltaPercent: -0.2,
        grantRandomRelic: true,
        outcomeVi: 'Bệ thờ rực sáng, trao tặng bạn 1 Di Vật quý giá!',
      },
      {
        id: 'pray_respectfully',
        labelEn: 'Bow respectfully (+15% HP)',
        labelVi: 'Cúi chào cung kính (Hồi 15% HP)',
        hpDeltaPercent: 0.15,
        outcomeVi: 'Ánh sáng dịu nhẹ hồi phục cho bạn 15% sinh lực.',
      },
    ],
  },
  {
    id: 'event_merchant_wreckage',
    titleVi: 'Xe Hàng Đổ Nát',
    titleEn: 'Overturned Caravan',
    storyEn:
      'A wooden supply cart lies shattered across the stone tiles. Crates of gold coins and sealed chests spill into the shadows.',
    hintVi:
      'Một cỗ xe tiếp tế bị lật giữa hành lang, đầy rương vàng và hộp cổ vật rơi vãi.',
    choices: [
      {
        id: 'loot_chest',
        labelEn: 'Pry open the heavy chest (Gain 1 Relic, -12% HP)',
        labelVi: 'Cạy mở chiếc rương nặng (Nhận 1 Di Vật, mất 12% HP do bẫy)',
        hpDeltaPercent: -0.12,
        grantRandomRelic: true,
        outcomeVi: 'Bẫy kim bắn sượt qua tay bạn, nhưng bên trong là 1 Di Vật!',
      },
      {
        id: 'gather_coins',
        labelEn: 'Gather scattered gold safely (+55 Labyrinth Gold)',
        labelVi: 'Nhặt nhanh số vàng rơi vãi (+55 Vàng Mê Cung)',
        goldDelta: 55,
        outcomeVi: 'Bạn gom gọn 55 Vàng Mê Cung mà không chạm vào bẫy.',
      },
    ],
  },
  {
    id: 'event_echo_mirror',
    titleVi: 'Tấm Gương Vọng Âm',
    titleEn: 'Mirror of Echoes',
    storyEn:
      'Your reflection speaks in fluent English: "Face your shadow to grow stronger, or shatter the glass for gold."',
    hintVi:
      'Hình ảnh trong gương lên tiếng: "Đối mặt bóng tối để nhận sức mạnh, hoặc đập vỡ gương lấy vàng."',
    choices: [
      {
        id: 'embrace_echo',
        labelEn: 'Embrace the reflection (+20% HP & +25 Gold)',
        labelVi: 'Lắng nghe chính mình (+20% HP & +25 Vàng Mê Cung)',
        hpDeltaPercent: 0.2,
        goldDelta: 25,
        outcomeVi: 'Tâm trí sáng suốt hơn — bạn hồi 20% HP và nhận 25 Vàng.',
      },
      {
        id: 'shatter_mirror',
        labelEn: 'Shatter the gilded frame (+95 Gold, suffer 1 Curse)',
        labelVi: 'Đập vỡ khung gương vàng (+95 Vàng, dính 1 Lời Nguyền)',
        goldDelta: 95,
        addRandomCurse: true,
        outcomeVi: 'Bạn lấy được 95 Vàng, nhưng mảnh vỡ nguyền rủa bám lấy bạn!',
      },
    ],
  },
  {
    id: 'event_forgotten_forge',
    titleVi: 'Lò Rèn Lãng Quên',
    titleEn: 'The Forgotten Anvil',
    storyEn:
      'Warm embers still glow inside a deserted dwarven forge. A gleaming relic rests untouched beside a pile of dark slag.',
    hintVi:
      'Lò rèn cổ vẫn còn than hồng, bên cạnh là một Di Vật sáng lấp lánh.',
    choices: [
      {
        id: 'claim_relic',
        labelEn: 'Pay 40 Labyrinth Gold to quench and claim the relic',
        labelVi: 'Trả 40 Vàng Mê Cung để tôi luyện & lấy 1 Di Vật',
        goldDelta: -40,
        grantRandomRelic: true,
        outcomeVi: 'Di Vật tỏa sáng rực rỡ khi bạn hoàn tất nghi thức tôi luyện!',
      },
      {
        id: 'rest_by_fire',
        labelEn: 'Warm yourself by the embers (+25% HP)',
        labelVi: 'Sưởi ấm bên lò rèn (Hồi 25% Max HP)',
        hpDeltaPercent: 0.25,
        outcomeVi: 'Hơi ấm từ lò rèn giúp bạn phục hồi 25% sinh lực.',
      },
    ],
  },
  {
    id: 'event_riddle_sphinx',
    titleVi: 'Tượng Nhân Sư Đố Chữ',
    titleEn: 'The Riddle of the Sphinx',
    storyEn:
      'A sandstone sphinx blocks the archway: "The more you learn, the more you realize how much remains. Choose wisdom or wealth."',
    hintVi:
      'Tượng Nhân Sư chặn cổng và yêu cầu bạn chọn giữa trí tuệ (Di Vật) hoặc của cải (Vàng).',
    choices: [
      {
        id: 'choose_wisdom',
        labelEn: 'Choose wisdom (Gain 1 Relic, -10% HP)',
        labelVi: 'Chọn trí tuệ (Nhận 1 Di Vật, tốn 10% HP thử thách)',
        hpDeltaPercent: -0.1,
        grantRandomRelic: true,
        outcomeVi: 'Nhân Sư hài lòng với câu đáp của bạn và trao 1 Di Vật!',
      },
      {
        id: 'choose_wealth',
        labelEn: 'Choose wealth (+65 Labyrinth Gold)',
        labelVi: 'Chọn của cải (+65 Vàng Mê Cung)',
        goldDelta: 65,
        outcomeVi: 'Một khe đá mở ra, đổ xuống 65 Vàng Mê Cung.',
      },
    ],
  },
  {
    id: 'event_moonlit_camp',
    titleVi: 'Trạm Dừng Ánh Trăng',
    titleEn: 'Moonlit Sanctuary',
    storyEn:
      'Soft moonlight streams through a cracked ceiling onto a peaceful patch of moss. No monsters dare enter this sanctuary.',
    hintVi:
      'Ánh trăng chiếu xuống một khoảnh rêu yên bình nơi quái vật không dám bén mảng.',
    choices: [
      {
        id: 'deep_breath',
        labelEn: 'Rest peacefully (+35% HP)',
        labelVi: 'Nghỉ ngơi thư thái (Hồi 35% Max HP)',
        hpDeltaPercent: 0.35,
        outcomeVi: 'Giấc nghỉ ngắn dưới ánh trăng giúp bạn hồi 35% sinh lực.',
      },
      {
        id: 'meditate_purify',
        labelEn: 'Meditate under moonlight (Purify 1 Curse & +15% HP)',
        labelVi: 'Thiền dưới ánh trăng (Gỡ 1 Lời Nguyền & hồi 15% HP)',
        purifyRandomCurse: true,
        hpDeltaPercent: 0.15,
        outcomeVi: 'Ánh trăng gột rửa 1 Lời Nguyền và giúp bạn hồi thêm 15% HP.',
      },
    ],
  },
];

export function getLabyrinthRelicById(id: string): LabyrinthRelic | undefined {
  return LABYRINTH_RELICS.find((r) => r.id === id);
}

export function getLabyrinthCurseById(id: string): LabyrinthCurse | undefined {
  return LABYRINTH_CURSES.find((c) => c.id === id);
}

export function getLabyrinthEventById(id: string): LabyrinthEvent | undefined {
  return LABYRINTH_EVENTS.find((e) => e.id === id);
}

/**
 * PRNG xác định (Mulberry32) để toàn bộ bản đồ, sự kiện và kiểm thử ổn định theo seed.
 */
export function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Bộ sinh bản đồ DAG phân nhánh chuẩn cho 1 tầng (5 hàng, row 0..4):
 * - Row 0: đúng 3 ô 'combat'
 * - Row 1..3: mỗi hàng 2-3 ô, bảo đảm có ít nhất 1 'campfire', 1 'event', 1 'merchant', 1 'elite'
 * - Row 4: đúng 1 ô 'boss'
 * - Cạnh nối không cắt chéo, mọi ô hàng 0..3 có ít nhất 1 lối lên, mọi ô hàng 1..4 đều có lối vào.
 */
export function generateLabyrinthFloor(
  floor: 1 | 2 | 3,
  seed: number
): LabyrinthFloorMap {
  const rng = createSeededRng((seed ^ (floor * 2654435761)) >>> 0);

  // Số ô mỗi hàng: row 0 = 3, row 1..3 = 2..3 (ít nhất tổng 7 ô), row 4 = 1
  const row1Count = rng() < 0.65 ? 3 : 2;
  const row2Count = rng() < 0.7 ? 3 : 2;
  const row3Count = rng() < 0.6 ? 3 : 2;
  const counts = [3, row1Count, row2Count, row3Count, 1];

  const middleTotal = row1Count + row2Count + row3Count;

  // Chuẩn bị loại phòng cho các hàng giữa (row 1..3) bảo đảm đủ 4 loại bắt buộc
  const fillerPool: LabyrinthNodeType[] =
    floor === 1
      ? ['combat', 'combat', 'event', 'elite', 'campfire']
      : floor === 2
        ? ['combat', 'elite', 'event', 'merchant', 'campfire']
        : ['elite', 'combat', 'event', 'campfire', 'merchant'];

  // Đặt chắc chắn 1 campfire ở row 3 (gần Boss) và phân bổ 3 loại bắt buộc còn lại (event, merchant, elite)
  const middleTypes: LabyrinthNodeType[] = ['event', 'merchant', 'elite'];
  while (middleTypes.length < middleTotal - 1) {
    const picked = fillerPool[Math.floor(rng() * fillerPool.length)];
    middleTypes.push(picked);
  }
  const shuffledNonCampfire = shuffleWithRng(middleTypes, rng);

  // Chèn 'campfire' chắc chắn vào một vị trí thuộc row 3
  const row3StartIdx = row1Count + row2Count;
  const campfireOffsetInRow3 = Math.floor(rng() * row3Count);
  const fullMiddleTypes = [...shuffledNonCampfire];
  fullMiddleTypes.splice(row3StartIdx + campfireOffsetInRow3, 0, 'campfire');

  // Khởi tạo nodes theo hàng
  const rows: LabyrinthNode[][] = [];
  let middleCursor = 0;

  for (let row = 0; row < LABYRINTH_ROWS_PER_FLOOR; row += 1) {
    const count = counts[row];
    const rowNodes: LabyrinthNode[] = [];
    const colPositions =
      count === 1 ? [1] : count === 2 ? [0, 2] : [0, 1, 2];

    for (let i = 0; i < count; i += 1) {
      let type: LabyrinthNodeType;
      if (row === 0) {
        type = 'combat';
      } else if (row === LABYRINTH_ROWS_PER_FLOOR - 1) {
        type = 'boss';
      } else {
        type = fullMiddleTypes[middleCursor];
        middleCursor += 1;
      }

      rowNodes.push({
        id: `f${floor}_r${row}_c${i}`,
        floor,
        row,
        col: colPositions[i],
        type,
        nextNodeIds: [],
        completed: false,
      });
    }
    rows.push(rowNodes);
  }

  // Nối cạnh phẳng (không giao chéo) giữa row r và row r + 1
  for (let r = 0; r < LABYRINTH_ROWS_PER_FLOOR - 1; r += 1) {
    const curr = rows[r];
    const next = rows[r + 1];
    const A = curr.length;
    const B = next.length;

    const addEdge = (fromIdx: number, toIdx: number) => {
      const targetId = next[toIdx].id;
      if (!curr[fromIdx].nextNodeIds.includes(targetId)) {
        curr[fromIdx].nextNodeIds.push(targetId);
      }
    };

    if (B === 1) {
      for (let i = 0; i < A; i += 1) addEdge(i, 0);
      continue;
    }

    if (A === B) {
      // Nối thẳng song song 1-1 trước để đảm bảo phủ 100% cả 2 chiều
      for (let i = 0; i < A; i += 1) addEdge(i, i);
      // Thêm nhánh phụ không cắt chéo giữa các cặp kề nhau (chỉ chọn 1 hướng trong mỗi cặp)
      for (let i = 0; i < A - 1; i += 1) {
        const roll = rng();
        if (roll < 0.38) {
          addEdge(i, i + 1);
        } else if (roll < 0.76) {
          addEdge(i + 1, i);
        }
      }
    } else if (A === 3 && B === 2) {
      addEdge(0, 0);
      addEdge(2, 1);
      const roll = rng();
      if (roll < 0.55) {
        addEdge(1, 0);
        addEdge(1, 1);
      } else if (roll < 0.78) {
        addEdge(1, 0);
      } else {
        addEdge(1, 1);
      }
    } else if (A === 2 && B === 3) {
      addEdge(0, 0);
      addEdge(1, 2);
      const roll = rng();
      if (roll < 0.55) {
        addEdge(0, 1);
        addEdge(1, 1);
      } else if (roll < 0.78) {
        addEdge(0, 1);
      } else {
        addEdge(1, 1);
      }
    } else {
      // Fallback tổng quát nếu số ô thay đổi trong tương lai
      for (let i = 0; i < A; i += 1) {
        const mapped = Math.min(B - 1, Math.floor((i * B) / A));
        addEdge(i, mapped);
      }
      for (let j = 0; j < B; j += 1) {
        const hasIncoming = curr.some((n) => n.nextNodeIds.includes(next[j].id));
        if (!hasIncoming) {
          const mappedSrc = Math.min(A - 1, Math.floor((j * A) / B));
          addEdge(mappedSrc, j);
        }
      }
    }
  }

  return {
    floor,
    nodes: rows.flat(),
  };
}

/**
 * Khởi tạo một lượt chạy Mê Cung Cổ Ngữ 3 tầng mới từ chỉ số hiện tại của Hiệp sĩ.
 */
export function createLabyrinthRun(
  hero: HeroSaveState,
  seed: number = Date.now()
): LabyrinthRunState {
  const safeSeed = (Math.floor(seed) >>> 0) || 1337;
  const stats = computeHeroStats(hero);
  const setSummary = computeActiveSetBonuses(hero);
  const maxHp = Math.max(
    1,
    Math.round(stats.maxHp * (1 + setSummary.totals.hpPercent))
  );

  return {
    runId: `lab_${safeSeed.toString(36)}`,
    seed: safeSeed,
    floor: 1,
    floors: {
      1: generateLabyrinthFloor(1, safeSeed),
      2: generateLabyrinthFloor(2, safeSeed),
      3: generateLabyrinthFloor(3, safeSeed),
    },
    currentNodeId: null,
    currentNodeCompleted: true,
    visitedNodeIds: [],
    clearedRoomsCount: 0,
    currentHp: maxHp,
    maxHp,
    labyrinthGold: LABYRINTH_STARTING_GOLD,
    relics: [],
    curses: [],
    reviveUsed: false,
    pendingRewardRelicIds: null,
    activeEventId: null,
    merchantOffers: null,
    seenEventIds: [],
  };
}

/**
 * Trả về danh sách ID các ô được phép bước vào tiếp theo:
 * - Nếu chưa chọn phòng nào trên tầng hiện tại -> toàn bộ ô ở Row 0
 * - Nếu đã hoàn thành phòng hiện tại -> chỉ các `nextNodeIds` của phòng hiện tại
 * - Nếu phòng hiện tại chưa hoàn thành hoặc đang chờ chọn thưởng Di Vật -> []
 */
export function getSelectableNodeIds(run: LabyrinthRunState): string[] {
  if (run.currentHp <= 0) return [];
  if (run.pendingRewardRelicIds && run.pendingRewardRelicIds.length > 0) {
    return [];
  }
  const floorMap = run.floors[run.floor];
  if (!floorMap) return [];

  if (!run.currentNodeId) {
    return floorMap.nodes
      .filter((n) => n.row === 0 && !n.completed)
      .map((n) => n.id);
  }

  if (!run.currentNodeCompleted) {
    return [];
  }

  const current = floorMap.nodes.find((n) => n.id === run.currentNodeId);
  if (!current) return [];
  return [...current.nextNodeIds];
}

/**
 * Cộng dồn toàn bộ hiệu ứng từ Di Vật (thường & +1) và Lời Nguyền thành 1 object chuẩn truyền vào BattleArena.
 */
export function computeLabyrinthModifiers(
  run: LabyrinthRunState
): LabyrinthModifiers {
  const mods: LabyrinthModifiers = {
    atkPercent: 0,
    maxHpBonus: 0,
    startShieldPercent: 0,
    startHpLoss: 0,
    extraParryDodgeSec: 0,
    critRateBonus: 0,
    critDamageBonus: 0,
    heavyAndVoiceDmgBonus: 0,
    healOnCorrect: 0,
    postBattleHealPercent: 0,
    damageReductionPercent: 0,
    labyrinthGoldBonusPercent: 0,
    reviveOncePercent: 0,
    bonusBreakPoints: 0,
    companionRageStart: 0,
    healEfficiencyMult: 1,
  };

  for (const owned of run.relics) {
    const def = getLabyrinthRelicById(owned.id);
    if (!def) continue;
    const eff = owned.upgraded ? def.upgradedEffect : def.effect;
    if (eff.atkPercent) mods.atkPercent += eff.atkPercent;
    if (eff.maxHpBonus) mods.maxHpBonus += eff.maxHpBonus;
    if (eff.startShieldPercent) mods.startShieldPercent += eff.startShieldPercent;
    if (eff.extraParryDodgeSec) mods.extraParryDodgeSec += eff.extraParryDodgeSec;
    if (eff.critRateBonus) mods.critRateBonus += eff.critRateBonus;
    if (eff.critDamageBonus) mods.critDamageBonus += eff.critDamageBonus;
    if (eff.heavyAndVoiceDmgBonus) {
      mods.heavyAndVoiceDmgBonus += eff.heavyAndVoiceDmgBonus;
    }
    if (eff.healOnCorrect) mods.healOnCorrect += eff.healOnCorrect;
    if (eff.postBattleHealPercent) {
      mods.postBattleHealPercent += eff.postBattleHealPercent;
    }
    if (eff.damageReductionPercent) {
      mods.damageReductionPercent += eff.damageReductionPercent;
    }
    if (eff.labyrinthGoldBonusPercent) {
      mods.labyrinthGoldBonusPercent += eff.labyrinthGoldBonusPercent;
    }
    if (eff.reviveOncePercent && !run.reviveUsed) {
      mods.reviveOncePercent = Math.max(
        mods.reviveOncePercent,
        eff.reviveOncePercent
      );
    }
    if (eff.bonusBreakPoints) mods.bonusBreakPoints += eff.bonusBreakPoints;
    if (eff.companionRageStart) mods.companionRageStart += eff.companionRageStart;
  }

  for (const curseId of run.curses) {
    const curse = getLabyrinthCurseById(curseId);
    if (!curse) continue;
    const eff = curse.effect;
    if (eff.startHpLoss) mods.startHpLoss += eff.startHpLoss;
    if (eff.extraDamageTakenPercent) {
      mods.damageReductionPercent -= eff.extraDamageTakenPercent;
    }
    if (eff.parryDodgeTimeDeltaSec) {
      mods.extraParryDodgeSec += eff.parryDodgeTimeDeltaSec;
    }
    if (eff.atkPercentDelta) {
      mods.atkPercent += eff.atkPercentDelta;
    }
    if (eff.healEfficiencyDelta) {
      mods.healEfficiencyMult = Math.max(
        0.4,
        mods.healEfficiencyMult + eff.healEfficiencyDelta
      );
    }
  }

  // Làm tròn gọn tránh sai số dấu phẩy động
  mods.atkPercent = Number(mods.atkPercent.toFixed(4));
  mods.startShieldPercent = Number(mods.startShieldPercent.toFixed(4));
  mods.extraParryDodgeSec = Number(mods.extraParryDodgeSec.toFixed(2));
  mods.critRateBonus = Number(mods.critRateBonus.toFixed(4));
  mods.critDamageBonus = Number(mods.critDamageBonus.toFixed(4));
  mods.heavyAndVoiceDmgBonus = Number(mods.heavyAndVoiceDmgBonus.toFixed(4));
  mods.postBattleHealPercent = Number(mods.postBattleHealPercent.toFixed(4));
  mods.damageReductionPercent = Number(
    Math.max(-0.5, Math.min(0.65, mods.damageReductionPercent)).toFixed(4)
  );
  mods.labyrinthGoldBonusPercent = Number(
    mods.labyrinthGoldBonusPercent.toFixed(4)
  );
  mods.reviveOncePercent = Number(mods.reviveOncePercent.toFixed(4));
  mods.healEfficiencyMult = Number(mods.healEfficiencyMult.toFixed(4));

  return mods;
}

export function getEffectiveLabyrinthMaxHp(run: LabyrinthRunState): number {
  const mods = computeLabyrinthModifiers(run);
  return Math.max(1, run.maxHp + mods.maxHpBonus);
}

export function markLabyrinthNodeCompleted(
  run: LabyrinthRunState,
  nodeId: string
): LabyrinthRunState {
  const floorMap = run.floors[run.floor];
  if (!floorMap) return run;

  const alreadyCompleted = floorMap.nodes.some(
    (n) => n.id === nodeId && n.completed
  );
  const nextNodes = floorMap.nodes.map((n) =>
    n.id === nodeId ? { ...n, completed: true } : n
  );
  const visited = run.visitedNodeIds.includes(nodeId)
    ? run.visitedNodeIds
    : [...run.visitedNodeIds, nodeId];

  return {
    ...run,
    floors: {
      ...run.floors,
      [run.floor]: {
        ...floorMap,
        nodes: nextNodes,
      },
    },
    currentNodeId: nodeId,
    currentNodeCompleted: true,
    visitedNodeIds: visited,
    clearedRoomsCount: alreadyCompleted
      ? run.clearedRoomsCount
      : run.clearedRoomsCount + 1,
  };
}

export interface CampfireActionOutcome {
  ok: boolean;
  error?: string;
  summaryVi?: string;
  nextRun: LabyrinthRunState;
}

/**
 * Xử lý 3 hành động tại phòng Lửa Trại (Campfire):
 * - 'rest': hồi 40% Max HP (không vượt quá Max HP hiệu lực)
 * - 'upgrade': nâng cấp 1 Di Vật chưa nâng cấp lên +1 (không nâng quá 1 lần)
 * - 'purify': thanh tẩy 1 Lời Nguyền đang dính
 */
export function applyCampfireAction(
  run: LabyrinthRunState,
  action: 'rest' | 'upgrade' | 'purify',
  targetId?: string
): CampfireActionOutcome {
  const effectiveMaxHp = getEffectiveLabyrinthMaxHp(run);

  if (action === 'rest') {
    const healAmount = Math.max(1, Math.round(effectiveMaxHp * 0.4));
    const nextHp = Math.min(effectiveMaxHp, run.currentHp + healAmount);
    const actualHealed = Math.max(0, nextHp - run.currentHp);
    const updated = {
      ...run,
      currentHp: nextHp,
    };
    const nextRun = run.currentNodeId
      ? markLabyrinthNodeCompleted(updated, run.currentNodeId)
      : updated;
    return {
      ok: true,
      summaryVi: `Nghỉ ngơi bên Lửa Trại: hồi +${actualHealed} HP (${nextHp}/${effectiveMaxHp}).`,
      nextRun,
    };
  }

  if (action === 'upgrade') {
    const idx = targetId
      ? run.relics.findIndex((r) => r.id === targetId)
      : run.relics.findIndex((r) => !r.upgraded);

    if (idx === -1) {
      return {
        ok: false,
        error: 'Không tìm thấy Di Vật hợp lệ để rèn nâng cấp (+1).',
        nextRun: run,
      };
    }

    if (run.relics[idx].upgraded) {
      return {
        ok: false,
        error: 'Di Vật này đã được nâng cấp tối đa (+1) rồi.',
        nextRun: run,
      };
    }

    const relicDef = getLabyrinthRelicById(run.relics[idx].id);
    const prevMaxHp = effectiveMaxHp;
    const nextRelics = run.relics.map((r, i) =>
      i === idx ? { ...r, upgraded: true } : r
    );
    let updated: LabyrinthRunState = {
      ...run,
      relics: nextRelics,
    };
    const nextMaxHp = getEffectiveLabyrinthMaxHp(updated);
    if (nextMaxHp > prevMaxHp) {
      updated = {
        ...updated,
        currentHp: Math.min(nextMaxHp, updated.currentHp + (nextMaxHp - prevMaxHp)),
      };
    }

    const nextRun = run.currentNodeId
      ? markLabyrinthNodeCompleted(updated, run.currentNodeId)
      : updated;

    return {
      ok: true,
      summaryVi: `Đã rèn nâng cấp Di Vật "${relicDef?.nameVi ?? run.relics[idx].id}" lên +1!`,
      nextRun,
    };
  }

  // action === 'purify'
  if (run.curses.length === 0) {
    return {
      ok: false,
      error: 'Bạn hiện không dính Lời Nguyền nào để thanh tẩy.',
      nextRun: run,
    };
  }

  const targetIdx = targetId
    ? run.curses.findIndex((c) => c === targetId)
    : 0;
  if (targetIdx === -1) {
    return {
      ok: false,
      error: 'Không tìm thấy Lời Nguyền cần thanh tẩy.',
      nextRun: run,
    };
  }

  const removedId = run.curses[targetIdx];
  const curseDef = getLabyrinthCurseById(removedId);
  const nextCurses = run.curses.filter((_, i) => i !== targetIdx);
  const updated: LabyrinthRunState = {
    ...run,
    curses: nextCurses,
  };
  const nextRun = run.currentNodeId
    ? markLabyrinthNodeCompleted(updated, run.currentNodeId)
    : updated;

  return {
    ok: true,
    summaryVi: `Đã thanh tẩy Lời Nguyền "${curseDef?.nameVi ?? removedId}" bên ngọn Lửa Trại!`,
    nextRun,
  };
}

/**
 * Bốc ngẫu nhiên `count` Di Vật chưa sở hữu (fallback sang toàn bộ kho nếu đã sở hữu gần hết).
 */
export function rollRelicChoices(
  run: LabyrinthRunState,
  count = 3,
  seed: number = run.seed + run.clearedRoomsCount * 97 + run.floor * 31
): LabyrinthRelic[] {
  const rng = createSeededRng(seed);
  const ownedIds = new Set(run.relics.map((r) => r.id));
  const unowned = LABYRINTH_RELICS.filter((r) => !ownedIds.has(r.id));
  const pool = unowned.length >= count ? unowned : [...LABYRINTH_RELICS];
  return shuffleWithRng(pool, rng).slice(0, Math.min(count, pool.length));
}

/**
 * Sinh gian hàng Thương Nhân: 3 Di Vật ngẫu nhiên + Bình Máu (+35% HP, 45V) + Gỡ Lời Nguyền (55V).
 */
export function createMerchantOffers(
  run: LabyrinthRunState,
  seed: number = run.seed + run.clearedRoomsCount * 131 + run.floor * 53
): LabyrinthMerchantOffer[] {
  const relicChoices = rollRelicChoices(run, 3, seed);
  const relicOffers: LabyrinthMerchantOffer[] = relicChoices.map((relic) => ({
    id: `offer_relic_${relic.id}`,
    kind: 'relic',
    nameVi: relic.nameVi,
    descriptionVi: relic.descriptionVi,
    price: relic.rarity === 'rare' ? 95 : 65,
    relicId: relic.id,
    purchased: false,
  }));

  return [
    ...relicOffers,
    {
      id: 'offer_potion',
      kind: 'potion',
      nameVi: 'Bình Máu Cổ Ngữ',
      descriptionVi: 'Hồi ngay 35% Max HP hiện tại.',
      price: LABYRINTH_POTION_PRICE,
      purchased: false,
    },
    {
      id: 'offer_purify',
      kind: 'purify',
      nameVi: 'Nghi Thức Gỡ Nguyền',
      descriptionVi: 'Thanh tẩy ngay 1 Lời Nguyền đang mang trên người.',
      price: LABYRINTH_PURIFY_PRICE,
      purchased: false,
    },
  ];
}

export interface MerchantPurchaseOutcome {
  ok: boolean;
  error?: string;
  summaryVi?: string;
  nextRun: LabyrinthRunState;
}

/**
 * Mua vật phẩm từ Thương Nhân Mê Cung (thuần hàm): trừ Vàng Mê Cung và từ chối nếu thiếu tiền.
 */
export function buyMerchantOffer(
  run: LabyrinthRunState,
  offerId: string
): MerchantPurchaseOutcome {
  const offers = run.merchantOffers ?? [];
  const offer = offers.find((o) => o.id === offerId);
  if (!offer) {
    return {
      ok: false,
      error: 'Vật phẩm này không tồn tại trong quầy Thương Nhân.',
      nextRun: run,
    };
  }
  if (offer.purchased) {
    return {
      ok: false,
      error: 'Bạn đã mua vật phẩm này rồi.',
      nextRun: run,
    };
  }
  if (run.labyrinthGold < offer.price) {
    return {
      ok: false,
      error: `Không đủ Vàng Mê Cung! Cần ${offer.price}V (hiện có ${run.labyrinthGold}V).`,
      nextRun: run,
    };
  }

  if (offer.kind === 'purify' && run.curses.length === 0) {
    return {
      ok: false,
      error: 'Bạn hiện không dính Lời Nguyền nào cần gỡ.',
      nextRun: run,
    };
  }

  const nextOffers = offers.map((o) =>
    o.id === offerId ? { ...o, purchased: true } : o
  );
  const nextGold = run.labyrinthGold - offer.price;
  const prevMaxHp = getEffectiveLabyrinthMaxHp(run);

  if (offer.kind === 'relic' && offer.relicId) {
    const alreadyOwned = run.relics.some((r) => r.id === offer.relicId);
    const nextRelics = alreadyOwned
      ? run.relics.map((r) =>
          r.id === offer.relicId ? { ...r, upgraded: true } : r
        )
      : [...run.relics, { id: offer.relicId, upgraded: false }];

    let nextRun: LabyrinthRunState = {
      ...run,
      labyrinthGold: nextGold,
      relics: nextRelics,
      merchantOffers: nextOffers,
    };
    const nextMaxHp = getEffectiveLabyrinthMaxHp(nextRun);
    if (nextMaxHp > prevMaxHp) {
      nextRun = {
        ...nextRun,
        currentHp: Math.min(nextMaxHp, nextRun.currentHp + (nextMaxHp - prevMaxHp)),
      };
    }
    return {
      ok: true,
      summaryVi: alreadyOwned
        ? `Đã nâng cấp "${offer.nameVi}" lên +1 (-${offer.price}V)!`
        : `Đã mua Di Vật "${offer.nameVi}" (-${offer.price}V)!`,
      nextRun,
    };
  }

  if (offer.kind === 'potion') {
    const healAmt = Math.max(1, Math.round(prevMaxHp * 0.35));
    const nextHp = Math.min(prevMaxHp, run.currentHp + healAmt);
    const actualHeal = Math.max(0, nextHp - run.currentHp);
    return {
      ok: true,
      summaryVi: `Đã uống Bình Máu Cổ Ngữ: hồi +${actualHeal} HP (-${offer.price}V).`,
      nextRun: {
        ...run,
        labyrinthGold: nextGold,
        currentHp: nextHp,
        merchantOffers: nextOffers,
      },
    };
  }

  // offer.kind === 'purify'
  const removedCurseId = run.curses[0];
  const curseDef = getLabyrinthCurseById(removedCurseId);
  return {
    ok: true,
    summaryVi: `Đã gỡ bỏ Lời Nguyền "${curseDef?.nameVi ?? removedCurseId}" (-${offer.price}V).`,
    nextRun: {
      ...run,
      labyrinthGold: nextGold,
      curses: run.curses.slice(1),
      merchantOffers: nextOffers,
    },
  };
}

export function pickLabyrinthEvent(
  run: LabyrinthRunState,
  seed: number = run.seed + run.clearedRoomsCount * 173 + run.floor * 41
): LabyrinthEvent {
  const rng = createSeededRng(seed);
  const unseen = LABYRINTH_EVENTS.filter((e) => !run.seenEventIds.includes(e.id));
  const pool = unseen.length > 0 ? unseen : LABYRINTH_EVENTS;
  return pool[Math.floor(rng() * pool.length)];
}

export interface EventChoiceOutcome {
  ok: boolean;
  error?: string;
  outcomeVi: string;
  gainedRelicNameVi?: string;
  addedCurseNameVi?: string;
  purifiedCurseNameVi?: string;
  nextRun: LabyrinthRunState;
}

export function applyLabyrinthEventChoice(
  run: LabyrinthRunState,
  eventId: string,
  choiceId: string,
  seed: number = run.seed + run.clearedRoomsCount * 199
): EventChoiceOutcome {
  const event = getLabyrinthEventById(eventId);
  if (!event) {
    return {
      ok: false,
      error: 'Không tìm thấy sự kiện Mê Cung.',
      outcomeVi: '',
      nextRun: run,
    };
  }
  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return {
      ok: false,
      error: 'Lựa chọn sự kiện không hợp lệ.',
      outcomeVi: '',
      nextRun: run,
    };
  }

  if (choice.goldDelta && choice.goldDelta < 0 && run.labyrinthGold < Math.abs(choice.goldDelta)) {
    return {
      ok: false,
      error: `Không đủ Vàng Mê Cung! Cần ${Math.abs(choice.goldDelta)}V (hiện có ${run.labyrinthGold}V).`,
      outcomeVi: '',
      nextRun: run,
    };
  }

  const rng = createSeededRng(seed);
  const prevMaxHp = getEffectiveLabyrinthMaxHp(run);
  let nextGold = Math.max(0, run.labyrinthGold + (choice.goldDelta ?? 0));
  let nextRelics = [...run.relics];
  let nextCurses = [...run.curses];
  let gainedRelicNameVi: string | undefined;
  let addedCurseNameVi: string | undefined;
  let purifiedCurseNameVi: string | undefined;

  if (choice.grantRandomRelic) {
    const ownedIds = new Set(nextRelics.map((r) => r.id));
    const unowned = LABYRINTH_RELICS.filter((r) => !ownedIds.has(r.id));
    if (unowned.length > 0) {
      const picked = unowned[Math.floor(rng() * unowned.length)];
      nextRelics.push({ id: picked.id, upgraded: false });
      gainedRelicNameVi = picked.nameVi;
    } else {
      nextGold += 45;
    }
  }

  if (choice.addRandomCurse) {
    const unownedCurses = LABYRINTH_CURSES.filter((c) => !nextCurses.includes(c.id));
    const cursePool = unownedCurses.length > 0 ? unownedCurses : LABYRINTH_CURSES;
    const picked = cursePool[Math.floor(rng() * cursePool.length)];
    nextCurses.push(picked.id);
    addedCurseNameVi = picked.nameVi;
  }

  if (choice.purifyRandomCurse && nextCurses.length > 0) {
    const removedId = nextCurses.shift()!;
    purifiedCurseNameVi = getLabyrinthCurseById(removedId)?.nameVi ?? removedId;
  }

  let updated: LabyrinthRunState = {
    ...run,
    labyrinthGold: nextGold,
    relics: nextRelics,
    curses: nextCurses,
    activeEventId: null,
    seenEventIds: run.seenEventIds.includes(eventId)
      ? run.seenEventIds
      : [...run.seenEventIds, eventId],
  };

  const nextMaxHp = getEffectiveLabyrinthMaxHp(updated);
  let nextHp = updated.currentHp;
  if (nextMaxHp > prevMaxHp) {
    nextHp = Math.min(nextMaxHp, nextHp + (nextMaxHp - prevMaxHp));
  }
  const hpDelta =
    Math.round(nextMaxHp * (choice.hpDeltaPercent ?? 0)) +
    (choice.hpDeltaFlat ?? 0);
  if (hpDelta > 0) {
    nextHp = Math.min(nextMaxHp, nextHp + hpDelta);
  } else if (hpDelta < 0) {
    // Sự kiện mất máu giữ tối thiểu 1 HP để người chơi không chết bất ngờ ngoài trận
    nextHp = Math.max(1, nextHp + hpDelta);
  }

  updated = {
    ...updated,
    currentHp: nextHp,
  };

  const nextRun = run.currentNodeId
    ? markLabyrinthNodeCompleted(updated, run.currentNodeId)
    : updated;

  const extraNotes: string[] = [];
  if (gainedRelicNameVi) extraNotes.push(`Nhận Di Vật: ${gainedRelicNameVi}.`);
  if (addedCurseNameVi) extraNotes.push(`Dính Lời Nguyền: ${addedCurseNameVi}.`);
  if (purifiedCurseNameVi) {
    extraNotes.push(`Đã gỡ Lời Nguyền: ${purifiedCurseNameVi}.`);
  }

  return {
    ok: true,
    outcomeVi: [choice.outcomeVi, ...extraNotes].join(' '),
    gainedRelicNameVi,
    addedCurseNameVi,
    purifiedCurseNameVi,
    nextRun,
  };
}

/**
 * Tạo Encounter chiến đấu cho phòng Mê Cung ('combat' | 'elite' | 'boss') lấy từ ENCOUNTERS đúng tầng CEFR:
 * - Tầng 1: meadow (A1-A2)
 * - Tầng 2: clockwork (A2-B1)
 * - Tầng 3: citadel (B1-B2)
 */
export function buildLabyrinthEncounter(
  floor: 1 | 2 | 3,
  nodeType: 'combat' | 'elite' | 'boss',
  seed: number,
  allEncounters: EncounterNode[] = ENCOUNTERS
): EncounterNode {
  const chapterByFloor: Record<1 | 2 | 3, ChapterId> = {
    1: 'meadow',
    2: 'clockwork',
    3: 'citadel',
  };
  const targetChapter = chapterByFloor[floor];
  const chapterNodes = allEncounters.filter((e) => e.chapterId === targetChapter);

  const desiredKind =
    nodeType === 'boss' ? 'boss' : nodeType === 'elite' ? 'elite' : 'normal';
  const kindMatches = chapterNodes.filter((e) => e.kind === desiredKind);
  const pool =
    kindMatches.length > 0
      ? kindMatches
      : chapterNodes.length > 0
        ? chapterNodes
        : allEncounters;

  const rng = createSeededRng((seed ^ (floor * 9973)) >>> 0);
  const base = pool[Math.floor(rng() * pool.length)];

  const hpMult =
    nodeType === 'boss'
      ? floor === 3
        ? 1.15
        : 1.05
      : nodeType === 'elite'
        ? 1.08
        : 0.92;
  const atkMult =
    nodeType === 'boss'
      ? 1.08
      : nodeType === 'elite'
        ? 1.05
        : 0.94;

  const tagVi =
    nodeType === 'boss'
      ? `Boss Tầng ${floor}`
      : nodeType === 'elite'
        ? `Tinh Anh Tầng ${floor}`
        : `Mê Cung Tầng ${floor}`;

  return {
    ...base,
    id: `labyrinth_f${floor}_${nodeType}_${Math.abs(Math.floor(seed))}`,
    stageNumber: floor,
    nameVi: `${base.nameVi} (${tagVi})`,
    subtitleEn: `${base.subtitleEn} · Labyrinth F${floor}`,
    kind: desiredKind,
    maxHp: Math.max(80, Math.round(base.maxHp * hpMult)),
    atk: Math.max(10, Math.round(base.atk * atkMult)),
    rewardXp: Math.round(base.rewardXp * 0.9),
    rewardGold: 0, // Vàng Mê Cung & Meta reward do hệ thống Mê Cung trao riêng
    rewardShards: 0,
    lootPoolIds: [],
    isRepeatable: false,
    unlockRequirementId: undefined,
  };
}

/**
 * Tính Vàng Mê Cung thưởng sau khi thắng 1 phòng chiến đấu.
 */
export function calculateLabyrinthRoomGold(
  floor: 1 | 2 | 3,
  nodeType: 'combat' | 'elite' | 'boss',
  run: LabyrinthRunState
): number {
  const baseGold =
    nodeType === 'boss'
      ? 65 + floor * 15
      : nodeType === 'elite'
        ? 45 + floor * 10
        : 28 + floor * 6;
  const mods = computeLabyrinthModifiers(run);
  return Math.round(baseGold * (1 + mods.labyrinthGoldBonusPercent));
}

export interface LabyrinthMetaRewardSummary {
  clearedAll: boolean;
  isFullDailyReward: boolean;
  gold: number;
  runeShards: number;
  summonTickets: number;
  roomsCleared: number;
  reachedFloor: number;
}

/**
 * Tính phần thưởng Meta (Vàng, Mảnh Cổ Ngữ, Cuộn Triệu Hồi) khi kết thúc lượt chạy Mê Cung:
 * - Phá đảo Boss Tầng 3: +250 Vàng, +12 Mảnh Cổ Ngữ, +2 Cuộn Triệu Hồi (lần đầu/ngày); lần sau 45%.
 * - Thua hoặc bỏ cuộc: thưởng an ủi dựa trên số phòng đã vượt qua.
 */
export function calculateLabyrinthMetaRewards(
  run: LabyrinthRunState,
  clearedAll: boolean,
  todayDate: string,
  lastRewardDate?: string | null
): LabyrinthMetaRewardSummary {
  const roomsCleared = Math.max(0, Math.floor(run.clearedRoomsCount));
  const reachedFloor = run.floor;

  if (clearedAll) {
    const alreadyClaimedToday =
      Boolean(lastRewardDate) && lastRewardDate === todayDate;
    if (!alreadyClaimedToday) {
      return {
        clearedAll: true,
        isFullDailyReward: true,
        gold: LABYRINTH_FULL_CLEAR_REWARD.gold,
        runeShards: LABYRINTH_FULL_CLEAR_REWARD.runeShards,
        summonTickets: LABYRINTH_FULL_CLEAR_REWARD.summonTickets,
        roomsCleared,
        reachedFloor: LABYRINTH_TOTAL_FLOORS,
      };
    }

    return {
      clearedAll: true,
      isFullDailyReward: false,
      gold: Math.round(
        LABYRINTH_FULL_CLEAR_REWARD.gold * LABYRINTH_REPEAT_REWARD_RATIO
      ),
      runeShards: Math.round(
        LABYRINTH_FULL_CLEAR_REWARD.runeShards * LABYRINTH_REPEAT_REWARD_RATIO
      ),
      summonTickets: Math.max(
        1,
        Math.round(
          LABYRINTH_FULL_CLEAR_REWARD.summonTickets *
            LABYRINTH_REPEAT_REWARD_RATIO
        )
      ),
      roomsCleared,
      reachedFloor: LABYRINTH_TOTAL_FLOORS,
    };
  }

  const consolationGold =
    roomsCleared > 0 ? Math.min(180, 20 + roomsCleared * 14) : 15;
  const consolationShards =
    roomsCleared > 0 ? Math.min(8, Math.max(1, Math.floor(roomsCleared / 2))) : 0;

  return {
    clearedAll: false,
    isFullDailyReward: false,
    gold: consolationGold,
    runeShards: consolationShards,
    summonTickets: 0,
    roomsCleared,
    reachedFloor,
  };
}
