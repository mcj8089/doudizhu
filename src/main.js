/**
 * main.js — 游戏引导入口
 * 加载 → 域名校验 → 资产预载（动画加载屏）→ 对局（引擎+渲染器+UI+音频）
 */
import GAME_CONFIG from "../config/game.config.js";
import { getLocale } from "../config/locales.js";
import { loadAssets } from "./art/assets.js";
import { Engine } from "./game/engine.js";
import { Renderer } from "./game/renderer.js";
import { AudioManager } from "./game/audio.js";
import { UI } from "./ui/ui.js";
import { Pipy } from "./sdk/pipy.js";

const lang = GAME_CONFIG.language;
const t = getLocale(lang);

/* ---------- 音频 ---------- */
const audio = new AudioManager();
const unlock = () => { audio.unlock(); audio.startBgm(); };
window.addEventListener("pointerdown", unlock, { once: true });
window.addEventListener("keydown", unlock, { once: true });

/* ---------- 画布与渲染器 ---------- */
const canvas = document.getElementById("game-canvas");
const stage = document.getElementById("stage");
const renderer = new Renderer(canvas, {});
renderer.view.playerNames = ["", ...GAME_CONFIG.playerNames[lang]];
renderer.view.lastLabel = t.play;

function fit() {
  renderer.resize(stage.clientWidth, stage.clientHeight);
}
window.addEventListener("resize", fit);

/* ---------- 输入（桌面鼠标 / 移动触控统一 pointer 事件） ---------- */
canvas.addEventListener("pointerdown", (e) => {
  const p = renderer.pointerToLogical(e.clientX, e.clientY);
  const slots = renderer.selfSlots();
  // 从右（上层）向左命中
  for (let i = slots.length - 1; i >= 0; i--) {
    const s = slots[i];
    const lifted = renderer.view.selected.has(s.card.id) ? -20 : 0;
    if (p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y + lifted && p.y <= s.y + lifted + s.h) {
      if (engine.phase === "playerTurn") {
        if (renderer.view.selected.has(s.card.id)) renderer.view.selected.delete(s.card.id);
        else renderer.view.selected.add(s.card.id);
        audio.play(renderer.view.selected.has(s.card.id) ? "select" : "deselect");
      }
      break;
    }
  }
});

/* ---------- 引擎钩子 → 视图/音频/UI ---------- */
let engine;

function toastByKey(key) {
  const map = {
    noGrabRestart: lang === "zh" ? "没人抢地主，重新发牌！" : "No one grabbed — re-dealing!",
  };
  ui.toast(map[key] || key);
}

function fxFromType(type, lang) {
  if (type === "1111") return lang === "zh" ? "炸弹！" : "BOMB!";
  if (type === "12") return lang === "zh" ? "王炸！" : "ROCKET!";
  return null;
}

const hooks = {
  phase(p) {
    renderer.view.phase = p;
    if (p === "dealing") {
      renderer.view.played = { 1: [], 2: [], 3: [] };
      renderer.view.kitty = [];
      renderer.view.kittyRevealed = false;
      renderer.view.landlordNum = null;
      renderer.view.grabBubble = {};
      renderer.view.selected.clear();
      ui.hideButtons();
    }
  },
  dealStep(seat, card, n) {
    renderer.view.dealAnims.push({ card, seat, t0: performance.now() });
    if (n % 4 === 1) audio.play("deal", 0.6);
  },
  grabTurn(seat, maxScore) {
    renderer.view.dealerNum = seat;
    ui.showGrab(maxScore);
  },
  grabAi(seat, grabbed, maxScore) {
    renderer.view.dealerNum = seat;
    renderer.view.grabBubble[seat] = {
      text: grabbed ? (lang === "zh" ? grabbed + " 分" : "Score " + grabbed)
                    : (lang === "zh" ? "不抢" : "PASS"),
      t0: performance.now(),
    };
    audio.play(grabbed ? "grab" : "pass", 0.7);
  },
  grabPlayer(score) {
    uiProxy.hideButtons();                 // 抢完立即收起按钮，防双击/误触重复提交
    renderer.view.grabBubble[1] = {
      text: score > 0 ? (lang === "zh" ? score + " 分" : "Score " + score)
                      : (lang === "zh" ? "不抢" : "PASS"),
      t0: performance.now(),
    };
    audio.play(score > 0 ? "grab" : "pass", 0.7);
  },
  landlordSet(seat, kitty) {
    renderer.view.landlordNum = seat;
    renderer.view.kitty = kitty.slice();
    renderer.view.kittyRevealed = true;
    audio.play("landlord");
  },
  turnChange(seat, canPass) {
    renderer.view.dealerNum = seat;
    if (seat === 1) {
      renderer.view.phase = "playerTurn";
      ui.showPlay(canPass);
    } else {
      renderer.view.phase = "aiThink";
      ui.hideButtons();
    }
  },
  play(seat, cards, type) {
    if (seat === 1) renderer.view.selected.clear();
    renderer.view.played[seat] = cards;    // 出的牌显示在自己面前
    renderer.view.lastHandNum = engine.lastHandNum;
    audio.play("play");
    const fx = fxFromType(type && type.type, lang);
    if (fx) {
      renderer.view.fx.push({ type: "banner", text: fx, t0: performance.now() });
      audio.play(type.type === "12" ? "rocket" : "bomb");
    }
  },
  pass(seat) {
    renderer.view.played[seat] = [];       // 只清空自己面前的牌
    renderer.view.grabBubble[seat] = { text: lang === "zh" ? "不要" : "PASS", t0: performance.now() };
    audio.play("pass", 0.6);
  },
  gameOver(res) {
    ui.hideButtons();
    stats.rounds++;
    if (res.playerWin) stats.wins++;
    Pipy.saveStats(stats);
    Pipy.trackWin(res.playerWin ? { rounds: stats.rounds } : undefined);
    if (!res.playerWin) Pipy.trackFail({ rounds: stats.rounds });
    audio.play(res.playerWin ? "win" : "lose");
    setTimeout(() => ui.showResult(res, stats, startRound), 900);
  },
  toast: toastByKey,
  clearSelect() { renderer.view.selected.clear(); },
};

