/**
 * engine.js — 对局主流程状态机（与原作 DJDDZ.js 的流程 1:1 对齐）
 *
 * 白名单锁定（禁止改动核心逻辑）：
 *   - 发牌：40ms/张，共 51 张，底牌 3 张
 *   - 抢地主：1/2/3 分 + 不抢；AI 以 r=Random(0,3) 抢；3 轮无人抢则重发
 *   - 出牌：本轮首出任意牌型；后手必须压过上一手或不出；
 *           一家出牌其余两家都不出则获得下一轮首出权
 *   - 牌出完即结束；地主先出
 *
 * 座位编号与原作一致：1=玩家(下) 2=右侧电脑 3=左侧电脑
 */
import { buildDeck, sortCards, checkPlayPoker, getPokerType, arrangeHand } from "../core/cards.js";
import { aiSelectPoker, randomInt } from "../core/ai.js";
import GAME_CONFIG from "../../config/game.config.js";
import { CURRENT_LEVEL, POKER_TYPES } from "../../config/levels.js";

const T = GAME_CONFIG.timing;

export class Engine {
  /**
   * @param hooks {dealStep, phase, grabTurn, landlordSet, play, pass,
   *               turnChange, gameOver, toast, selectHint}
   */
  constructor(hooks) {
    this.h = hooks;
    this.timers = [];
  }

