/**
 * levels.js — 对局配置（斗地主无关卡，此处为 AI 难度梯度与倍率表）
 * 核心玩法判定与原作完全一致，本文件只提供可调参数。
 */
export const LEVELS = [
  {
    id: 1,
    name: { en: "Rookie Table", zh: "新手场" },
    /** AI 抢地主随机上限（原作逻辑 r=Random(0,3)，此处限制其性格） */
    aiGrabBoldness: 3,
    /** AI 出牌思考延迟倍率（乘在 1500ms 节奏上，仅视觉节奏，不改判定） */
    aiThinkScale: 1.0,
  },
  {
    id: 2,
    name: { en: "Master Table", zh: "高手场" },
    aiGrabBoldness: 3,
    aiThinkScale: 0.8,
  },
];

/** 当前启用的对局配置（默认新手场，与原作一致） */
export const CURRENT_LEVEL = LEVELS[0];

/**
 * 牌型权重表 —— 与原作 GMain.PokerTypes 完全一致，禁止改动。
 * weight: 压牌权重；allNum: 单组张数；zcy/fcy/fcyNum: 组合类型描述
 */
export const POKER_TYPES = {
  "1":       { weight: 1, allNum: 1, minL: 5, maxL: 12 },
  "11":      { weight: 1, allNum: 2, minL: 3, maxL: 10 },
  "111":     { weight: 1, allNum: 3, minL: 1, maxL: 6 },
  "1111":    { weight: 2, allNum: 4, minL: 1, maxL: 1 },
  "1112":    { weight: 1, zcy: "111", fcy: "1",  fcyNum: 1, allNum: 4, minL: 1, maxL: 5 },
  "11122":   { weight: 1, zcy: "111", fcy: "11", fcyNum: 1, allNum: 5, minL: 1, maxL: 4 },
  "111123":  { weight: 1, zcy: "1111", fcy: "1",  fcyNum: 2, allNum: 6, minL: 1, maxL: 1 },
  "11112233":{ weight: 1, zcy: "1111", fcy: "11", fcyNum: 2, allNum: 8, minL: 1, maxL: 1 },
  "12":      { weight: 3, allNum: 2, minL: 1, maxL: 1 },
};

export default LEVELS;
