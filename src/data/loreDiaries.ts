import type {
  ChapterId,
  CutsceneId,
  EndingCutsceneId,
  EndingId,
  HeroSaveState,
  SecretCutsceneId,
} from '../types/game';

export interface LoreDiaryEntry {
  id: string;
  chapterId: ChapterId;
  order: 1 | 2 | 3;
  titleVi: string;
  authorVi: string;
  excerptEn: string;
  excerptVi: string;
  hiddenCutsceneId: SecretCutsceneId;
}

export type TownNpcId = 'blacksmith' | 'archivist';

export type StoryProgressStage = 0 | 1 | 2 | 3;

export interface TownNpcStageDialogue {
  stage: StoryProgressStage;
  stageLabelVi: string;
  moodVi: string;
  lineVi: string;
  hintVi: string;
}

export interface TownNpcDefinition {
  id: TownNpcId;
  nameVi: string;
  roleVi: string;
  accentColor: string;
  stages: Record<StoryProgressStage, TownNpcStageDialogue>;
}

export interface EndingChoiceMeta {
  id: EndingId;
  cutsceneId: EndingCutsceneId;
  choiceTitleVi: string;
  endingNameVi: string;
  subtitleVi: string;
  summaryVi: string;
  heroTitleVi: string;
  accentColor: string;
}

export const BLACKSMITH_DISCOUNT_RATE = 0.15;

export const ENDING_CHOICES: Record<EndingId, EndingChoiceMeta> = {
  light: {
    id: 'light',
    cutsceneId: 'ending_light',
    choiceTitleVi: 'Phá Vỡ Phong Ấn — Ánh Sáng',
    endingNameVi: 'Ngôn Ngữ Sống',
    subtitleVi: 'Kết Cục Ánh Sáng',
    summaryVi:
      'Đập tan Bản Giao Ước Câm Lặng để trả lại tự do tuyệt đối cho mọi âm thanh, dù con người vẫn có thể vấp ngã và nói sai.',
    heroTitleVi: 'Người Khai Sáng Ngôn Từ',
    accentColor: '#fbbf24',
  },
  order: {
    id: 'order',
    cutsceneId: 'ending_order',
    choiceTitleVi: 'Tiếp Quản Ngai Vàng — Trật Tự',
    endingNameVi: 'Vương Miện Tĩnh Lặng',
    subtitleVi: 'Kết Cục Trật Tự',
    summaryVi:
      'Khoác lấy Vương Miện Cổ Ngữ của Malakor, giữ lại khuôn phép nghiêm ngặt để bảo vệ sự tinh khiết của tri thức khỏi hỗn loạn.',
    heroTitleVi: 'Chúa Tể Hắc Diện Thạch',
    accentColor: '#818cf8',
  },
  secret: {
    id: 'secret',
    cutsceneId: 'ending_secret',
    choiceTitleVi: 'Khắc Lại Giao Ước — Kết Cục Ẩn',
    endingNameVi: 'Người Khắc Chữ Thứ Hai',
    subtitleVi: 'True Secret Ending',
    summaryVi:
      'Thấu hiểu trọn vẹn nỗi đau của ba vùng đất và thanh tẩy mọi lời nguyền, cùng Malakor viết lại Bản Giao Ước của lòng thấu cảm.',
    heroTitleVi: 'Người Khắc Chữ Thứ Hai',
    accentColor: '#34d399',
  },
};

