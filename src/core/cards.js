/**
 * cards.js — 牌堆 / 牌型判定核心
 *
 * 与原作 DJDDZ.js 完全 1:1 对齐的判定逻辑（白名单锁定，禁止改动）：
 *   - SplitPoker / IsStraight / GetPokerType / GetPokerByType / CheckPlayPoker
 * 牌号语义（与原作 ResourceData 一致）：
 *   num: 3..10 = 3..10, 11=J, 12=Q, 13=K, 14=A, 16=2, 17=小王, 18=大王
 *   se : 1..4   = 花色
 */

/** 牌型权重表（与原作 GMain.PokerTypes 一致） */
export const POKER_TYPES = {
  "1":        { weight: 1, allNum: 1, minL: 5, maxL: 12 },
  "11":       { weight: 1, allNum: 2, minL: 3, maxL: 10 },
  "111":      { weight: 1, allNum: 3, minL: 1, maxL: 6 },
  "1111":     { weight: 2, allNum: 4, minL: 1, maxL: 1 },
  "1112":     { weight: 1, zcy: "111",  fcy: "1",  fcyNum: 1, allNum: 4, minL: 1, maxL: 5 },
  "11122":    { weight: 1, zcy: "111",  fcy: "11", fcyNum: 1, allNum: 5, minL: 1, maxL: 4 },
  "111123":   { weight: 1, zcy: "1111", fcy: "1",  fcyNum: 2, allNum: 6, minL: 1, maxL: 1 },
  "11112233": { weight: 1, zcy: "1111", fcy: "11", fcyNum: 2, allNum: 8, minL: 1, maxL: 1 },
  "12":       { weight: 3, allNum: 2, minL: 1, maxL: 1 },
};

/** 生成 54 张扑克（与原作 ResourceData 的 se×num 映射一致） */
export function buildDeck() {
  const cards = [];
  let id = 1;
  for (let se = 4; se >= 1; se--) {          // 4=♠ 3=♥ 2=♣ 1=♦（视觉用）
    for (let num = 3; num <= 14; num++) {    // 3..A
      cards.push({ id: id++, num, se });
    }
    cards.push({ id: id++, num: 16, se });   // 2
  }
  cards.push({ id: id++, num: 17, se: 0 });  // 小王
  cards.push({ id: id++, num: 18, se: 0 });  // 大王
  return cards;
}

/** 包含重复值的排序数组（原作 sortNumber：num 降序，再 se 降序） */
export function sortCards(cards) {
  return cards.slice().sort((a, b) =>
    (b.num - a.num) || (b.se - a.se));
}

/** numbers 升序已排序；判断是否连续 */
export function isStraight(numbers) {
  for (let i = 1; i < numbers.length; i++) {
    if (numbers[i] - numbers[i - 1] !== 1) return false;
  }
  return true;
}

/**
 * SplitPoker — 原作 1:1 移植
 * 把（升序）牌号数组按出现次数拆成 {"1":[],"11":[],"111":[],"1111":[],"12":[]}。
 * chaiNum 控制最大拆解连数（默认 3，与原作一致）。
 */
export function splitPoker(pokerNumbers, chaiNum) {
  const split = { "1": [], "11": [], "111": [], "1111": [], "12": [] };
  if (chaiNum == null) chaiNum = 3;
  if (pokerNumbers != null && pokerNumbers.length > 0) {
    const arr = pokerNumbers.slice();   // 升序
    let i, j;
    if (arr[arr.length - 1] === 18 && arr[arr.length - 2] === 17) {
      split["12"].splice(0, 0, 17);     // 先抽出王炸
      arr.length = arr.length - 2;
    }
    for (i = chaiNum; i >= 0; i--) {
      const key = "1" + "1".repeat(i);  // "1".."1111"
      for (j = arr.length - 1; j >= i; j--) {
        if (arr[j] === arr[j - i]) {
          split[key].splice(0, 0, arr[j]);
          for (let k = j; k >= j - i; k--) arr.splice(k, 1);
        }
      }
    }
  }
  return split;
}

