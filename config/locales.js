/**
 * locales.js — 多语言文案（英文 / 中文）
 * 默认语言由 game.config.js 的 language 字段控制（当前默认英文）。
 * 页面只渲染单一语言，禁止中英混排；游戏内不提供切换按钮。
 */
export const LOCALES = {
  en: {
    // 顶部 / 通用
    gameTitle: "DOU DI ZHU",
    siteName: "pipygames.com",
    loading: "Dealing the deck…",
    // 主按钮
    start: "START",
    // 抢地主
    grabScore1: "Score 1",
    grabScore2: "Score 2",
    grabScore3: "Score 3",
    noGrab: "PASS",
    landlord: "LANDLORD",
    farmer: "FARMER",
    // 出牌
    play: "PLAY",
    pass: "PASS",
    hint: "HINT",
    thinking: "THINKING…",
    yourTurn: "YOUR TURN",
    // 提示文案
    invalidPlay: "Invalid hand — pick cards that beat the last play!",
    mustFollow: "You must beat the last play or pass.",
    notYourTurn: "Not your turn yet.",
    // 结算
    youWin: "YOU WIN!",
    youLose: "YOU LOSE",
    landlordWin: "Landlord wins!",
    farmersWin: "Farmers win!",
    playAgain: "PLAY AGAIN",
    bomb: "BOMB!",
    rocket: "ROCKET!",
    spring: "SPRING!",
    // 分享
    share: "SHARE",
    shareTitle: "Invite friends",
    nicknameLabel: "Your nickname",
    nicknamePlaceholder: "Player",
    inviteText: "@{name} invites you to play DOU DI ZHU on pipygames.com!",
    linkCopied: "Link copied!",
    shareCardSaved: "Share card downloaded!",
    close: "CLOSE",
    // 域名锁
    domainLock: "This game can only be played on pipygames.com — redirecting in",
    seconds: "s",
    // 底牌
    bottomCards: "Kitty",
  },

  zh: {
    gameTitle: "欢乐斗地主",
    siteName: "pipygames.com",
    loading: "发牌中…",
    start: "开始游戏",
    grabScore1: "1 分",
    grabScore2: "2 分",
    grabScore3: "3 分",
    noGrab: "不抢",
    landlord: "地主",
    farmer: "农民",
    play: "出牌",
    pass: "不出",
    hint: "提示",
    thinking: "思考中…",
    yourTurn: "轮到你了",
    invalidPlay: "出牌不符合规则，请重新选择！",
    mustFollow: "管不上上一手牌，请重新选择或不出。",
    notYourTurn: "还没轮到你哦。",
    youWin: "你赢啦！",
    youLose: "你输了",
    landlordWin: "地主获胜！",
    farmersWin: "农民获胜！",
    playAgain: "再来一局",
    bomb: "炸弹！",
    rocket: "王炸！",
    spring: "春天！",
    share: "分享",
    shareTitle: "邀请好友",
    nicknameLabel: "你的昵称",
    nicknamePlaceholder: "玩家",
    inviteText: "@{name} 邀请你来玩欢乐斗地主，就在 pipygames.com！",
    linkCopied: "链接已复制！",
    shareCardSaved: "分享卡片已保存！",
    close: "关闭",
    domainLock: "本游戏仅支持在 pipygames.com 游玩，即将跳转",
    seconds: "秒",
    bottomCards: "底牌",
  },
};

/** 按配置取当前语言字典；找不到时回退英文。 */
export function getLocale(lang) {
  return LOCALES[lang] || LOCALES.en;
}
export default LOCALES;
