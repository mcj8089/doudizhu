/**
 * renderer.js — 场景渲染器
 *
 * 面板布局与原作完全一致（PokerPanel0..4 / BtnPanel 的坐标照搬）：
 *   0 底牌   {100, 5, 600x120}   1 我方 {200,355,400x120}
 *   2 右AI   {695,60,100x440}    3 左AI {5,60,100x440}
 *   4 出牌区 {200,150,400x120}   按钮条 {100,280,600x50}（DOM 层）
 * 视觉增强：发牌飞行动画、选牌浮起、回合光效、炸弹/王炸特效、春天彩带。
 */
import { paintCard } from "../art/cardface.js";

const W = 800, H = 480;

export class Renderer {
  constructor(canvas, images) {
    this.cv = canvas;
    this.g = canvas.getContext("2d");
    this.images = images;
    this.view = {
      hands: [[], [], [], []],        // 1..3
      kitty: [],
      kittyRevealed: false,
      played: { 1: [], 2: [], 3: [] },// 各家最近一次出的牌（显示在自己面前）
      lastHandNum: 0,
      selected: new Set(),            // card.id
      dealerNum: 0,
      landlordNum: null,
      phase: "idle",
      grabBubble: {},                 // seat -> {score, t0}
      dealAnims: [],                  // {card, seat, t0}
      fx: [],                         // 特效 {type, t0}
      playerNames: ["", "You", "Lily", "Uncle Wang"],
    };
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = 1;
    this._raf = 0;
  }

  /** 视口缩放（保持 800x480 逻辑坐标，等比 letterbox） */
  resize(cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(cssW / W, cssH / H);
    this.cv.width = Math.round(W * scale * dpr);
    this.cv.height = Math.round(H * scale * dpr);
    this.cv.style.width = Math.round(W * scale) + "px";
    this.cv.style.height = Math.round(H * scale) + "px";
    this.scale = scale;
    this.dpr = dpr;
    // canvas CSS 尺寸已精确等于内容尺寸，居中由 #stage flex 完成；
    // 内部不再做 letterbox 平移（否则内容右移、画布左侧留白、点击偏移）
    this.offsetX = 0;
    this.offsetY = 0;
  }

  /** 逻辑坐标下的指针位置 */
  pointerToLogical(clientX, clientY) {
    const r = this.cv.getBoundingClientRect();
    return {
      x: (clientX - r.left - this.offsetX) / this.scale,
      y: (clientY - r.top - this.offsetY) / this.scale,
    };
  }

