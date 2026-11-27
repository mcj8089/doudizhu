/**
 * cardface.js — 扑克牌面程序化高清渲染
 *
 * 牌面用矢量路径 + 渐变 + 细腻描边在离屏 Canvas 上按 2x 分辨率渲染并缓存，
 * 输出质感等同印刷牌面（平滑抗锯齿，非几何占位）。
 * 牌背使用 AI 重绘的 card_back.png 资产。
 *
 * num 语义：3..10=数字，11=J，12=Q，13=K，14=A，16=2，17=小王，18=大王
 * se  语义：4=♠ 3=♥ 2=♣ 1=♦，0=王
 */

const RANK_TEXT = { 11: "J", 12: "Q", 13: "K", 14: "A", 16: "2", 17: "JOKER", 18: "JOKER" };

const SUIT_RED = "#c8102e";
const SUIT_BLACK = "#22242a";
const CACHE = new Map();
const SCALE = 2;              // 2x 超采样
const CW = 100, CH = 120;     // 逻辑尺寸（与 game.config.pokerSize 一致）

/** 取某张牌的离屏 canvas（自动缓存） */
export function getCardCanvas(num, se) {
  const key = num + "_" + se;
  if (!CACHE.has(key)) CACHE.set(key, renderCard(num, se));
  return CACHE.get(key);
}

function renderCard(num, se) {
  const cv = document.createElement("canvas");
  cv.width = CW * SCALE;
  cv.height = CH * SCALE;
  const g = cv.getContext("2d");
  g.scale(SCALE, SCALE);

  drawBlank(g);

  if (num === 17 || num === 18) {
    drawJoker(g, num);
  } else {
    const isRed = se === 3 || se === 1;
    const color = isRed ? SUIT_RED : SUIT_BLACK;
    const rank = RANK_TEXT[num] || String(num);
    // 左上角 / 右下角（倒置）标示
    drawCorner(g, rank, se, color, 8, 8, false);
    g.save();
    g.translate(CW, CH);
    g.rotate(Math.PI);
    drawCorner(g, rank, se, color, 8, 8, false);
    g.restore();

    if (num >= 3 && num <= 10) drawPips(g, num, se, color);
    else if (num === 16) drawBigSuit(g, se, color, 1.15);
    else if (num === 14) drawAce(g, se, color);
    else drawCourt(g, num, se, color);      // J / Q / K
  }
  return cv;
}