export const LORE_DIARIES: readonly LoreDiaryEntry[] = [
  // Chương 1: Thảo Nguyên Thì Thầm (Nhật ký thợ làm bánh Làng Greenleaf)
  {
    id: 'diary_meadow_1',
    chapterId: 'meadow',
    order: 1,
    titleVi: 'Ổ Bánh Mì Không Lời Cảm Ơn',
    authorVi: 'Thợ Làm Bánh Rowan · Làng Greenleaf',
    excerptEn:
      'The morning loaves rose golden as ever, yet an eerie hush fell across the counter when young Mira reached for her bread. Her lips trembled around the words "thank you", as though an invisible mire had swallowed her voice before it could bloom.',
    excerptVi:
      'Những ổ bánh buổi sáng vẫn nở vàng ươm như mọi ngày, nhưng một khoảng lặng rờn rợn bỗng trùm xuống quầy hàng khi bé Mira đưa tay nhận bánh. Đôi môi em run lên trước hai tiếng "thank you", tựa như một lớp bùn vô hình đã nuốt chửng giọng nói ngay trước khi nó kịp cất lời.',
    hiddenCutsceneId: 'secret_meadow',
  },
  {
    id: 'diary_meadow_2',
    chapterId: 'meadow',
    order: 2,
    titleVi: 'Sắc Lệnh Bùn Êm Của Gelato',
    authorVi: 'Thợ Làm Bánh Rowan · Làng Greenleaf',
    excerptEn:
      'At dusk, emerald heralds nailed King Gelato’s decree to the mill door, proclaiming that silence would spare us from every bitter quarrel. By midnight, my neighbor dropped a sack of flour at my doorstep and could only stare at the ground, unable to utter a single "sorry".',
    excerptVi:
      'Lúc chạng vạng, những sứ giả lục bảo đóng sắc lệnh của Vua Gelato lên cánh cửa cối xay gió, tuyên bố rằng sự câm lặng sẽ cứu dân làng khỏi mọi cuộc cãi vã cay đắng. Tới nửa đêm, người hàng xóm làm đổ bao bột ngay thềm nhà tôi nhưng chỉ biết cúi gằm nhìn đất, chẳng thể thốt ra nổi một tiếng "sorry".',
    hiddenCutsceneId: 'secret_meadow',
  },
  {
    id: 'diary_meadow_3',
    chapterId: 'meadow',
    order: 3,
    titleVi: 'Bột Mì Vẽ Lại Tấm Lòng',
    authorVi: 'Thợ Làm Bánh Rowan · Làng Greenleaf',
    excerptEn:
      'If our tongues are chained by the Slime King, I will bake our gratitude into every crust until a wanderer arrives to break the seal. Whoever reads this stained page, remember: a quiet village without kindness is not peace, only a slow frost upon the heart.',
    excerptVi:
      'Nếu đầu lưỡi chúng tôi bị Vua Slime xiềng xích, tôi sẽ nướng lòng biết ơn vào từng lớp vỏ bánh cho tới ngày một lữ khách đến phá vỡ phong ấn. Ai nhặt được trang giấy ố mực này, xin hãy nhớ: một ngôi làng yên ắng mà thiếu đi lời tử tế không phải là hòa bình, mà chỉ là cơn băng giá len lỏi vào trái tim.',
    hiddenCutsceneId: 'secret_meadow',
  },

  // Chương 2: Chợ Đồng Hồ Cổ (Bản ghi cuối cùng của Thợ Cả đồng hồ)
  {
    id: 'diary_clockwork_1',
    chapterId: 'clockwork',
    order: 1,
    titleVi: 'Tiếng Rạn Của Tháp Trung Tâm',
    authorVi: 'Thợ Cả Aldric · Xưởng Cơ Khí Trung Tâm',
    excerptEn:
      'The mainspring of the Central Tower groaned three minutes before noon, while young apprentice Lyra climbed into the upper belfry to calibrate the brass escapement. Our warning telegram arrived tangled in stiff formalities, and by the time the watchmen deciphered it, the spire had already collapsed into steam and dust.',
    excerptVi:
      'Dây cót chính của Tháp Trung Tâm rên xiết đúng ba phút trước giờ ngọ, khi người học việc trẻ Lyra đang trèo lên gác chuông trên cao để cân chỉnh bộ hồi đồng thau. Bức điện cảnh báo của chúng tôi bị kẹt giữa hàng loạt câu chữ rườm rà, để rồi khi lính canh giải mã xong thì ngọn tháp đã sụp đổ thành hơi nước và tro bụi.',
    hiddenCutsceneId: 'secret_clockwork',
  },
  {
    id: 'diary_clockwork_2',
    chapterId: 'clockwork',
    order: 2,
    titleVi: 'Kim Đồng Hồ Quay Ngược',
    authorVi: 'Thợ Cả Aldric · Xưởng Cơ Khí Trung Tâm',
    excerptEn:
      'Lord Chronos did not sleep for forty nights after we pulled Lyra’s shattered pocket watch from the rubble. He locked himself inside the Grand Pendulum Hall, rewiring the great gears counter-clockwise in a desperate vow to rewind time itself and bring his apprentice home.',
    excerptVi:
      'Chúa Tể Chronos đã không chợp mắt suốt bốn mươi đêm kể từ khi chúng tôi tìm thấy chiếc đồng hồ bỏ túi vỡ nát của Lyra dưới đống đổ nát. Ngài tự nhốt mình trong Đại Sảnh Con Lắc, đấu nối lại toàn bộ bánh răng lớn xoay ngược chiều với lời thề điên cuồng sẽ quay ngược thời gian để đưa người học việc trở về.',
    hiddenCutsceneId: 'secret_clockwork',
  },
  {
    id: 'diary_clockwork_3',
    chapterId: 'clockwork',
    order: 3,
    titleVi: 'Bản Ghi Cuối Trước Giờ Tĩnh Lặng',
    authorVi: 'Thợ Cả Aldric · Xưởng Cơ Khí Trung Tâm',
    excerptEn:
      'When the reversed pendulum fractured his mind, Malakor’s dark emissary whispered that ruthless speed would prevent every future grief. My hands can barely hold this quill now; tell Chronos that Lyra never blamed our words—she only wished we had paused long enough to listen.',
    excerptVi:
      'Khi con lắc quay ngược làm tan vỡ tâm trí ngài, sứ giả bóng tối của Malakor đã thì thầm rằng tốc độ tàn nhẫn sẽ ngăn chặn mọi nỗi đau tương lai. Đôi tay tôi giờ chẳng còn cầm vững quản bút; xin hãy nói với Chronos rằng Lyra chưa từng trách câu chữ của chúng ta — cô bé chỉ ước chúng ta đã dừng lại đủ lâu để lắng nghe nhau.',
    hiddenCutsceneId: 'secret_clockwork',
  },

  // Chương 3: Thành Trì Hắc Diện Thạch (Trang viết tay cổ của Malakor)
  {
    id: 'diary_citadel_1',
    chapterId: 'citadel',
    order: 1,
    titleVi: 'Bài Học Của Thầy Dạy Đầu Tiên',
    authorVi: 'Malakor · Trước Ngày Hắc Diện Hóa',
    excerptEn:
      'In the dawn of Lexiconia, I carved the first alphabet upon sunlit marble so mortals could name the stars and comfort one another in the dark. Hearing a child read her first sentence aloud felt warmer than any dragonfire I had ever breathed.',
    excerptVi:
      'Thuở bình minh của Lexiconia, ta đã khắc bảng chữ cái đầu tiên lên đá cẩm thạch ngập nắng để phàm nhân có thể gọi tên các vì sao và an ủi nhau trong đêm tối. Lắng nghe một đứa trẻ đọc vang câu văn đầu đời còn ấm áp hơn bất kỳ ngọn lửa rồng nào ta từng thổi ra.',
    hiddenCutsceneId: 'secret_citadel',
  },
  {
    id: 'diary_citadel_2',
    chapterId: 'citadel',
    order: 2,
    titleVi: 'Khi Ngôn Từ Hóa Thành Lưỡi Dao',
    authorVi: 'Malakor · Trước Ngày Hắc Diện Hóa',
    excerptEn:
      'Yet centuries later, the very kingdoms I taught began forging treaties packed with honeyed lies and rallying armies with venomous speeches. I watched libraries burn under banners stitched with the sacred runes I had gifted them in love.',
    excerptVi:
      'Thế nhưng nhiều thế kỷ sau, chính những vương quốc ta từng dạy dỗ lại bắt đầu rèn nên các hiệp ước đầy dối trá mật ngọt và hiệu triệu binh đao bằng những bài diễn văn độc địa. Ta bất lực nhìn các thư viện bốc cháy dưới những lá cờ thêu chính cổ ngữ thiêng liêng ta từng trao tặng bằng cả tấm lòng.',
    hiddenCutsceneId: 'secret_citadel',
  },
  {
    id: 'diary_citadel_3',
    chapterId: 'citadel',
    order: 3,
    titleVi: 'Giọt Lệ Trên Bản Giao Ước Câm Lặng',
    authorVi: 'Malakor · Trước Ngày Hắc Diện Hóa',
    excerptEn:
      'So I sealed the lexicon in obsidian, believing an unblemished silence was kinder than a world torn apart by deceit. Deep beneath my scales, however, a fragile ember still prays that one mortal scholar will prove words can heal faster than they wound.',
    excerptVi:
      'Bởi vậy ta đã phong ấn cổ thư vào đá hắc diện, tin rằng một sự tĩnh lặng nguyên vẹn sẽ nhân từ hơn một thế giới bị xé nát bởi dối lừa. Dẫu vậy, sâu dưới lớp vảy lạnh này, một tàn lửa mong manh vẫn cầu nguyện sẽ có một học giả phàm trần chứng minh rằng ngôn từ có thể chữa lành nhanh hơn cách nó gây tổn thương.',
    hiddenCutsceneId: 'secret_citadel',
  },
] as const;