  _after(ms, fn) {
    const t = setTimeout(fn, ms);
    this.timers.push(t);
    return t;
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  /** 初始化一局（原作 InitGame） */
  initGame() {
    this.hands = [[], [], [], []];          // hands[1..3]，0 号位留空
    this.kitty = [];                        // 底牌 3 张（原 Poker[0] 末 3 张）
    this.deck = buildDeck();
    this.lastPlayed = [];                   // 出牌区（原 Poker[4]）
    this.lastHandNum = 0;
    this.lastHandType = null;
    this.toPlay = false;
    this.maxScore = 0;
    this.grabTime = 0;
    this.dealingNum = 0;
    this.landlordNum = null;
    this.dealerNum = randomInt(1, 3);       // 随机首抢位（原作）
    this.phase = "idle";
    this.h.phase("idle");
  }

  /** 开始发牌（原作 Dealing，40ms/张，节奏锁定） */
  startDealing() {
    this.clearTimers();
    this.phase = "dealing";
    this.h.phase("dealing");
    this._dealStep();
  }

  _dealStep() {
    if (this.dealingNum >= 51) {
      // 剩余 3 张即底牌（原作 Poker[0]）
      this.kitty = this.deck.slice(0, 3);
      // 玩家手牌自动整理（相同点数聚拢、组顺子；纯视觉，不影响判定）
      this.hands[1] = arrangeHand(this.hands[1]);
      // 发牌完成 → 进入抢地主
      this.maxScore = 0;
      this.grabTime = 0;
      this._after(T.dealIntervalMs * 2, () => this.grabLandlord());
      return;
    }
    if (this.dealerNum > 3) this.dealerNum = 1;
    const r = randomInt(0, this.deck.length - 1);
    const card = this.deck.splice(r, 1)[0];
    this.hands[this.dealerNum].push(card);
    this.dealingNum++;
    const to = this.dealerNum;
    this.dealerNum++;
    this.h.dealStep(to, card, this.dealingNum);
    this._after(T.dealIntervalMs, () => this._dealStep());
  }

  /** 抢地主（原作 GrabTheLandlord） */
  grabLandlord() {
    // 防重入：地主已产生/对局已结束后，残留的抢地主定时器一律丢弃
    if (this.phase === "play" || this.phase === "playerTurn" ||
        this.phase === "aiThink" || this.phase === "over") return;
    if (this.grabTime === 3 && this.maxScore === 0) {
      // 没有人抢地主 → 重发（原作直接重开，此处加提示）
      this.h.toast("noGrabRestart");
      this.clearTimers();
      this._after(1200, () => this.startDealing());
      return;
    }
    if (this.maxScore === 3 || (this.maxScore > 0 && this.grabTime === 3)) {
      // 地主产生：清掉所有挂起的抢地主定时器，吃底牌，地主先出
      this.clearTimers();
      this.dealerNum = this.landlordNum;
      this.lastHandNum = 0;
      for (let i = 2; i >= 0; i--) this.hands[this.landlordNum].push(this.kitty[i]);
      if (this.landlordNum === 1) this.hands[1] = arrangeHand(this.hands[1]);
      this.toPlay = true;
      this.phase = "play";
      this.h.landlordSet(this.landlordNum, this.kitty);
      this._after(T.dealAnimMs, () => this.toPlayStep());
      return;
    }
    if (this.dealerNum > 3) this.dealerNum = 1;
    if (this.dealerNum === 1) {
      // 玩家抢地主
      this.phase = "grab";
      this.h.grabTurn(1, this.maxScore);
    } else {
      // 电脑抢地主：r=Random(0,3)，大于当前最高分才抢（原作）
      const r = randomInt(0, CURRENT_LEVEL.aiGrabBoldness ?? 3);
      if (r > this.maxScore) {
        this.maxScore = r;
        this.landlordNum = this.dealerNum;
      }
      const seat = this.dealerNum;
      this.dealerNum++;
      this.grabTime++;
      this.h.grabAi(seat, r > 0 && r <= this.maxScore ? r : 0, this.maxScore);
      this._after(900, () => this.grabLandlord());
    }
  }

  /** 玩家点击抢地主按钮（score=0 表示不抢） */
  playerGrab(score) {
    if (this.phase !== "grab") return false;
    if (score > 0) {
      this.maxScore = score;
      this.landlordNum = 1;
    }
    this.dealerNum++;
    this.grabTime++;
    // 立即锁定：等待电脑抢分期间禁止重复点击（防双击破坏 grabTime/dealerNum）
    this.phase = "grabAi";
    this.h.grabPlayer(score);
    this.grabLandlord();
    return true;
  }

  /** 出牌轮转（原作 ToPlay） */
  toPlayStep() {
    if (this.phase === "over" || this.phase === "idle") return;   // 已结束不再轮转
    if (this.dealerNum > 3) this.dealerNum = 1;
    if (this.lastHandNum === this.dealerNum) this.lastHandNum = 0;  // 一圈回到最后出牌人 → 新一轮首出

    if (this.dealerNum === 1) {
      // 玩家回合
      this.phase = "playerTurn";
      const canPass = this.lastHandNum === 2 || this.lastHandNum === 3;
      this.h.turnChange(1, canPass);
    } else {
      // 电脑回合：AI 选牌 → 出或过，1500ms 节奏（原作）
      this.phase = "aiThink";
      const seat = this.dealerNum;
      this.h.turnChange(seat, false);
      this._after(T.aiTurnDelayMs * (CURRENT_LEVEL.aiThinkScale ?? 1), () => {
        const spn = aiSelectPoker({
          hands: this.hands.map(h => h.map(c => c.num)),
          dealer: seat,
          landlord: this.landlordNum,
          lastHandNum: this.lastHandNum,
          lastHandType: this.lastHandType,
        });
        if (spn.length > 0) {
          this._doPlay(seat, spn);
        } else {
          this._doPass(seat);
        }
        this.dealerNum++;
        this._after(T.aiTurnDelayMs > 0 ? 350 : 0, () => this.toPlayStep());
      });
    }
  }

  /** 玩家出牌（点击“出牌”按钮） */
  playerPlay(selectedCards) {
    if (this.phase !== "playerTurn") return false;
    const nums = selectedCards.map(c => c.num).sort((a, b) => a - b);  // 升序（判定要求）
    if (!checkPlayPoker(nums, this.lastHandNum === 0 ? null : this.lastHandType)) {
      return false;
    }
    this._doPlay(1, nums);
    this.dealerNum++;
    this.toPlayStep();
    return true;
  }

  /** 玩家不出（原作：清空选中，直接轮到下家） */
  playerPass() {
    if (this.phase !== "playerTurn") return;
    this.h.clearSelect(1);
    this._doPass(1);
    this.dealerNum++;
    this.toPlayStep();
  }

  /** 玩家“提示”：跑一遍 AI 选牌算法，返回选中的牌（原作 Hint=AISelectPoker） */
  hint() {
    if (this.phase !== "playerTurn") return [];
    const spn = aiSelectPoker({
      hands: this.hands.map(h => h.map(c => c.num)),
      dealer: 1,
      landlord: this.landlordNum,
      lastHandNum: this.lastHandNum,
      lastHandType: this.lastHandType,
    });
    return spn;
  }

  _doPlay(seat, numsAsc) {
    // 从手牌中移除对应牌，放入出牌区
    const played = [];
    const hand = this.hands[seat];
    for (const n of numsAsc) {
      const idx = hand.findIndex(c => c.num === n);
      if (idx >= 0) played.push(hand.splice(idx, 1)[0]);
    }
    this.lastPlayed = played;
    this.lastHandNum = seat;
    this.lastHandType = getPokerType(numsAsc.slice().sort((a, b) => a - b));
    if (seat === 1) this.hands[1] = arrangeHand(hand);   // 出牌后重新整理剩余手牌
    this.h.play(seat, played, this.lastHandType);
    if (hand.length === 0) {
      this._gameOver(seat);
    }
  }

  _doPass(seat) {
    this.h.pass(seat);
  }

  _gameOver(winnerSeat) {
    this.phase = "over";
    this.clearTimers();
    const landlordWin = winnerSeat === this.landlordNum;
    this.h.gameOver({
      winnerSeat,
      landlordWin,
      playerWin: (this.landlordNum === 1) === landlordWin,
    });
  }
}

export default Engine;
