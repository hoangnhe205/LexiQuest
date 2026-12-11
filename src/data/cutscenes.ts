import type { ChapterId, CutsceneId, SpriteType } from '../types/game';
import { ARTWORK } from './gameData';

export type { CutsceneId } from '../types/game';

export type CutsceneSpeakerRole = 'narrator' | 'hero' | 'boss';

export type CutsceneEffect = 'none' | 'shake' | 'flash';

export interface CutsceneFrame {
  speakerName: string;
  speakerRole: CutsceneSpeakerRole;
  portraitUrl?: string;
  /** Sprite pixel dùng cho các Boss không có ảnh raster riêng (Slime King, Chronos) */
  portraitSprite?: SpriteType;
  /** Dòng thoại tiếng Anh tùy chọn (dùng cho Cốt Truyện Cộng Đồng song ngữ EN/VI) */
  textEn?: string;
  textVi: string;
  effect?: CutsceneEffect;
  /** Đánh dấu frame cuối cùng kèm màn hình Credit cuộn ngắn gọn */
  isCredits?: boolean;
}

export interface CutsceneDefinition {
  id: CutsceneId;
  titleVi: string;
  chapterLabel: string;
  backdropUrl: string;
  isSecret?: boolean;
  isEnding?: boolean;
  endingBadgeVi?: string;
  endingHeadingVi?: string;
  frames: CutsceneFrame[];
}

export const CUTSCENE_ORDER: readonly CutsceneId[] = [
  'opening',
  'enter_meadow',
  'pre_boss_meadow',
  'post_boss_meadow',
  'secret_meadow',
  'enter_clockwork',
  'pre_boss_clockwork',
  'post_boss_clockwork',
  'secret_clockwork',
  'enter_citadel',
  'pre_boss_citadel',
  'secret_citadel',
  'ending_light',
  'ending_order',
  'ending_secret',
] as const;