const CHAPTER_SECRET_CUTSCENE: Record<ChapterId, SecretCutsceneId> = {
  meadow: 'secret_meadow',
  clockwork: 'secret_clockwork',
  citadel: 'secret_citadel',
};

const CHAPTER_ORDER: readonly ChapterId[] = ['meadow', 'clockwork', 'citadel'];

export function getDiariesByChapter(chapterId: ChapterId): LoreDiaryEntry[] {
  return LORE_DIARIES.filter((entry) => entry.chapterId === chapterId).sort(
    (a, b) => a.order - b.order
  );
}

/**
 * Trả về mảnh nhật ký tiếp theo chưa sở hữu của chương đó, hoặc null nếu đã đủ 3/3.
 */
export function pickNextDiaryDrop(
  chapterId: ChapterId,
  collectedIds: readonly string[]
): LoreDiaryEntry | null {
  const ownedSet = new Set(collectedIds);
  const chapterEntries = getDiariesByChapter(chapterId);
  return chapterEntries.find((entry) => !ownedSet.has(entry.id)) ?? null;
}

/**
 * Trả về danh sách cảnh phim ẩn đã mở khóa (yêu cầu gom đủ 3/3 mảnh của chương tương ứng).
 */
export function getUnlockedSecretCutscenes(
  collectedIds: readonly string[]
): CutsceneId[] {
  const ownedSet = new Set(collectedIds);
  const unlocked: CutsceneId[] = [];

  for (const chapterId of CHAPTER_ORDER) {
    const chapterEntries = getDiariesByChapter(chapterId);
    if (
      chapterEntries.length === 3 &&
      chapterEntries.every((entry) => ownedSet.has(entry.id))
    ) {
      unlocked.push(CHAPTER_SECRET_CUTSCENE[chapterId]);
    }
  }

  return unlocked;
}

