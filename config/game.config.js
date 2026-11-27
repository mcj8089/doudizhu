/**
 * game.config.js — 全局游戏配置（所有可调参数集中在此）
 */
export const GAME_CONFIG = {
  /** 语言：'en' | 'zh'（默认英文，页面单语言渲染） */
  language: "en",

  /** 逻辑分辨率（固定横屏 5:3，与原作一致），画布随窗口等比缩放 */
  width: 800,
  height: 480,

  /** 扑克牌逻辑尺寸（与原作一致） */
  pokerSize: { width: 100, height: 120 },

  /** 节奏参数（严格对齐原作手感） */
  timing: {
    dealIntervalMs: 40,        // 发牌间隔：40ms/张
    aiTurnDelayMs: 1500,       // 电脑出牌停顿：1500ms
    dealAnimMs: 220,           // 发牌飞行动画（纯视觉，不影响节奏）
    aiHintFlashMs: 600,        // 提示选牌高亮呼吸时长
    toastMs: 1600,             // 轻提示停留时长
  },

  /** 玩家座位名（UI 显示） */
  playerNames: { en: ["You", "Lily", "Uncle Wang"], zh: ["你", "小莉", "王叔"] },

  /** 音量 */
  audio: { master: 0.9, bgm: 0.45, sfx: 0.9 },

  /** 站点 */
  site: {
    name: "pipygames.com",
    url: "https://pipygames.com",
    gameUrl: "https://pipygames.com/games/doudizhu/",
    sdkSrc: "https://pipygames.com/sdk/pipysdk.min.js", // 线上 SDK（存在则优先）
  },

  /** 存档 key（局数/胜场统计，走 GameSDK 存档） */
  saveKey: "doudizhu_stats_v1",
};
export default GAME_CONFIG;