/** 空白牌底：圆角矩形 + 渐变 + 内衬线 */
function drawBlank(g) {
  const r = 9;
  g.clearRect(0, 0, CW, CH);
  // 外缘阴影
  g.save();
  g.shadowColor = "rgba(0,0,0,0.35)";
  g.shadowBlur = 6;
  g.shadowOffsetY = 2;
  g.fillStyle = "#fffdf8";
  roundRect(g, 0.5, 0.5, CW - 1, CH - 1, r);
  g.fill();
  g.restore();

  // 纸面渐变
  const grad = g.createLinearGradient(0, 0, CW, CH);
  grad.addColorStop(0, "#fffefa");
  grad.addColorStop(0.55, "#fbf7ee");
  grad.addColorStop(1, "#f3ecdc");
  roundRect(g, 0.5, 0.5, CW - 1, CH - 1, r);
  g.fillStyle = grad;
  g.fill();

  // 内衬细线（双线框，烫印感）
  g.strokeStyle = "rgba(160,130,70,0.35)";
  g.lineWidth = 1;
  roundRect(g, 3.5, 3.5, CW - 7, CH - 7, 6);
  g.stroke();
  g.strokeStyle = "rgba(160,130,70,0.18)";
  roundRect(g, 5.5, 5.5, CW - 11, CH - 11, 5);
  g.stroke();

  // 外描边
  g.strokeStyle = "rgba(90,70,40,0.55)";
  g.lineWidth = 1;
  roundRect(g, 0.5, 0.5, CW - 1, CH - 1, r);
  g.stroke();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawCorner(g, rank, se, color, x, y) {
  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "top";
  const small = rank.length > 1;
  g.font = `700 ${small ? 12 : 17}px Georgia, "Times New Roman", serif`;
  g.fillText(rank, x + (small ? 8 : 8), y + (small ? 0 : 1));
  drawSuit(g, se, x + 8, y + (small ? 13 : 20), small ? 6 : 7.5, color);
}

/* ------------------- 花色矢量路径 ------------------- */

function suitPath(g, se, cx, cy, s) {
  g.beginPath();
  if (se === 3) {          // ♥ 心形
    g.moveTo(cx, cy + s * 0.85);
    g.bezierCurveTo(cx - s * 1.15, cy, cx - s * 0.85, cy - s * 0.95, cx, cy - s * 0.28);
    g.bezierCurveTo(cx + s * 0.85, cy - s * 0.95, cx + s * 1.15, cy, cx, cy + s * 0.85);
  } else if (se === 1) {   // ♦ 方块（曲边菱形）
    g.moveTo(cx, cy - s);
    g.bezierCurveTo(cx + s * 0.35, cy - s * 0.4, cx + s * 0.7, cy - s * 0.15, cx + s * 0.95, cy);
    g.bezierCurveTo(cx + s * 0.7, cy + s * 0.15, cx + s * 0.35, cy + s * 0.4, cx, cy + s);
    g.bezierCurveTo(cx - s * 0.35, cy + s * 0.4, cx - s * 0.7, cy + s * 0.15, cx - s * 0.95, cy);
    g.bezierCurveTo(cx - s * 0.7, cy - s * 0.15, cx - s * 0.35, cy - s * 0.4, cx, cy - s);
  } else if (se === 4) {   // ♠ 黑桃
    g.moveTo(cx, cy - s);
    g.bezierCurveTo(cx + s * 0.9, cy - s * 0.05, cx + s * 0.62, cy + s * 0.55, cx + s * 0.1, cy + s * 0.34);
    g.bezierCurveTo(cx + s * 0.28, cy + s * 0.62, cx + s * 0.22, cy + s * 0.8, cx + s * 0.3, cy + s * 0.95);
    g.lineTo(cx - s * 0.3, cy + s * 0.95);
    g.bezierCurveTo(cx - s * 0.22, cy + s * 0.8, cx - s * 0.28, cy + s * 0.62, cx - s * 0.1, cy + s * 0.34);
    g.bezierCurveTo(cx - s * 0.62, cy + s * 0.55, cx - s * 0.9, cy - s * 0.05, cx, cy - s);
  } else {                 // ♣ 梅花
    const r = s * 0.42;
    g.arc(cx, cy - s * 0.42, r, 0, Math.PI * 2);
    g.moveTo(cx - s * 0.42 + r, cy + s * 0.05);
    g.arc(cx - s * 0.42, cy + s * 0.05, r, 0, Math.PI * 2);
    g.moveTo(cx + s * 0.42 + r, cy + s * 0.05);
    g.arc(cx + s * 0.42, cy + s * 0.05, r, 0, Math.PI * 2);
    g.closePath();
    // 茎
    g.moveTo(cx + s * 0.16, cy + s * 0.95);
    g.bezierCurveTo(cx + s * 0.1, cy + s * 0.55, cx - s * 0.1, cy + s * 0.55, cx - s * 0.16, cy + s * 0.95);
    g.closePath();
  }
}

export function drawSuit(g, se, cx, cy, s, color) {
  g.save();
  g.fillStyle = color;
  suitPath(g, se, cx, cy, s);
  g.fill();
  // 高光
  if (s >= 6) {
    g.globalAlpha = 0.25;
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.ellipse(cx - s * 0.28, cy - s * 0.32, s * 0.16, s * 0.09, -0.6, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/* ------------------- 牌面中心布局 ------------------- */

// 3..10 的标准点阵（单位坐标，x∈[-1,1]），键为牌面数字
const PIP_LAYOUTS = {
  3:  [[0, -0.75], [0, 0.75]],
  4:  [[0, -0.75], [0, 0], [0, 0.75]],
  5:  [[-0.6, -0.72], [0.6, -0.72], [-0.6, 0.72], [0.6, 0.72]],
  6:  [[-0.6, -0.72], [0.6, -0.72], [0, 0], [-0.6, 0.72], [0.6, 0.72]],
  7:  [[-0.6, -0.72], [0.6, -0.72], [-0.6, 0], [0.6, 0], [-0.6, 0.72], [0.6, 0.72]],
  8:  [[-0.6, -0.72], [0.6, -0.72], [0, -0.36], [-0.6, 0], [0.6, 0], [-0.6, 0.72], [0.6, 0.72]],
  9:  [[-0.6, -0.72], [0.6, -0.72], [0, -0.36], [-0.6, 0], [0.6, 0], [0, 0.36], [-0.6, 0.72], [0.6, 0.72]],
  10: [[-0.6, -0.75], [0.6, -0.75], [-0.6, -0.25], [0.6, -0.25], [0, 0],
       [-0.6, 0.25], [0.6, 0.25], [-0.6, 0.75], [0.6, 0.75]],
  11: [[-0.6, -0.75], [0.6, -0.75], [0, -0.5], [-0.6, -0.25], [0.6, -0.25],
       [-0.6, 0.25], [0.6, 0.25], [0, 0.5], [-0.6, 0.75], [0.6, 0.75]],
};

function drawPips(g, count, se, color) {
  const cx = CW / 2, cy = CH / 2;
  const s = 6.2;
  for (const [ux, uy] of PIP_LAYOUTS[count]) {
    drawSuit(g, se, cx + ux * 28, cy + uy * 40, s, color);
  }
}

function drawAce(g, se, color) {
  // A：中央大花色 + 金色衬环
  const cx = CW / 2, cy = CH / 2;
  g.save();
  g.strokeStyle = "rgba(190,155,80,0.5)";
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(cx, cy, 30, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "rgba(190,155,80,0.28)";
  g.beginPath();
  g.arc(cx, cy, 34, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  drawSuit(g, se, cx, cy, 22, color);
}

function drawBigSuit(g, se, color, scale) {
  drawSuit(g, se, CW / 2, CH / 2, 19 * (scale || 1), color);
}

function drawCourt(g, num, se, color) {
  // J/Q/K：中央饰框 + 大字 + 上下花色 + 皇冠/权杖饰纹
  const cx = CW / 2, cy = CH / 2;
  g.save();
  // 饰框
  g.strokeStyle = "rgba(170,140,80,0.55)";
  g.lineWidth = 1.2;
  roundRect(g, cx - 26, cy - 34, 52, 68, 8);
  g.stroke();
  g.strokeStyle = "rgba(170,140,80,0.25)";
  roundRect(g, cx - 23, cy - 31, 46, 62, 6);
  g.stroke();

  // 大字
  const label = RANK_TEXT[num];
  g.fillStyle = color;
  g.font = `700 40px Georgia, "Times New Roman", serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.18)";
  g.shadowBlur = 2;
  g.shadowOffsetY = 1.5;
  g.fillText(label, cx, cy + 2);
  g.shadowColor = "transparent";

  // 顶部/底部小花色
  drawSuit(g, se, cx, cy - 44, 5.5, color);
  g.save();
  g.translate(cx, cy + 44);
  g.rotate(Math.PI);
  drawSuit(g, se, 0, 0, 5.5, color);
  g.restore();

  // 冠饰
  g.strokeStyle = "rgba(190,155,80,0.7)";
  g.lineWidth = 1.4;
  g.beginPath();
  const yy = num === 13 ? cy - 40 : cy + 40;
  const dir = num === 13 ? -1 : 1;
  for (let i = 0; i <= 4; i++) {
    const px = cx - 12 + i * 6;
    const py = yy + (i % 2 === 0 ? dir * 4 : 0);
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.stroke();
  g.restore();
}

function drawJoker(g, num) {
  const cx = CW / 2, cy = CH / 2;
  const color = num === 18 ? "#c8102e" : "#22242a";
  const accent = num === 18 ? "#e8b64c" : "#7d8aa0";
  g.save();
  // 竖排 JOKER
  g.fillStyle = color;
  g.font = `700 11px Georgia, serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const word = "JOKER";
  for (let i = 0; i < word.length; i++) {
    g.fillText(word[i], 13, 24 + i * 15);
    g.save();
    g.translate(CW - 13, CH - 24 - i * 15);
    g.rotate(Math.PI);
    g.fillText(word[i], 0, 0);
    g.restore();
  }
  // 中央彩冠：放射星芒 + 小丑铃铛冠
  g.strokeStyle = accent;
  g.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    g.lineTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30);
    g.stroke();
  }
  // 小丑帽（三尖）
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(cx - 22, cy + 16);
  g.quadraticCurveTo(cx - 20, cy - 18, cx - 7, cy - 6);
  g.quadraticCurveTo(cx, cy - 26, cx + 7, cy - 6);
  g.quadraticCurveTo(cx + 20, cy - 18, cx + 22, cy + 16);
  g.closePath();
  g.fill();
  g.fillStyle = accent;
  for (const bx of [-22, 0, 22]) {
    g.beginPath();
    g.arc(cx + bx, cy + (bx === 0 ? -8 : 14), 4.4, 0, Math.PI * 2);
    g.fill();
  }
  // 笑脸
  g.fillStyle = "#fffdf6";
  g.beginPath();
  g.arc(cx, cy + 6, 9.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = color;
  g.beginPath(); g.arc(cx - 3.6, cy + 3, 1.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx + 3.6, cy + 3, 1.5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = color;
  g.lineWidth = 1.3;
  g.beginPath();
  g.arc(cx, cy + 5.5, 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
  g.restore();
}

/** 便捷绘制：把某张牌画到目标 ctx（isBack=true 画牌背） */
export function paintCard(ctx, card, x, y, w, h, cardBackImg, isBack) {
  if (isBack) {
    if (cardBackImg) {
      ctx.drawImage(cardBackImg, x, y, w, h);
    } else {
      ctx.fillStyle = "#1d3f8f";
      roundRect(ctx, x, y, w, h, 9);
      ctx.fill();
    }
    return;
  }
  const cv = getCardCanvas(card.num, card.se);
  ctx.drawImage(cv, x, y, w, h);
}