/**
 * Kết Cục Ẩn (True Secret Ending) chỉ mở khóa khi thu thập đủ 9/9 Mảnh Nhật Ký
 * VÀ đã thanh tẩy sạch hoàn toàn Từ Bị Nguyền (cursedQueue rỗng).
 */
export function canUnlockSecretEnding(hero: HeroSaveState): boolean {
  const uniqueDiaryCount = new Set(hero.collectedDiaryIds ?? []).size;
  const cursedCount = hero.cursedQueue?.length ?? 0;
  return uniqueDiaryCount >= LORE_DIARIES.length && cursedCount === 0;
}

/**
 * Giai đoạn cốt truyện của Thị Trấn dựa trên số Boss Chương chính đã vượt qua:
 * - 0: Chưa hạ Boss Chương 1
 * - 1: Đã hạ Boss Chương 1 (meadow-stage-36)
 * - 2: Đã hạ Boss Chương 2 (clockwork-stage-36)
 * - 3: Đã hạ Boss Chương 3 (citadel-stage-36) hoặc đã mở ít nhất 1 kết cục
 */
export function getStoryProgressStage(
  hero: Pick<HeroSaveState, 'clearedNodeIds' | 'unlockedEndings'>
): StoryProgressStage {
  const cleared = new Set(hero.clearedNodeIds ?? []);
  if (
    cleared.has('citadel-stage-36') ||
    (hero.unlockedEndings?.length ?? 0) > 0
  ) {
    return 3;
  }
  if (cleared.has('clockwork-stage-36')) {
    return 2;
  }
  if (cleared.has('meadow-stage-36')) {
    return 1;
  }
  return 0;
}

