/**
 * assets.js — 图片/音频资产清单与加载器（带进度回调）
 * 单文件构建时，build_web.py 会注入 window.__DDZ_ASSETS__（路径 -> dataURI），
 * 本加载器优先取内联数据，保证 dist/index.html 单文件可独立运行。
 */

/** 解析资产真实地址（单文件版走内联 dataURI） */
function resolveSrc(src) {
  const map = (typeof window !== "undefined" && window.__DDZ_ASSETS__) || null;
  return (map && map[src]) || src;
}

export const IMAGE_MANIFEST = {
  bg:            "assets/images/bg.png",
  cardBack:      "assets/images/card_back.png",
  avatarLeft:    "assets/images/avatar_left.png",
  avatarRight:   "assets/images/avatar_right.png",
  badgeLandlord: "assets/images/badge_landlord.png",
  badgeFarmer:   "assets/images/badge_farmer.png",
  btnGold:       "assets/images/btn_gold.png",
  logo:          "assets/images/logo.png",
};

export const AUDIO_MANIFEST = {
  click:    "assets/audio/click.wav",
  deal:     "assets/audio/deal.wav",
  select:   "assets/audio/select.wav",
  deselect: "assets/audio/deselect.wav",
  play:     "assets/audio/play.wav",
  pass:     "assets/audio/pass.wav",
  grab:     "assets/audio/grab.wav",
  landlord: "assets/audio/landlord.wav",
  bomb:     "assets/audio/bomb.wav",
  rocket:   "assets/audio/rocket.wav",
  win:      "assets/audio/win.wav",
  lose:     "assets/audio/lose.wav",
  bgm:      "assets/audio/bgm.wav",
};

/** 预加载全部资产；onProgress(loaded, total)。返回 {images, audioBuffers} */
export async function loadAssets(onProgress, audioCtx) {
  const entries = Object.entries(IMAGE_MANIFEST);
  const audioEntries = Object.entries(AUDIO_MANIFEST);
  const total = entries.length + audioEntries.length;
  let loaded = 0;
  const bump = () => onProgress && onProgress(++loaded, total);

  const images = {};
  await Promise.all(entries.map(async ([key, src]) => {
    images[key] = await loadImage(resolveSrc(src));
    bump();
  }));

  const audioBuffers = {};
  if (audioCtx) {
    await Promise.all(audioEntries.map(async ([key, src]) => {
      try {
        const res = await fetch(resolveSrc(src));
        const buf = await res.arrayBuffer();
        audioBuffers[key] = await audioCtx.decodeAudioData(buf);
      } catch (e) {
        console.warn("[assets] audio load failed:", key, e);
      }
      bump();
    }));
  }
  return { images, audioBuffers };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image load failed: " + src));
    img.src = src;
  });
}
