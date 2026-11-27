/**
 * ui.js — DOM 界面层：按钮条 / 轻提示 / 结算面板 / 分享面板 / 域名锁遮罩
 * 按钮使用 AI 重绘的鎏金红漆按钮底（btn_gold.png）+ 本地化文字，成套统一风格。
 */
import { SHARE_PLATFORMS, platformShareUrl, webShare, makeShareCard,
         downloadCanvas, copyText, inviteText } from "../sdk/share.js";
import { Pipy } from "../sdk/pipy.js";
import GAME_CONFIG from "../../config/game.config.js";

export class UI {
  constructor(opts) {
    this.lang = opts.lang;
    this.t = opts.t;                       // 当前语言字典
    this.getCanvas = opts.getCanvas;       // () => 游戏画布（分享卡片截图用）
    this.images = opts.images;
    this.audio = opts.audio;
    this.onCommand = opts.onCommand;       // (cmd, payload) 回调给 main

    this.btnBar = document.getElementById("btn-bar");
    this.toastEl = document.getElementById("toast");
    this._toastTimer = 0;
    this._buildStatic();
  }

  _(key) { return this.t[key] || key; }

  /* ---------------- 按钮 ---------------- */

  _btn(label, cls, onClick) {
    const b = document.createElement("button");
    b.className = "gold-btn " + (cls || "");
    b.innerHTML = `<span class="gold-btn-tex"></span><span class="gold-btn-txt">${label}</span>`;
    b.addEventListener("click", () => { this.audio.play("click"); onClick(); });
    return b;
  }

  showStart() {
    this.btnBar.innerHTML = "";
    this.btnBar.classList.add("visible", "start-mode");
    this.btnBar.appendChild(
      this._btn(this._("start"), "big hero", () => this.onCommand("start")));
  }

  showGrab(maxScore) {
    this.btnBar.classList.remove("start-mode");
    this.btnBar.innerHTML = "";
    this.btnBar.classList.add("visible");
    // 原作规则：分值按钮 <= 当前最高分时隐藏
    for (const s of [1, 2, 3]) {
      if (s <= maxScore) continue;
      this.btnBar.appendChild(
        this._btn(this._("grabScore" + s), "grab", () => this.onCommand("grab", s)));
    }
    this.btnBar.appendChild(
      this._btn(this._("noGrab"), "", () => this.onCommand("grab", 0)));
  }

  showPlay(canPass) {
    this.btnBar.classList.remove("start-mode");
    this.btnBar.innerHTML = "";
    this.btnBar.classList.add("visible");
    if (canPass) {
      this.btnBar.appendChild(
        this._btn(this._("pass"), "", () => this.onCommand("pass")));
    }
    this.btnBar.appendChild(
      this._btn(this._("play"), "big", () => this.onCommand("playCard")));
    this.btnBar.appendChild(
      this._btn(this._("hint"), "", () => this.onCommand("hint")));
  }

  hideButtons() {
    this.btnBar.classList.remove("visible", "start-mode");
    this.btnBar.innerHTML = "";
  }

  /* ---------------- 轻提示 ---------------- */