/* ---------- 命令（UI → 引擎） ---------- */
function onCommand(cmd, payload) {
  if (!engine) return;
  switch (cmd) {
    case "start":
      audio.unlock(); audio.startBgm();
      Pipy.trackStart({});
      startRound();
      break;
    case "grab":
      engine.playerGrab(payload);
      break;
    case "pass":
      if (engine.phase === "playerTurn") engine.playerPass();
      else ui.toast(t.notYourTurn);
      break;
    case "playCard": {
      if (engine.phase !== "playerTurn") { ui.toast(t.notYourTurn); break; }
      const selected = renderer.view.hands[1].filter(c => renderer.view.selected.has(c.id));
      if (selected.length === 0) { ui.toast(t.mustFollow); break; }
      const ok = engine.playerPlay(selected);
      if (!ok) {
        audio.play("deselect");
        ui.toast(t.invalidPlay);
      }
      break;
    }
    case "hint": {
      if (engine.phase !== "playerTurn") { ui.toast(t.notYourTurn); break; }
      const spn = engine.hint();
      renderer.view.selected.clear();
      if (spn.length > 0) {
        for (const n of spn) {
          const card = renderer.view.hands[1].find(c => c.num === n && !renderer.view.selected.has(c.id));
          if (card) renderer.view.selected.add(card.id);
        }
        audio.play("select");
      } else {
        ui.toast(lang === "zh" ? "管不上，建议不出" : "Nothing beats it — pass!");
      }
      break;
    }
  }
}

/* ---------- 对局控制 ---------- */
let stats = Pipy.loadStats();
let ui;

function startRound() {
  renderer.view.lastHandNum = 0;
  engine.initGame();
  renderer.view.hands = engine.hands;      // 渲染器直接引用引擎手牌数组
  engine.startDealing();
}

/** 调试/自动化钩子（不影响游戏逻辑） */
window.__ddz = { get engine() { return engine; }, get renderer() { return renderer; } };

/* ---------- 启动 ---------- */
async function boot() {
  fit();
  renderer.start();

  const audioCtx = window.AudioContext || window.webkitAudioContext
    ? new (window.AudioContext || window.webkitAudioContext)() : null;

  // 进度环动画加载屏（禁纯进度条）
  const { images, audioBuffers } = await loadAssets((l, tt) => uiProxy.setLoadingProgress(l, tt), audioCtx);
  renderer.images = images;
  audio.ctx = audioCtx;
  audio.setBuffers(audioBuffers);

  ui = new UI({
    lang, t,
    getCanvas: () => canvas,
    images,
    audio,
    onCommand,
  });
  uiProxy.setLoadingProgress = (l, tt) => ui.setLoadingProgress(l, tt);
  uiProxy.hideLoading = () => ui.hideLoading();
  uiProxy.showStart = () => ui.showStart();
  uiProxy.hideButtons = () => ui.hideButtons();

  // 域名锁（GameSDK 优先，本地 fallback）
  Pipy.init(ui.domainLockUI());
  Pipy.trackLoad({});

  engine = new Engine(hooks);
  engine.initGame();

  ui.hideLoading();
  ui.showStart();
}

/** UI 代理：boot 早期（UI 未就绪时）安全调用 */
const uiProxy = {
  setLoadingProgress(l, tt) { /* 加载屏内置动画兜底 */ },
  hideLoading() {},
  showStart() {},
  hideButtons() {},
};

boot().catch((err) => {
  console.error("[doudizhu] boot failed:", err);
  const ls = document.getElementById("load-title");
  if (ls) ls.textContent = "Load error — please retry.";
});