export const CUTSCENES: Record<CutsceneId, CutsceneDefinition> = {
  opening: {
    id: 'opening',
    titleVi: 'Bản Giao Ước Câm Lặng',
    chapterLabel: 'Mở Đầu · Vương Quốc Lexiconia',
    backdropUrl: ARTWORK.meadowBackdrop,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Thuở xưa, vương quốc Lexiconia rực sáng nhờ dòng chảy ngôn từ. Mọi cây cầu, bánh răng và câu chuyện đều được dệt nên từ tiếng nói của con người.',
        effect: 'none',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Nhưng rồi Rồng Hắc Diện Malakor giáng xuống "Bản Giao Ước Câm Lặng" — phong ấn tri thức vào đá lạnh, vì tin rằng ngôn ngữ càng được dùng nhiều sẽ càng biến chất và gây ra thương tổn.',
        effect: 'shake',
      },
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Từ ngày đó, các vùng đất dần đánh mất giọng nói của riêng mình: thảo nguyên quên mất cách hành động, chợ đồng hồ chỉ còn mệnh lệnh lạnh băng, và bầu trời Thành Trì chìm trong tĩnh lặng tuyệt đối.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Tỉnh dậy trước sân tập trong ánh bình minh, ta siết chặt thanh Kiếm Bút Chì Gỗ còn vương mùi mực mới. Nếu lời nói bị khóa chặt, ta sẽ dùng từng câu chữ chính xác nhất để phá tan phong ấn!',
        effect: 'flash',
      },
    ],
  },

  enter_meadow: {
    id: 'enter_meadow',
    titleVi: 'Làng Greenleaf Mất Động Từ',
    chapterLabel: 'Hồi I · Thảo Nguyên Thì Thầm',
    backdropUrl: ARTWORK.meadowBackdrop,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Cánh cổng Thảo Nguyên Thì Thầm mở ra trước mắt. Làng Greenleaf vốn rộn rã tiếng chào buổi sáng nay chỉ còn gió lùa qua mái tranh và những lời thì thầm đứt quãng.',
        effect: 'none',
      },
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Dân làng vẫn nhớ tên bánh mì, con đường và bầu trời... nhưng không ai còn nói nổi "chạy", "giúp đỡ" hay "chia sẻ". Mọi động từ hành động đã bị một làn sương nhớp nháp nuốt chửng.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Không có động từ, thế giới chẳng thể chuyển động. Mọi dấu vết bùn xanh đều dẫn về ngai bùn cuối thảo nguyên — nơi Vua Slime Gelato đang ẩn náu.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Hãy lắng nghe từng câu chuyện nhỏ của thảo nguyên và rèn lại từng nhịp giao tiếp cơ bản. Làng Greenleaf cần giọng nói của mình trở lại!',
        effect: 'flash',
      },
    ],
  },

  pre_boss_meadow: {
    id: 'pre_boss_meadow',
    titleVi: 'Nỗi Sợ Của Vua Slime Gelato',
    chapterLabel: 'Hồi I · Ải Boss Thảo Nguyên',
    backdropUrl: ARTWORK.meadowBackdrop,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Giữa đầm cỏ xanh thẫm, một khối thạch khổng lồ đội vương miện vàng trồi lên. Bên trong cơ thể trong suốt của hắn, hàng trăm động từ phát sáng vẫn đang vùng vẫy.',
        effect: 'shake',
      },
      {
        speakerName: 'Vua Slime Gelato',
        speakerRole: 'boss',
        portraitSprite: 'slime_king',
        textVi:
          'Dừng lại đi, kỵ sĩ nhỏ bé! Ngươi không thấy sao? Từ khi ta nuốt sạch những động từ ồn ào kia, làng Greenleaf không còn một tiếng cãi vã nào nữa!',
        effect: 'none',
      },
      {
        speakerName: 'Vua Slime Gelato',
        speakerRole: 'boss',
        portraitSprite: 'slime_king',
        textVi:
          'Con người "tranh cãi", "đổ lỗi", rồi "làm đau" nhau chỉ bằng vài câu nói. Nếu ta giấu hết hành động vào lớp bùn êm dịu này, sẽ chẳng ai phải tổn thương thêm lần nào nữa!',
        effect: 'shake',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Không cãi vã không có nghĩa là hòa bình, Gelato! Khi ngươi cướp đi động từ, ngươi cũng tước mất khả năng "lắng nghe", "tha thứ" và "cùng nhau xây dựng" của họ!',
        effect: 'flash',
      },
      {
        speakerName: 'Vua Slime Gelato',
        speakerRole: 'boss',
        portraitSprite: 'slime_king',
        textVi:
          'Vậy hãy chứng minh lời ngươi đủ sắc để xuyên qua lớp bùn câm lặng của ta đi!',
        effect: 'shake',
      },
    ],
  },

  post_boss_meadow: {
    id: 'post_boss_meadow',
    titleVi: 'Dòng Chảy Động Từ Trở Lại',
    chapterLabel: 'Hồi I · Khải Hoàn Greenleaf',
    backdropUrl: ARTWORK.meadowBackdrop,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Vương miện bùn vỡ tan thành muôn vàn đốm sáng ngọc lục bảo. Hàng trăm động từ bay vút lên bầu trời, hòa vào tiếng cười gọi nhau vang vọng khắp làng Greenleaf.',
        effect: 'flash',
      },
      {
        speakerName: 'Vua Slime Gelato',
        speakerRole: 'boss',
        portraitSprite: 'slime_king',
        textVi:
          'Khụ... Hóa ra sau những lời bất đồng, con người vẫn biết nói "xin lỗi" và "bắt đầu lại". Ta đã quá sợ va chạm mà quên mất ý nghĩa thật sự của sự gắn kết.',
        effect: 'none',
      },
      {
        speakerName: 'Vua Slime Gelato',
        speakerRole: 'boss',
        portraitSprite: 'slime_king',
        textVi:
          'Nhưng ta chỉ là người giữ ấn đầu tiên. Về phía đông, Chợ Đồng Hồ Cổ đang quay cuồng trong cơn ám ảnh của Chúa Tể Chronos — kẻ đã nhận mảnh Giao Ước thứ hai từ Malakor.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Cảm ơn vì đã chỉ lối, Gelato. Mũi kiếm đã sẵn sàng — điểm đến tiếp theo: Chợ Đồng Hồ Cổ!',
        effect: 'none',
      },
    ],
  },

  secret_meadow: {
    id: 'secret_meadow',
    titleVi: 'Ký Ức Ẩn: Tiệm Bánh Không Tiếng Nói',
    chapterLabel: 'Ký Ức Ẩn · Chương I (3/3 Nhật Ký)',
    backdropUrl: ARTWORK.meadowBackdrop,
    isSecret: true,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Ba trang nhật ký ố mùi bột mì ghép lại với nhau, mở ra một hồi ức từ đêm sắc lệnh câm lặng phủ xuống Làng Greenleaf.',
        effect: 'flash',
      },
      {
        speakerName: 'Vua Slime Gelato',
        speakerRole: 'boss',
        portraitSprite: 'slime_king',
        textVi:
          'Ta từng đứng ngoài cửa sổ tiệm bánh ấy... Ta tưởng rằng khi xóa đi tiếng quát mắng, khuôn mặt dân làng sẽ bình yên hơn. Nhưng ta lại nhìn thấy đứa trẻ không thể nói "thank you" và người hàng xóm khóc thầm vì quên mất tiếng "sorry".',
        effect: 'none',
      },
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Đêm đó, thợ làm bánh Rowan vẫn thức bên lò lửa, khía nhẹ hình nụ cười lên từng ổ bánh mì nóng hổi để thay cho lời cảm ơn bị đánh cắp.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Thì ra Gelato không sinh ra từ ác ý — hắn chỉ sợ nỗi đau đến mức đóng băng luôn cả sự tử tế. Ký ức của Rowan sẽ theo ta tới tận ngai rồng!',
        effect: 'flash',
      },
    ],
  },

  enter_clockwork: {
    id: 'enter_clockwork',
    titleVi: 'Nhịp Bánh Răng Không Ngừng Nghỉ',
    chapterLabel: 'Hồi II · Chợ Đồng Hồ Cổ',
    backdropUrl: ARTWORK.clockworkBackdrop,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Tiếng tích tắc khổng lồ vang rền từ chân trời. Chợ Đồng Hồ Cổ hiện ra giữa biển hơi nước đồng thau, nơi mọi quầy hàng và tuyến tàu đều vận hành chuẩn đến từng phần nghìn giây.',
        effect: 'none',
      },
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Thế nhưng chẳng ai dừng lại hỏi thăm nhau. Mọi cuộc trò chuyện ở đây bị nén thành những mệnh lệnh cộc lốc — hễ ai chậm nửa nhịp liền bị gạt khỏi dây chuyền.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Ngôn ngữ ở đây không bị xóa mất... mà bị vắt kiệt để biến thành công cụ đo lường hiệu suất. Không khí căng như dây cót sắp đứt!',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Ta phải theo kịp nhịp điệu công việc, nắm vững các thì quá khứ và cụm động từ nơi đây để đối chất trực diện với Chúa Tể Chronos.',
        effect: 'flash',
      },
    ],
  },

  pre_boss_clockwork: {
    id: 'pre_boss_clockwork',
    titleVi: 'Ám Ảnh Tháp Trung Tâm',
    chapterLabel: 'Hồi II · Ải Boss Chợ Đồng Hồ',
    backdropUrl: ARTWORK.clockworkBackdrop,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Trên đỉnh đại sảnh bánh răng, vầng hào quang đồng hồ khổng lồ xoay ngược chiều gió. Chúa Tể Chronos bước xuống, từng nhịp bước gõ vang như chuông báo tử.',
        effect: 'shake',
      },
      {
        speakerName: 'Chúa Tể Chronos',
        speakerRole: 'boss',
        portraitSprite: 'chronos',
        textVi:
          'Ngươi đến muộn 0,4 giây, Hiệp Sĩ. Ngươi có biết ngày Tháp Trung Tâm sụp đổ năm xưa bắt nguồn từ đâu không?',
        effect: 'none',
      },
      {
        speakerName: 'Chúa Tể Chronos',
        speakerRole: 'boss',
        portraitSprite: 'chronos',
        textVi:
          'Chỉ vì một bức điện cảnh báo diễn đạt dài dòng, chậm trễ vỏn vẹn vài phút! Cả tòa tháp đã hóa tro bụi trước mắt ta. Từ ngày đó, ta thề sẽ xóa bỏ mọi sự ngập ngừng, biến ngôn ngữ thành cỗ máy hiệu suất tuyệt đối!',
        effect: 'shake',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Sự chính xác rất quan trọng, Chronos, nhưng nỗi ám ảnh của ngươi đã khiến con người sợ hãi đến mức không dám hỏi lại khi chưa hiểu. Giao tiếp vội vàng mà thiếu lắng nghe chỉ tạo thêm bi kịch mới!',
        effect: 'flash',
      },
      {
        speakerName: 'Chúa Tể Chronos',
        speakerRole: 'boss',
        portraitSprite: 'chronos',
        textVi:
          'Lời nói suông chẳng cứu được quá khứ! Hãy xem đôi tai và phản xạ của ngươi có sống sót qua cơn bão thời gian của ta không!',
        effect: 'shake',
      },
    ],
  },

  post_boss_clockwork: {
    id: 'post_boss_clockwork',
    titleVi: 'Nhịp Điệu Của Sự Cân Bằng',
    chapterLabel: 'Hồi II · Bình Minh Đồng Thau',
    backdropUrl: ARTWORK.clockworkBackdrop,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Những kim đồng hồ quay cuồng dần chậm lại, tìm về nhịp đập khoan thai. Ánh nắng xuyên qua làn khói hơi nước, chiếu rọi lên quảng trường Chợ Đồng Hồ Cổ.',
        effect: 'flash',
      },
      {
        speakerName: 'Chúa Tể Chronos',
        speakerRole: 'boss',
        portraitSprite: 'chronos',
        textVi:
          'Ta đã chạy nhanh đến mức chẳng còn nghe thấy tiếng lòng của chính những người thợ quanh mình... Cảm ơn ngươi đã giúp ta hiểu rằng hiệu suất chỉ có ý nghĩa khi đi cùng sự cân bằng và thấu hiểu.',
        effect: 'none',
      },
      {
        speakerName: 'Chúa Tể Chronos',
        speakerRole: 'boss',
        portraitSprite: 'chronos',
        textVi:
          'Cánh cổng lên Thành Trì Hắc Diện Thạch đã mở. Phía trên những tầng mây đen kia, Malakor vẫn đang canh giữ lõi cổ thư cuối cùng của Bản Giao Ước.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Giữ vững nhịp đập bình yên cho thành phố này nhé, Chronos. Đã đến lúc chấm dứt Bản Giao Ước Câm Lặng!',
        effect: 'none',
      },
    ],
  },

  secret_clockwork: {
    id: 'secret_clockwork',
    titleVi: 'Ký Ức Ẩn: Chiếc Đồng Hồ Vỡ Của Lyra',
    chapterLabel: 'Ký Ức Ẩn · Chương II (3/3 Nhật Ký)',
    backdropUrl: ARTWORK.clockworkBackdrop,
    isSecret: true,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Ba bản ghi của Thợ Cả Aldric khép thành một vòng bánh răng phát sáng. Tiếng tích tắc vang ngược chiều, đưa ta trở về bốn mươi đêm sau vụ sập Tháp Trung Tâm.',
        effect: 'shake',
      },
      {
        speakerName: 'Chúa Tể Chronos',
        speakerRole: 'boss',
        portraitSprite: 'chronos',
        textVi:
          'Quay lại đi... chỉ cần ba phút thôi! Chỉ cần bức điện ngắn hơn mười chữ, chỉ cần con lắc quay ngược một vòng, Lyra sẽ bước ra khỏi gác chuông đó bình an vô sự!',
        effect: 'shake',
      },
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Trong ánh sáng mờ ảo, chiếc đồng hồ bỏ túi nứt mặt kính khẽ mở nắp. Bên trong khắc dòng chữ nhỏ của người học việc: "Đừng vội, Sư Phụ — hãy lắng nghe từng nhịp thở của thời gian."',
        effect: 'flash',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Đằng sau cỗ máy lạnh lùng là trái tim tan vỡ của một người thầy không cứu kịp học trò. Bản Giao Ước của Malakor đã lợi dụng chính nỗi ân hận ấy!',
        effect: 'none',
      },
    ],
  },

  enter_citadel: {
    id: 'enter_citadel',
    titleVi: 'Sự Tĩnh Lặng Hắc Diện Thạch',
    chapterLabel: 'Hồi III · Thành Trì Hắc Diện Thạch',
    backdropUrl: ARTWORK.citadelBackdrop,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Vượt qua tầng mây xám, Thành Trì Hắc Diện Thạch sừng sững như một thư viện hóa đá khổng lồ. Không tiếng gió, không tiếng bước chân vọng lại — sự im lặng ở đây nặng như chì.',
        effect: 'none',
      },
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Dọc hành lang là hàng ngàn trang cổ thư bị đóng băng trong pha lê đen. Chúng hoàn hảo, nguyên vẹn từng dấu chấm phẩy... nhưng lạnh lẽo và không một ai đọc tới.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Đây chính là thế giới mà Malakor gọi là "vĩnh cửu" sao? Một bảo tàng không có người trò chuyện, không có câu hỏi mới và cũng chẳng có tương lai.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Bằng toàn bộ lập luận, câu điều kiện và bản lĩnh viết đã tôi luyện suốt hành trình, ta sẽ bước thẳng tới ngai rồng!',
        effect: 'flash',
      },
    ],
  },

  pre_boss_citadel: {
    id: 'pre_boss_citadel',
    titleVi: 'Cuộc Đối Thoại Với Rồng Cổ Ngữ',
    chapterLabel: 'Hồi III · Trận Chiến Định Mệnh',
    backdropUrl: ARTWORK.citadelBackdrop,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Trên đỉnh đại điện hắc diện, đôi cánh khổng lồ giang rộng che khuất ánh trăng. Rồng Cổ Ngữ Malakor mở đôi mắt vàng rực, nhìn xuống kẻ thách thức cuối cùng.',
        effect: 'shake',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Ngươi đã đi qua cả bùn lầy của nỗi sợ lẫn bánh răng của sự vội vã. Nhưng hãy trả lời ta: vì sao ngươi muốn phá vỡ Bản Giao Ước Câm Lặng?',
        effect: 'none',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Trong tay phàm nhân, ngôn ngữ luôn bị dùng sai, bị bóp méo rồi rơi vào quên lãng. Chỉ khi ta khóa chặt mọi cổ ngữ trong đá hắc diện, sự tinh khiết của tri thức mới trường tồn mãi mãi!',
        effect: 'shake',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Ngươi nhầm rồi, Malakor! Tri thức bị nhốt sau lớp kính không phải là bất tử — đó là cái chết! Con người có thể vấp ngã, nói sai, rồi sửa lỗi để lớn lên cùng ngôn từ.',
        effect: 'flash',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Khẩu khí không tầm thường! Nếu ngươi tin vào sức sống của ngôn từ phàm trần, hãy dùng chính câu chữ của mình đập tan lớp vảy hắc diện này đi!',
        effect: 'shake',
      },
    ],
  },

  secret_citadel: {
    id: 'secret_citadel',
    titleVi: 'Ký Ức Ẩn: Thầy Dạy Đầu Tiên',
    chapterLabel: 'Ký Ức Ẩn · Chương III (3/3 Nhật Ký)',
    backdropUrl: ARTWORK.citadelBackdrop,
    isSecret: true,
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Ba trang viết tay cổ ánh lên sắc lửa vàng ấm áp — không phải bóng tối hắc diện, mà là hào quang của thuở khai thiên lập địa Lexiconia.',
        effect: 'flash',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Thuở ấy ta từng dịu dàng dạy con người gọi tên những vì sao... Thế nhưng rồi ta tận mắt thấy những bản hiệp ước dối trá thắp lên chiến tranh, thiêu rụi chính thư viện đầu tiên bằng thứ chữ ta trao.',
        effect: 'none',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Ta hóa đá mọi cổ thư không phải vì căm ghét phàm nhân... mà vì trái tim già nua này không chịu nổi thêm một lời nói dối nào nữa.',
        effect: 'shake',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Thì ra ngài là Thầy Dạy Đầu Tiên... Nếu ta thanh tẩy sạch mọi từ bị nguyền và mang trọn ký ức của ba vùng đất đến trước ngai rồng, ta có thể khắc lại một Bản Giao Ước mới cùng ngài!',
        effect: 'flash',
      },
    ],
  },

  ending_light: {
    id: 'ending_light',
    titleVi: 'Ngôn Ngữ Sống',
    chapterLabel: 'Kết Cục Ánh Sáng · Khải Hoàn Lexiconia',
    backdropUrl: ARTWORK.meadowBackdrop,
    isEnding: true,
    endingBadgeVi: 'KẾT CỤC ÁNH SÁNG',
    endingHeadingVi: 'KẾT CỤC I · NGÔN NGỮ SỐNG',
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Thanh kiếm cổ ngữ chém vỡ lõi phong ấn hắc diện trong ánh bình minh rực rỡ. Hàng vạn trang thư bị đóng băng vỡ tung thành muôn vàn cánh chim ánh sáng, bay về khắp Thảo Nguyên, Chợ Đồng Hồ và mọi mái nhà Lexiconia.',
        effect: 'flash',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Ngươi đã chọn tự do trọn vẹn cho phàm nhân... Dù mai này họ vẫn sẽ vụng về, cãi vã rồi sửa sai, có lẽ chính sự bất toàn sống động ấy mới là hơi thở thật sự của ngôn từ.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Không một phong ấn nào được phép thay con người quyết định điều họ muốn nói. Từ hôm nay, mọi giọng nói trên vùng đất này đều tự do cất lên — và phía chân trời xa kia, Biển Vô Tự đang vẫy gọi!',
        effect: 'flash',
      },
      {
        speakerName: 'Biên Niên Sử Lexiconia',
        speakerRole: 'narrator',
        textVi:
          'Danh hiệu "Người Khai Sáng Ngôn Từ" đã được khắc vào sử sách. Ngoại Truyện Biển Vô Tự (Hầm Ngục AI) nay đã sẵn sàng cho những hải trình vô tận của riêng bạn!',
        effect: 'none',
        isCredits: true,
      },
    ],
  },

  ending_order: {
    id: 'ending_order',
    titleVi: 'Vương Miện Tĩnh Lặng',
    chapterLabel: 'Kết Cục Trật Tự · Ngai Vàng Hắc Diện',
    backdropUrl: ARTWORK.citadelBackdrop,
    isEnding: true,
    endingBadgeVi: 'KẾT CỤC TRẬT TỰ',
    endingHeadingVi: 'KẾT CỤC II · VƯƠNG MIỆN TĨNH LẶNG',
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Thay vì đập vỡ lõi đá đen, ngươi nhẹ nhàng nâng lấy Vương Miện Cổ Ngữ từ đôi tay đang mỏi mệt của Malakor. Bầu trời Thành Trì thôi gầm thét, nhường chỗ cho một trật tự sâu thẳm và trang nghiêm.',
        effect: 'shake',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Thật bất ngờ... Ngươi hiểu nỗi sợ của ta trước sự hỗn loạn của dối trá. Hãy dùng trí tuệ phàm trần của ngươi để giữ gìn khuôn phép — mềm dẻo hơn ta, nhưng đủ sắc để bảo vệ sự chuẩn mực của tri thức.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Ngôn ngữ cần đôi cánh, nhưng cũng cần la bàn. Ta sẽ tiếp quản ngai vàng Thành Trì Hắc Diện, mở cửa thư viện cho những học giả chân chính và giữ cho từng câu chữ luôn sáng rõ.',
        effect: 'flash',
      },
      {
        speakerName: 'Biên Niên Sử Lexiconia',
        speakerRole: 'narrator',
        textVi:
          'Danh hiệu "Chúa Tể Hắc Diện Thạch" đã được phong tặng. Từ đỉnh đài quan sát, ngươi hướng tầm nhìn ra Biển Vô Tự (Hầm Ngục AI) để thu thập những hòn đảo tri thức mới vào Đại Thư Viện!',
        effect: 'none',
        isCredits: true,
      },
    ],
  },

  ending_secret: {
    id: 'ending_secret',
    titleVi: 'Người Khắc Chữ Thứ Hai',
    chapterLabel: 'True Secret Ending · Bản Giao Ước Thấu Cảm',
    backdropUrl: ARTWORK.citadelBackdrop,
    isEnding: true,
    endingBadgeVi: 'TRUE SECRET ENDING',
    endingHeadingVi: 'KẾT CỤC ẨN · NGƯỜI KHẮC CHỮ THỨ HAI',
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Chín Mảnh Nhật Ký Thất Lạc đồng loạt bay lên quanh đại điện, hòa cùng linh quang thuần khiết không còn một vết Từ Bị Nguyền nào. Giữa ánh sáng ngọc lục bảo và vàng kim, lớp vảy hắc diện của Malakor dần nứt ra, để lộ hào quang ấm áp của Thầy Dạy Đầu Tiên.',
        effect: 'flash',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Những trang giấy của Rowan... chiếc đồng hồ của Lyra... và cả lời tự thú năm xưa của ta. Ngươi không chỉ đánh bại ta — ngươi đã lắng nghe trọn vẹn nỗi đau của cả ba vùng đất này.',
        effect: 'none',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Ta không đập bỏ quá khứ, cũng không khóa kín tương lai. Hãy đặt móng vuốt của ngài cạnh mũi bút của ta, Malakor — chúng ta sẽ cùng khắc Bản Giao Ước Thứ Hai: dùng ngôn từ để thấu hiểu, chữa lành và nối nhịp giữa mọi trái tim!',
        effect: 'flash',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Hàng ngàn năm chờ đợi chỉ để nghe một câu trả lời như thế... Kể từ hôm nay, Lexiconia có hai Người Khắc Chữ. Đôi cánh ta sẽ dẫn đường cho ngươi vươn ra ngoài khơi Biển Vô Tự!',
        effect: 'flash',
      },
      {
        speakerName: 'Biên Niên Sử Lexiconia',
        speakerRole: 'narrator',
        textVi:
          'Chúc mừng bạn đã khai mở Kết Cục Ẩn Chân Chính và nhận danh hiệu huyền thoại "Người Khắc Chữ Thứ Hai"! Biển Vô Tự (Hầm Ngục AI) đang mở rộng chân trời cho mọi câu chuyện bạn tự tay viết nên.',
        effect: 'none',
        isCredits: true,
      },
    ],
  },

  ending_true: {
    id: 'ending_true',
    titleVi: 'Chân Lý Của Ngôn Ngữ Sống',
    chapterLabel: 'Kết Thúc Chính Thức · Khải Hoàn Lexiconia',
    backdropUrl: ARTWORK.citadelBackdrop,
    isEnding: true,
    endingBadgeVi: 'TRUE ENDING',
    endingHeadingVi: 'KẾT THÚC CHÍNH THỨC · KHẢI HOÀN LEXICONIA',
    frames: [
      {
        speakerName: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textVi:
          'Lớp khiên hắc diện cuối cùng vỡ tan trong ánh sáng vàng rực. Hàng vạn dòng chữ cổ từ các cột đá hóa thành những đàn chim ánh sáng, sải cánh bay về khắp ba vùng đất Lexiconia.',
        effect: 'flash',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Đủ rồi... Ta thua tâm phục khẩu phục. Ta đã canh giữ vỏ bọc của ngôn từ hàng thế kỷ mà quên mất hơi thở thật sự nằm trong trái tim người sử dụng nó.',
        effect: 'none',
      },
      {
        speakerName: 'Rồng Cổ Ngữ Malakor',
        speakerRole: 'boss',
        portraitUrl: ARTWORK.bossDragon,
        textVi:
          'Ngươi đã chứng minh một chân lý vượt lên trên mọi phong ấn: ngôn ngữ chỉ thực sự sống khi được con người sử dụng, sẻ chia và làm mới mỗi ngày.',
        effect: 'flash',
      },
      {
        speakerName: 'Hiệp Sĩ Học Giả',
        speakerRole: 'hero',
        portraitUrl: ARTWORK.heroPortrait,
        textVi:
          'Bản Giao Ước Câm Lặng đã khép lại. Từ Thảo Nguyên Thì Thầm, Chợ Đồng Hồ Cổ cho tới Thành Trì này, mọi câu chuyện mới sẽ bắt đầu từ hôm nay!',
        effect: 'none',
      },
      {
        speakerName: 'Biên Niên Sử Lexiconia',
        speakerRole: 'narrator',
        textVi:
          'Hành trình chinh phục Tiếng Anh không bao giờ kết thúc ở một cánh cổng cuối — mỗi từ vựng mới, mỗi lần dám lắng nghe và viết ra đều là một trang sử mới của chính bạn. Cảm ơn đã đồng hành cùng LexiQuest!',
        effect: 'none',
        isCredits: true,
      },
    ],
  },
};