  start() {
    const loop = (t) => { this.draw(t); this._raf = requestAnimationFrame(loop); };
    this._raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this._raf); }

  /* ---------------- 布局（照搬原作） ---------------- */

  layoutHand(cards, panel, isVertical, density, toSelect) {
    const l = cards.length;
    if (l === 0) return [];
    const cw = 100, ch = 120;
    const pos = [];
    for (let i = 0; i < l; i++) {
      let x = 0, y = 0;
      if (isVertical) {
        // 电脑位：竖排，超长时收窄间距避免溢出（视觉优化）
        const d = panel.h - ch > 0 && l > 1
          ? Math.min(density, (panel.h - ch) / (l - 1)) : density;
        const hh = ch + (l - 1) * d;
        y = (panel.h - hh) / 2 + i * d;
        x = (panel.w - cw) / 2;
      } else {
        // 横排：超宽时自动收窄间距，保证不溢出面板
        const d = l > 1 && cw + (l - 1) * density > panel.w
          ? (panel.w - cw) / (l - 1) : density;
        const w = cw + (l - 1) * d;
        x = (panel.w - w) / 2 + i * d;
        y = 0;
        if (toSelect && this.view.selected.has(cards[i].id)) y = -20;   // 原作：选中上浮 20
      }
      pos.push({ x: panel.x + x, y: panel.y + y });
    }
    return pos;
  }

  panels() {
    return {
      0: { x: 100, y: 5, w: 600, h: 120 },     // 底牌
      1: { x: 200, y: 355, w: 400, h: 120 },   // 我方
      2: { x: 695, y: 60, w: 100, h: 440 },    // 右
      3: { x: 5, y: 60, w: 100, h: 440 },      // 左
      4: { x: 200, y: 150, w: 400, h: 120 },   // 出牌区
    };
  }

  /** 我方手牌槽位（输入命中检测用） */
  selfSlots() {
    const cards = this.view.hands[1];
    return this.layoutHand(cards, this.panels()[1], false, 20, true)
      .map((p, i) => ({ card: cards[i], x: p.x, y: p.y, w: 100, h: 120 }));
  }

  /* ---------------- 绘制 ---------------- */

  draw(t) {
    const g = this.g;
    const s = this.scale * this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(s, 0, 0, s, this.offsetX * s, this.offsetY * s);

    this.drawBackground(t);
    const P = this.panels();
    const animSet = new Set(this.view.dealAnims.map(a => a.card));

    // 底牌
    const kittyDensity = this.view.kittyRevealed ? 105 : 1;
    const kittyCards = this.view.kitty;
    for (let i = 0; i < kittyCards.length; i++) {
      const x = 100 + 250 + i * kittyDensity - (kittyCards.length === 3 ? 100 : 0);
      paintCard(g, kittyCards[i], x, P[0].y + 5, 100, 120,
        this.images.cardBack, !this.view.kittyRevealed);
    }
    if (!kittyCards.length && (this.view.phase === "dealing" || this.view.phase === "idle")) {
      // 牌堆（发牌中显示于顶部中央）
      paintCard(g, { num: 3, se: 4 }, W / 2 - 50, P[0].y + 5, 100, 120, this.images.cardBack, true);
    }

    // 两侧电脑（背面竖排）
    for (const seat of [3, 2]) {
      const panel = P[seat];
      const cards = this.view.hands[seat];
      const pos = this.layoutHand(cards, panel, true, 25, false);
      for (let i = 0; i < cards.length; i++) {
        if (animSet.has(cards[i])) continue;   // 飞行中的牌不重复绘制
        paintCard(g, cards[i], pos[i].x, pos[i].y, 100, 120, this.images.cardBack, true);
      }
    }

    // 各家最近一次出的牌（显示在自己面前；先画，手牌浮起时压在其上）
    this.drawPlayedZones();

    // 我方手牌
    const selfCards = this.view.hands[1];
    const selfPos = this.layoutHand(selfCards, P[1], false, 20, true);
    for (let i = 0; i < selfCards.length; i++) {
      if (animSet.has(selfCards[i])) continue;
      const sel = this.view.selected.has(selfCards[i].id);
      const lift = sel ? -20 : 0;
      paintCard(g, selfCards[i], selfPos[i].x, selfPos[i].y + lift, 100, 120,
        this.images.cardBack, false);
    }

    // 发牌飞行动画
    this.drawDealAnims(t);

    // 头像 / 徽章 / 回合光效 / 抢分气泡
    this.drawSeats(t);

    // 特效（炸弹/王炸/胜利）
    this.drawFx(t);
  }

  /** 各家出牌区（显示在各自面前）：自己=手牌上方中央，左右 AI=各自牌列内侧 */
  playedPanels() {
    return {
      1: { x: 255, y: 246, w: 300, h: 105, cw: 88, ch: 106 },
      2: { x: 450, y: 146, w: 240, h: 96, cw: 80, ch: 96 },
      3: { x: 110, y: 146, w: 240, h: 96, cw: 80, ch: 96 },
    };
  }

  drawPlayedZones() {
    const g = this.g;
    const P = this.playedPanels();
    for (const seat of [3, 2, 1]) {
      const cards = this.view.played[seat];
      if (!cards || !cards.length) continue;
      const p = P[seat];
      const l = cards.length;
      const d = l > 1 ? Math.min(22, (p.w - p.cw) / (l - 1)) : 0;
      const w = p.cw + (l - 1) * d;
      const x0 = p.x + (p.w - w) / 2;
      const y0 = p.y + (p.h - p.ch) / 2;
      for (let i = 0; i < l; i++) {
        g.save();
        g.shadowColor = "rgba(0,0,0,0.45)";
        g.shadowBlur = 6;
        g.shadowOffsetY = 3;
        paintCard(g, cards[i], x0 + i * d, y0, p.cw, p.ch, this.images.cardBack, false);
        g.restore();
      }
    }
  }

  drawBackground(t) {
    const g = this.g;
    if (this.images.bg) {
      // 背景按 16:10 覆盖
      g.drawImage(this.images.bg, 0, 0, W, H);
    } else {
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#123524");
      grad.addColorStop(1, "#0b241a");
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
    }
    // 顶栏品牌
    g.save();
    g.globalAlpha = 0.85;
    g.font = "600 13px Georgia, serif";
    g.fillStyle = "rgba(255,240,200,0.9)";
    g.textAlign = "left";
    g.textBaseline = "top";
    g.fillText("pipygames.com", 12, 10);
    g.restore();
  }

  drawDealAnims(t) {
    const g = this.g;
    const anims = this.view.dealAnims;
    const DUR = 220;
    for (const a of anims) {
      const k = Math.min(1, (t - a.t0) / DUR);
      const ease = 1 - Math.pow(1 - k, 3);
      // 起点：牌堆位置；终点：各座位居中牌位
      const sx = W / 2 - 50, sy = 10;
      let tx = sx, ty = sy;
      if (a.seat === 1) {
        const slots = this.selfSlots();
        const slot = slots[slots.length - 1];
        if (slot) { tx = slot.x; ty = slot.y; }
      } else {
        const panel = this.panels()[a.seat];
        tx = panel.x + (panel.w - 100) / 2;
        ty = panel.y + panel.h / 2 - 60;
      }
      const x = sx + (tx - sx) * ease;
      const y = sy + (ty - sy) * ease;
      g.save();
      g.shadowColor = "rgba(0,0,0,0.4)";
      g.shadowBlur = 8;
      paintCard(g, a.card, x, y, 100, 120, this.images.cardBack, a.seat !== 1);
      g.restore();
    }
    // 清理已完成的
    for (let i = anims.length - 1; i >= 0; i--) {
      if (t - anims[i].t0 > DUR) anims.splice(i, 1);
    }
  }

  drawSeats(t) {
    const g = this.g;
    const seats = [
      // 左右 AI：头像压在自家牌列边缘（如坐在桌边）；玩家头像位于出牌区与手牌间空档
      { seat: 3, x: 8, y: 330, flip: false },
      { seat: 2, x: W - 108, y: 330, flip: false },
      { seat: 1, x: 168, y: 266, flip: false, small: true },
    ];
    for (const { seat, x, y, small } of seats) {
      const img = seat === 1 ? this.images.logo : (seat === 3 ? this.images.avatarLeft : this.images.avatarRight);
      const active = this.view.dealerNum === seat && (this.view.phase === "play" || this.view.phase === "playerTurn");
      const r = small ? 38 : 46;                     // 头像半径
      const cx = x + r + (small ? 4 : 4), cy = y + r + 4;
      // 底衬圆盘
      g.save();
      g.beginPath();
      g.arc(cx, cy, r + 6, 0, Math.PI * 2);
      g.fillStyle = "rgba(10,20,15,0.55)";
      g.fill();
      if (active) {
        const pulse = 0.5 + 0.5 * Math.sin(t / 180);
        g.strokeStyle = `rgba(255, 208, 84, ${0.55 + 0.4 * pulse})`;
        g.lineWidth = 3 + pulse * 1.5;
        g.shadowColor = "rgba(255,208,84,0.8)";
        g.shadowBlur = 12;
        g.stroke();
      }
      g.restore();
      if (img) {
        g.save();
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.clip();
        g.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        g.restore();
        g.strokeStyle = "rgba(230,190,110,0.8)";
        g.lineWidth = 2;
        g.beginPath();
        g.arc(cx, cy, r + 1, 0, Math.PI * 2);
        g.stroke();
      }
      // 地主/农民徽章（原作 dz/nm 标示位）
      if (this.view.landlordNum != null) {
        const isL = this.view.landlordNum === seat;
        const badge = isL ? this.images.badgeLandlord : this.images.badgeFarmer;
        if (badge) {
          const bs = small ? 32 : 40;
          g.drawImage(badge, cx + r - 6, cy - r - 2, bs, bs);
        }
      }
      // 玩家名
      g.save();
      g.font = "600 12px system-ui, sans-serif";
      g.textAlign = "center";
      g.fillStyle = "rgba(255,244,214,0.92)";
      g.strokeStyle = "rgba(0,0,0,0.55)";
      g.lineWidth = 3;
      const nx = cx, ny = small ? cy - r - 10 : y + 108;
      g.strokeText(this.view.playerNames[seat] || "", nx, ny);
      g.fillText(this.view.playerNames[seat] || "", nx, ny);
      g.restore();
      // 抢分气泡
      const bubble = this.view.grabBubble[seat];
      if (bubble && t - bubble.t0 < 1400) {
        this.drawBubble(g, cx, cy - r - (small ? 24 : 14), bubble.text);
      }
      // 电脑思考中
      const thinking = this.view.dealerNum === seat && this.view.phase === "aiThink" && seat !== 1;
      if (thinking) {
        const dots = ".".repeat(1 + (Math.floor(t / 350) % 3));
        this.drawBubble(g, cx, cy - r - 14, dots);
      }
    }
    // “出牌”标示（原作 LastHandNum label，位置对应各家出牌区上方）
    if (this.view.lastHandNum && this.view.phase !== "idle") {
      const pos = { 1: [405, 236], 2: [570, 136], 3: [230, 136] }[this.view.lastHandNum];
      if (pos) {
        g.save();
        g.font = "700 13px system-ui, sans-serif";
        g.textAlign = "center";
        g.fillStyle = "#ffd85e";
        g.strokeStyle = "rgba(0,0,0,0.6)";
        g.lineWidth = 3;
        g.strokeText("▸ " + this.view.lastLabel + " ◂", pos[0], pos[1]);
        g.fillText("▸ " + this.view.lastLabel + " ◂", pos[0], pos[1]);
        g.restore();
      }
    }
  }

  drawBubble(g, x, y, text) {
    g.save();
    g.font = "700 14px system-ui, sans-serif";
    const w = Math.max(44, g.measureText(text).width + 22);
    g.fillStyle = "rgba(20,26,22,0.88)";
    g.strokeStyle = "rgba(255,214,110,0.9)";
    g.lineWidth = 1.5;
    roundPath(g, x - w / 2, y - 16, w, 26, 12);
    g.fill();
    g.stroke();
    g.fillStyle = "#ffe9ad";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, x, y - 2);
    g.restore();
  }

  drawFx(t) {
    const g = this.g;
    for (let i = this.view.fx.length - 1; i >= 0; i--) {
      const f = this.view.fx[i];
      const age = t - f.t0;
      const DUR = f.type === "banner" ? 1500 : 1200;
      if (age > DUR) { this.view.fx.splice(i, 1); continue; }
      const k = age / DUR;
      const alpha = k < 0.15 ? k / 0.15 : (1 - (k - 0.15) / 0.85);
      const scale = 0.7 + Math.min(1, age / 200) * 0.3;
      g.save();
      g.globalAlpha = Math.max(0, alpha);
      g.translate(W / 2, H / 2 - 40);
      g.scale(scale, scale);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "800 46px Georgia, serif";
      g.lineWidth = 6;
      g.strokeStyle = "rgba(60,20,0,0.85)";
      const grad = g.createLinearGradient(0, -30, 0, 30);
      grad.addColorStop(0, "#fff3c4");
      grad.addColorStop(0.5, "#ffce4f");
      grad.addColorStop(1, "#e88b1a");
      g.fillStyle = grad;
      g.strokeText(f.text, 0, 0);
      g.fillText(f.text, 0, 0);
      g.restore();
    }
  }
}

function roundPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