/**
 * GetPokerType — 原作 1:1 移植
 * 返回 {type, num, length} 或 null。pokerNumbers 为升序牌号数组。
 */
export function getPokerType(pokerNumbers, chaiNum) {
  if (chaiNum == null) chaiNum = 3;
  const split = splitPoker(pokerNumbers, chaiNum);
  let pokerType = { type: "", num: 0, length: pokerNumbers.length };

  if (split["12"].length > 0) {
    if (pokerType.length === 2) pokerType.type = "12";   // 王炸
    else pokerType = null;
  } else if (split["1111"].length > 0) {
    if (split["1111"].length === 1) {
      pokerType.num = split["1111"][0];
      if (pokerType.length === 4) pokerType.type = "1111";           // 炸弹
      else if (pokerType.length === 6 && (split["1"].length === 1 || split["1"].length === 2))
        pokerType.type = "111123";                                    // 4带2
      else if (pokerType.length === 8 && split["11"].length === 2)
        pokerType.type = "11112233";                                  // 4带2对
      else pokerType = null;
    } else pokerType = null;
  } else if (split["111"].length > 0) {
    const l = split["111"].length;
    if (l === 1 || isStraight(split["111"])) {
      pokerType.num = split["111"][0];
      if (pokerType.length === 3 * l) pokerType.type = "111";         // 三条/飞机
      else if (pokerType.length === 4 * l && split["1"].length === l) pokerType.type = "1112";
      else if (pokerType.length === 5 * l && split["11"].length === l) pokerType.type = "11122";
      else pokerType = null;
    } else pokerType = null;
  } else if (split["11"].length > 0) {
    const l = split["11"].length;
    if (l === 1 || (l >= 3 && isStraight(split["11"]))) {
      pokerType.num = split["11"][0];
      if (pokerType.length === 2 * l) pokerType.type = "11";          // 对子/连对
      else pokerType = null;
    } else pokerType = null;
  } else if (split["1"].length > 0) {
    const l = split["1"].length;
    if (l === 1 || (l >= 5 && isStraight(split["1"]))) {
      pokerType.num = split["1"][0];
      pokerType.type = "1";                                           // 单牌/顺子
    } else pokerType = null;
  } else pokerType = null;

  if (pokerType == null && chaiNum > 0) {
    pokerType = getPokerType(pokerNumbers, chaiNum - 1);              // 原作递归回退
  }
  return pokerType;
}

/**
 * CheckPlayPoker — 原作 1:1 移植
 * @param pokerNumbers 升序牌号数组
 * @param lastHand {num, type, length} | null（该轮首牌为 null）
 */
export function checkPlayPoker(pokerNumbers, lastHand) {
  const pokerType = getPokerType(pokerNumbers);
  if (pokerType == null) return false;
  if (lastHand == null) return true;   // 该轮首牌
  const cur = POKER_TYPES[pokerType.type];
  const pre = POKER_TYPES[lastHand.type];
  if (cur.weight > pre.weight) return true;               // 炸弹/王炸压普通牌
  else if (cur.weight === pre.weight) {
    if (pokerType.type === lastHand.type && pokerType.length === lastHand.length) {
      return pokerType.num > lastHand.num;                // 同型比大小
    }
    return false;
  }
  return false;
}

/**
 * GetPokerByType — 原作 1:1 移植
 * 从（升序）牌号数组里找出一手 type 指定的可出牌，返回牌号数组（找不到为空）。
 */
