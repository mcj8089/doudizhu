/**
 * ads.config.js — 广告预留配置
 * 广告账号就绪后：enabled -> true，provider 填 "y8bridge" | "custom"，
 * 并补全 placements 中各广告位 id，即可零改动接入。
 * 运行时桥接见 src/sdk/pipy.js（GameSDK.ads）。
 */
export const ADS = {
  enabled: false,                   // 总开关（当前关闭：所有调用自动降级，不影响游玩）
  provider: "y8bridge",             // y8bridge | custom
  frequency: {
    interstitialMinIntervalSec: 120,  // 插屏最小间隔
    rewardedPerSessionCap: 6,         // 激励视频每局上限
  },
  placements: {
    revive:       { id: "", type: "rewarded",     desc: "结算后翻倍/再来一局激励位" },
    doubleCoins:  { id: "", type: "rewarded",     desc: "奖励翻倍激励位" },
    stageClear:   { id: "", type: "interstitial", desc: "整局结束插屏" },
    gameOver:     { id: "", type: "interstitial", desc: "失败插屏" },
  },
  providerConfig: {
    y8bridge: { gameKey: "" },
    custom:   { endpoint: "" },
  },
};
export default ADS;
