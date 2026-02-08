
import { GameRule, RuleMetadata } from './types';

export const ACTION_METADATA: Record<GameRule, RuleMetadata> = {
  [GameRule.DRINK_ONE]: {
    title: "Uống",
    description: "Bạn đã bị chọn bởi số phận.",
    icon: "🍺",
    color: "bg-orange-500"
  },
  [GameRule.POINT_DRINK]: {
    title: "Chỉ người uống",
    description: "Quyền lực trong tay bạn.",
    icon: "👈",
    color: "bg-blue-500"
  },
  [GameRule.LEFT_DRINK]: {
    title: "Bên trái uống",
    description: "Người bên trái không được độ rồi.",
    icon: "⬅️",
    color: "bg-purple-500"
  },
  [GameRule.RIGHT_DRINK]: {
    title: "Bên phải uống",
    description: "Người bên phải chuẩn bị đi.",
    icon: "➡️",
    color: "bg-pink-500"
  },
  [GameRule.EVERYONE_DRINK]: {
    title: "Cả mâm uống",
    description: "Đoàn kết là sức mạnh.",
    icon: "🍻",
    color: "bg-red-600"
  },
  [GameRule.DODGE]: {
    title: "Né!",
    description: "Hào quang nhân vật chính!",
    icon: "😏",
    color: "bg-emerald-500"
  }
};

export const CHALLENGE_METADATA: Record<number, string> = {
  1: "Uống cạn 100%",
  2: "Uống không chạm tay",
  3: "Uống cùng một 'chiến hữu'",
  4: "Uống bằng tay không thuận",
  5: "Vừa uống vừa nhảy",
  6: "Uống trong 5 giây"
};

export const DICE_COLORS = {
  action: "bg-yellow-400",
  intensity: "bg-cyan-400",
  challenge: "bg-fuchsia-400"
};