/**
 * Nội tại Giọng Nói Ông Thợ Rèn: mở khóa sau khi vượt Chương 2 (stage >= 2),
 * giảm 15% chi phí Vàng tại Lò Rèn.
 */
export function hasBlacksmithVoiceDiscount(
  hero: Pick<HeroSaveState, 'clearedNodeIds' | 'unlockedEndings'>
): boolean {
  return getStoryProgressStage(hero) >= 2;
}

export function applyBlacksmithDiscount(
  goldCost: number,
  heroOrDiscounted:
    | Pick<HeroSaveState, 'clearedNodeIds' | 'unlockedEndings'>
    | boolean
): number {
  if (goldCost <= 0) return 0;
  const hasDiscount =
    typeof heroOrDiscounted === 'boolean'
      ? heroOrDiscounted
      : hasBlacksmithVoiceDiscount(heroOrDiscounted);
  if (!hasDiscount) return goldCost;
  return Math.max(1, Math.round(goldCost * (1 - BLACKSMITH_DISCOUNT_RATE)));
}

export const TOWN_NPC_DIALOGUES: Record<TownNpcId, TownNpcDefinition> = {
  blacksmith: {
    id: 'blacksmith',
    nameVi: 'Ông Thợ Rèn Borin',
    roleVi: 'Bậc Thầy Lò Rèn Cổ Ngữ',
    accentColor: '#f59e0b',
    stages: {
      0: {
        stage: 0,
        stageLabelVi: 'Giai đoạn 0 · Lời Nguyền Câm Lặng',
        moodVi: 'Im lặng gõ búa',
        lineVi:
          '...! ... (Ông Thợ Rèn chỉ vào cổ họng bị phong ấn, gõ mạnh hai nhịp búa lên đe rồi chìa bàn tay chai sạn hướng về phía Thảo Nguyên Thì Thầm.)',
        hintVi: 'Vượt Chương 1 & Chương 2 để giúp Ông Thợ Rèn lấy lại giọng nói (-15% giá Vàng Lò Rèn).',
      },
      1: {
        stage: 1,
        stageLabelVi: 'Giai đoạn 1 · Âm Tiết Đứt Quãng',
        moodVi: 'Gắng cất từng chữ',
        lineVi:
          'Cảm... ơn... hiệp sĩ! Đỡ... rồi... Động từ... quay về... Nhưng Chợ Đồng Hồ... còn... kẹt tiếng... Hãy... phá... dây cót... ở đó!',
        hintVi: 'Đã lấy lại được một phần giọng nói sau Chương 1. Hạ Boss Chương 2 để kích hoạt giảm 15% giá rèn!',
      },
      2: {
        stage: 2,
        stageLabelVi: 'Giai đoạn 2 · Giọng Nói Trở Lại',
        moodVi: 'Hào sảng bên bếp lửa',
        lineVi:
          'Haha, nghe giọng ta vang như chuông đồng chưa kìa! Nhờ ngươi tháo gỡ nhịp đồng hồ của Chronos mà cổ họng ta thông suốt hẳn. Từ hôm nay, mọi món rèn, tẩy dòng hay khảm ngọc của ngươi đều được ta giảm thẳng 15% Vàng!',
        hintVi: 'Nội tại đang kích hoạt: Giảm 15% chi phí Vàng tại Lò Rèn.',
      },
      3: {
        stage: 3,
        stageLabelVi: 'Giai đoạn 3 · Lò Rèn Huyền Thoại',
        moodVi: 'Tự hào & phấn khởi',
        lineVi:
          'Tên tuổi ngươi đã vang vọng từ Thành Trì Hắc Diện xuống tận lò lửa này rồi đấy! Nếu ngươi định căng buồm ra Biển Vô Tự khám phá Hầm Ngục AI, cứ mang vũ khí về đây — ưu đãi giảm 15% Vàng của lão Borin luôn dành trọn cho ngươi!',
        hintVi: 'Nội tại đang kích hoạt: Giảm 15% chi phí Vàng tại Lò Rèn.',
      },
    },
  },
  archivist: {
    id: 'archivist',
    nameVi: 'Thủ Thư Lưu Đày Elowen',
    roleVi: 'Người Giữ Biên Niên Sử Thất Lạc',
    accentColor: '#a78bfa',
    stages: {
      0: {
        stage: 0,
        stageLabelVi: 'Giai đoạn 0 · Những Trang Giấy Rách',
        moodVi: 'Trầm tư bên đèn dầu',
        lineVi:
          'Hiệp sĩ trẻ, lịch sử của Bản Giao Ước Câm Lặng không hề đơn giản như lời đồn. Các quái vật Tinh Anh và Boss ở Thảo Nguyên đang giữ những mảnh nhật ký bị xé rời — hãy thu thập đủ 3 mảnh mỗi vùng để nhìn thấy sự thật bị che giấu.',
        hintVi: 'Đánh bại Tinh Anh hoặc Boss mỗi chương để nhặt Mảnh Nhật Ký Thất Lạc.',
      },
      1: {
        stage: 1,
        stageLabelVi: 'Giai đoạn 1 · Dấu Tích Chợ Đồng Hồ',
        moodVi: 'Lật giở cổ thư',
        lineVi:
          'Làng Greenleaf đã cất tiếng trở lại, nhưng vết thương ở Chợ Đồng Hồ Cổ còn sâu hơn thế. Ta tìm thấy tên của một người học việc đồng hồ trong đống tro tàn — Chronos không chỉ điên vì hiệu suất, ngài ấy đang trốn chạy khỏi một bi kịch.',
        hintVi: 'Mở Thư Viện Ký Ức để đọc bản song ngữ các Mảnh Nhật Ký bạn đã thu thập.',
      },
      2: {
        stage: 2,
        stageLabelVi: 'Giai đoạn 2 · Bí Mật Của Thầy Dạy Đầu Tiên',
        moodVi: 'Ánh mắt đầy lo âu',
        lineVi:
          'Trước khi lên Thành Trì Hắc Diện Thạch, hãy nghe ta dặn: Malakor không sinh ra như một bạo chúa. Nếu ngươi gom trọn cả 9 Mảnh Nhật Ký và thanh tẩy hết Từ Bị Nguyền trước khi phán quyết ngài ấy, một con đường thứ ba sẽ hé lộ.',
        hintVi: 'Mẹo Kết Cục Ẩn: Thu thập đủ 9/9 Mảnh Nhật Ký và đưa số Từ Bị Nguyền về 0.',
      },
      3: {
        stage: 3,
        stageLabelVi: 'Giai đoạn 3 · Hải Đồ Biển Vô Tự',
        moodVi: 'Mỉm cười thanh thản',
        lineVi:
          'Biên niên sử Lexiconia đã sang trang mới nhờ phán quyết của ngươi! Xa hơn bờ cõi Thành Trì là Biển Vô Tự — nơi mỗi chủ đề hay đoạn văn ngươi mang tới Hầm Ngục AI đều hóa thành một hòn đảo ngôn ngữ chưa từng được ghi chép.',
        hintVi: 'Bạn có thể khiêu chiến lại Malakor bất cứ lúc nào để mở khóa toàn bộ 3 Kết Cục.',
      },
    },
  },
};

export function getTownNpcDialogue(
  npcId: TownNpcId,
  hero: Pick<HeroSaveState, 'clearedNodeIds' | 'unlockedEndings'>
): TownNpcStageDialogue {
  const stage = getStoryProgressStage(hero);
  return TOWN_NPC_DIALOGUES[npcId].stages[stage];
}

export function hasCompletedMainStory(
  hero: Pick<HeroSaveState, 'clearedNodeIds' | 'unlockedEndings' | 'seenCutscenes'>
): boolean {
  return (
    (hero.unlockedEndings?.length ?? 0) > 0 ||
    (hero.clearedNodeIds ?? []).includes('citadel-stage-36') ||
    (hero.seenCutscenes ?? []).includes('ending_true')
  );
}