export function getCutsceneById(id: CutsceneId): CutsceneDefinition {
  return CUTSCENES[id];
}

export function getChapterEnterCutsceneId(chapterId: ChapterId): CutsceneId {
  switch (chapterId) {
    case 'meadow':
      return 'enter_meadow';
    case 'clockwork':
      return 'enter_clockwork';
    case 'citadel':
      return 'enter_citadel';
  }
}

export function getPreBossCutsceneId(encounterId: string): CutsceneId | null {
  switch (encounterId) {
    case 'meadow-stage-36':
      return 'pre_boss_meadow';
    case 'clockwork-stage-36':
      return 'pre_boss_clockwork';
    case 'citadel-stage-36':
      return 'pre_boss_citadel';
    default:
      return null;
  }
}

export function getPostBossCutsceneId(encounterId: string): CutsceneId | null {
  switch (encounterId) {
    case 'meadow-stage-36':
      return 'post_boss_meadow';
    case 'clockwork-stage-36':
      return 'post_boss_clockwork';
    case 'citadel-stage-36':
      return 'ending_true';
    default:
      return null;
  }
}

export function getBossCutsceneId(
  encounterId: string,
  timing: 'pre' | 'post'
): CutsceneId | null {
  return timing === 'pre'
    ? getPreBossCutsceneId(encounterId)
    : getPostBossCutsceneId(encounterId);
}