  toast(msg) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add("visible");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.remove("visible"), 1700);
  }

  /* ---------------- 结算面板 ---------------- */

  showResult(result, stats, onAgain) {
    const ov = document.getElementById("result-overlay");
    const roundsLbl = this.lang === "zh" ? "总场次" : "Rounds";
    const winsLbl = this.lang === "zh" ? "获胜" : "Wins";
    ov.innerHTML = `
      <div class="result-panel">
        <div class="result-title ${result.playerWin ? "win" : "lose"}">
          ${result.playerWin ? this._("youWin") : this._("youLose")}
        </div>
        <div class="result-sub">
          ${result.landlordWin ? this._("landlordWin") : this._("farmersWin")}
        </div>
        <div class="result-stats">
          ${roundsLbl} ${stats.rounds} · ${winsLbl} ${stats.wins}
        </div>
        <div class="result-actions">
          <button class="gold-btn big" id="btn-again">
            <span class="gold-btn-tex"></span><span class="gold-btn-txt">${this._("playAgain")}</span>
          </button>
          <button class="gold-btn" id="btn-share-open">
            <span class="gold-btn-tex"></span><span class="gold-btn-txt">${this._("share")}</span>
          </button>
        </div>
      </div>`;
    ov.classList.add("visible");
    ov.querySelector("#btn-again").addEventListener("click", () => {
      this.audio.play("click");
      ov.classList.remove("visible");
      onAgain();
    });
    ov.querySelector("#btn-share-open").addEventListener("click", () => this.openShare());
  }

  /* ---------------- 分享面板 ---------------- */

  openShare() {
    const ov = document.getElementById("share-overlay");
    const t = this.t;
    ov.innerHTML = `
      <div class="share-panel">
        <div class="share-head">
          <span>${t.shareTitle}</span>
          <button class="share-close" aria-label="close">✕</button>
        </div>
        <div class="share-nick">
          <label>${t.nicknameLabel}</label>
          <input id="share-nick-input" maxlength="16" placeholder="${t.nicknamePlaceholder}" />
        </div>
        <div class="share-grid"></div>
        <div class="share-tip">${t.inviteText.replace("{name}", t.nicknamePlaceholder)}</div>
      </div>`;
    ov.classList.add("visible");
    ov.querySelector(".share-close").addEventListener("click", () => ov.classList.remove("visible"));
    ov.addEventListener("click", (e) => { if (e.target === ov) ov.classList.remove("visible"); });

    const grid = ov.querySelector(".share-grid");
    for (const p of SHARE_PLATFORMS) {
      const b = document.createElement("button");
      b.className = "share-btn";
      b.innerHTML = `
        <span class="share-ico" style="--pc:${p.color}">${p.label[0]}</span>
        <span class="share-name">${p.label}</span>`;
      b.addEventListener("click", () => this._doShare(p));
      grid.appendChild(b);
    }
  }

  async _doShare(platform) {
    const lang = this.lang;
    const nick = (document.getElementById("share-nick-input") || {}).value || "";
    try { localStorage.setItem("doudizhu_nick", nick); } catch (e) {}
    const text = inviteText(nick, lang);
    const url = GAME_CONFIG.site.gameUrl;
    Pipy.trackShare({ platform, nickname: nick });

    // 移动端：系统分享面板优先
    if (await webShare(text, url)) return;

    const shareUrl = platformShareUrl(platform.id, url, text);
    if (shareUrl) {
      window.open(shareUrl, "_blank", "noopener,width=680,height=560");
      return;
    }
    // TikTok / Instagram / YouTube：生成分享卡片 + 复制链接
    const cv = await makeShareCard(this.getCanvas(), this.images, lang);
    await downloadCanvas(cv, `doudizhu-share-${platform.id}.png`);
    await copyText(text + " " + url);
    this.toast(this._("linkCopied") + " · " + this._("shareCardSaved"));
  }

  /* ---------------- 域名锁遮罩 ---------------- */

  domainLockUI() {
    const ov = document.getElementById("domain-lock");
    return {
      show(seconds) {
        ov.classList.add("visible");
        ov.querySelector(".dl-count").textContent = Math.ceil(seconds);
      },
      tick(left) {
        ov.classList.add("visible");
        ov.querySelector(".dl-count").textContent = Math.max(0, Math.ceil(left));
      },
    };
  }

  /* ---------------- 加载屏 ---------------- */

  setLoadingProgress(loaded, total) {
    const el = document.getElementById("load-ring-fg");
    const txt = document.getElementById("load-pct");
    if (!el) return;
    const p = total ? loaded / total : 0;
    const C = 2 * Math.PI * 46;
    el.style.strokeDashoffset = String(C * (1 - p));
    if (txt) txt.textContent = Math.round(p * 100) + "%";
  }

  hideLoading() {
    const ls = document.getElementById("loading-screen");
    if (ls) {
      ls.classList.add("done");
      setTimeout(() => ls.remove(), 700);
    }
  }

  /* ---------------- 静态绑定 ---------------- */

  _buildStatic() {
    // 单文件版资产映射（dist/index.html 内联时由 build_web.py 注入）
    const AM = (typeof window !== "undefined" && window.__DDZ_ASSETS__) || {};
    const src = (p) => AM[p] || p;
    // 域名锁文案
    const dl = document.getElementById("domain-lock");
    if (dl) {
      dl.innerHTML = `
        <div class="dl-box">
          <img src="${src("assets/images/logo.png")}" alt="" width="72" height="72" />
          <p>${this._("domainLock")} <span class="dl-count">3</span>${this._("seconds")}</p>
          <a href="https://pipygames.com">pipygames.com</a>
        </div>`;
    }
    // 分享昵称记忆
    try {
      const saved = localStorage.getItem("doudizhu_nick");
      if (saved) setTimeout(() => {
        const i = document.getElementById("share-nick-input");
        if (i) i.value = saved;
      }, 0);
    } catch (e) {}
  }
}

export default UI;