export function getPokerByType(pokerNumbers, type) {
  const result = [];
  let arr = pokerNumbers.slice();
  if (arr.length >= type.length) {
    if (type.type === "12") {                              // 王炸
      if (arr[arr.length - 1] === 18 && arr[arr.length - 2] === 17) {
        result.splice(0, 0, 18);
        result.splice(0, 0, 17);
      }
    } else if (type.type === "1" || type.type === "11" ||
               type.type === "111" || type.type === "1111") {
      const c = POKER_TYPES[type.type].allNum - 1;
      for (let j = c; j < arr.length; j++) {               // 从小到大找
        while (j < arr.length && arr[j] > type.num && arr[j] === arr[j - c]) {
          if (result.length > 0) {
            if (arr[j] === result[0]) break;
            else if (arr[j] > result[0] + 1) { result.length = 0; } // 断连清空
          }
          for (let k = j; k >= j - c; k--) {
            result.splice(0, 0, arr[k]);
            arr.splice(j, 1);
          }
          if (result.length === type.length) break;
        }
        if (result.length === type.length) break;
      }
    } else if (type.type === "1112" || type.type === "11122" ||
               type.type === "111123" || type.type === "11112233") {
      const t = POKER_TYPES[type.type];
      const l = type.length / t.allNum;
      let spn = getPokerByType(arr, { type: t.zcy, num: type.num, length: l * POKER_TYPES[t.zcy].allNum });
      if (spn.length > 0) {
        for (let i = 0; i < spn.length; i++) {
          for (let j = 0; j < arr.length; j++) {
            if (spn[i] === arr[j]) { arr.splice(j, 1); break; }
          }
        }
        let fcyNum = t.fcyNum;
        while (fcyNum > 0) {
          const extra = getPokerByType(arr, { type: t.fcy, num: 0, length: POKER_TYPES[t.fcy].allNum });
          for (let i = 0; i < extra.length; i++) spn = spn.concat([extra[i]]);
          fcyNum--;
        }
      }
      for (const n of spn) result.push(n);
    }
  }
  if (result.length !== type.length) return [];
  return result;
}

/** 手牌是否只剩一手能直接出完（AI 用，与原作一致） */
export function isSingleHand(pokerNumbers) {
  return checkPlayPoker(pokerNumbers, null);
}

/**
 * arrangeHand — 手牌自动整理（纯视觉排序，不影响任何判定逻辑）
 * 相同点数聚拢、自动识别顺子；显示顺序：
 *   王炸 → 炸弹 → 三张 → 顺子 → 对子 → 单牌（组内按点数降序）
 */
export function arrangeHand(cards) {
  const byNum = new Map();
  for (const c of cards) {
    if (!byNum.has(c.num)) byNum.set(c.num, []);
    byNum.get(c.num).push(c);
  }
  const groups = [];

  // 王炸（大小王一起放最前）
  if ((byNum.get(17) || []).length && (byNum.get(18) || []).length) {
    groups.push(byNum.get(18).concat(byNum.get(17)));
    byNum.set(17, []);
    byNum.set(18, []);
  }
  // 炸弹（点数大的在前）
  for (const n of [...byNum.keys()].filter(n => byNum.get(n).length === 4).sort((a, b) => b - a)) {
    groups.push(byNum.get(n));
  }
  // 三张
  for (const n of [...byNum.keys()].filter(n => byNum.get(n).length === 3).sort((a, b) => b - a)) {
    groups.push(byNum.get(n));
  }
  // 顺子：只由不成对的零牌组成（3..A 连续 >=5），可有多条
  for (let run = _findStraightRun(byNum); run; run = _findStraightRun(byNum)) {
    groups.push(run.map(n => byNum.get(n).shift()).sort((a, b) => b.num - a.num));
  }
  // 对子
  for (const n of [...byNum.keys()].filter(n => byNum.get(n).length === 2).sort((a, b) => b - a)) {
    groups.push(byNum.get(n));
  }
  // 单牌
  for (const n of [...byNum.keys()].filter(n => byNum.get(n).length === 1).sort((a, b) => b - a)) {
    groups.push(byNum.get(n));
  }

  const out = [];
  for (const g of groups) for (const c of g) out.push(c);
  return out;
}

/** 在 byNum 中找一条最长连续零牌顺子（3..14，长度>=5），返回升序点数数组或 null */
function _findStraightRun(byNum) {
  const singles = [...byNum.keys()]
    .filter(n => n <= 14 && byNum.get(n).length === 1)
    .sort((a, b) => a - b);
  let best = null;
  let cur = [];
  for (const n of singles) {
    if (cur.length && n === cur[cur.length - 1] + 1) cur.push(n);
    else cur = [n];
    if (!best || cur.length > best.length) best = cur.slice();
  }
  return best && best.length >= 5 ? best : null;
}
