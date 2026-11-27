/**
 * ai.js — 电脑 AI 选牌（与原作 DJDDZ.AISelectPoker 1:1 对齐，白名单锁定）
 * 同时服务于玩家的「提示」按钮（对玩家手牌执行同样的选牌算法）。
 *
 * 状态注入（避免全局变量）：
 *   hands        number[][]  — [1..3] 号位的牌号数组（未排序，内部自排）
 *   dealer       1|2|3       — 当前操作位
 *   landlord     1|2|3       — 地主位
 *   lastHandNum  0|1|2|3     — 本轮最后一手牌的出牌位（0=首牌）
 *   lastHandType {type,num,length} | null
 */
import { POKER_TYPES, checkPlayPoker, splitPoker, getPokerByType } from "./cards.js";

/** 原作 JFunction.Random(a,b)：闭区间随机整数 */
export function randomInt(a, b) {
  return a + Math.floor(Math.random() * (b - a + 1));
}

/**
 * AI 选牌：返回要出的牌号数组（空数组 = 不出/过）。
 * 逻辑与原作完全一致，仅把全局 GMain 读取改为参数注入。
 */
export function aiSelectPoker({ hands, dealer, landlord, lastHandNum, lastHandType }) {
  // 原作：从大到小收集（i 从 length-1 递减 push），等价于降序数组
  const descending = hands[dealer].slice().sort((a, b) => b - a);
  let SPN = [];

  if (checkPlayPoker(descending.slice().reverse(), lastHandNum === 0 ? null : lastHandType)) {
    // 只剩一手牌，直接出完（原作：CheckPlayPoker(全部牌) 通过则全出）
    SPN = descending.slice();
  } else {
    if (lastHandNum === 0) {
      // 本轮第一手牌
      const split = splitPoker(descending.slice().reverse());
      if (split["111"].length > 0) {
        // 出三条/飞机，优先飞机
        if (split["111"][0] < 7 || (split["1"].length === 0 && split["11"].length === 0)) {
          if (split["11"].length > 0 && (split["11"][0] < 7 || split["1"].length === 0)) {
            for (let i = POKER_TYPES["11122"].maxL; i > 0; i--) {
              SPN = getPokerByType(descending.slice().reverse(), { type: "11122", num: 0, length: 5 * i });
              if (SPN.length > 0) break;
            }
          }
          if (SPN.length === 0 && split["1"].length > 0 && split["1"][0] < 15) {
            for (let i = POKER_TYPES["1112"].maxL; i > 0; i--) {
              SPN = getPokerByType(descending.slice().reverse(), { type: "1112", num: 0, length: 4 * i });
              if (SPN.length > 0) break;
            }
          }
          if (SPN.length === 0) {
            for (let i = POKER_TYPES["111"].maxL; i > 0; i--) {
              SPN = getPokerByType(descending.slice().reverse(), { type: "111", num: 0, length: 3 * i });
              if (SPN.length > 0) break;
            }
          }
        }
      }
      if (SPN.length === 0) {
        const nn = [];
        for (let x = 1; x <= 3; x++) {
          if (hands[x].length === 1 || hands[x].length === 2) {
            if (dealer === landlord) {
              if (dealer !== x) nn[hands[x].length] = true;
            } else {
              if (landlord === x) nn[hands[x].length] = true;
            }
          }
        }
        if ((split["11"].length > 0 && split["1"].length > 0 && (split["11"][0] < split["1"][0] || nn[1]))
          || (split["11"].length > 0 && split["1"].length === 0)) {
          // 出连对
          for (let i = POKER_TYPES["11"].maxL; i > 2; i--) {
            SPN = getPokerByType(descending.slice().reverse(), { type: "11", num: 0, length: 2 * i });
            if (SPN.length > 0) break;
          }
          if (SPN.length === 0) SPN = getPokerByType(descending.slice().reverse(), { type: "11", num: 0, length: 2 });
        } else {
          if (split["1"].length > 0) SPN = [split["1"][0]];    // 出单牌
        }
      }
      if (SPN.length === 0) SPN = getPokerByType(descending.slice().reverse(), { type: "1111", num: 0, length: 4 }); // 炸弹
      if (SPN.length === 0) SPN = getPokerByType(descending.slice().reverse(), { type: "12", num: 0, length: 2 });   // 王炸
    } else {
      if (lastHandType.type !== "12") {
        if (landlord === dealer || lastHandNum === landlord) {
          // AI 是地主，或压地主的牌
          SPN = getPokerByType(descending.slice().reverse(), lastHandType);
          if (SPN.length === 0 && lastHandType.type !== "1111") {
            SPN = getPokerByType(descending.slice().reverse(), { type: "1111", num: 0, length: 4 });
          }
          if (SPN.length === 0) SPN = getPokerByType(descending.slice().reverse(), { type: "12", num: 0, length: 2 });
        } else if (hands[lastHandNum].length > 5) {
          // 接同伴的牌：只在中小牌时帮忙
          if ((lastHandType.type === "1" && lastHandType.length === 1)
            || (lastHandType.type === "11" && lastHandType.length === 2)) {
            SPN = getPokerByType(descending.slice().reverse(), lastHandType);
            if (SPN.length > 0 && SPN[0] > 10) SPN = [];
          }
        }
      }
    }
  }
  return SPN;   // 升序牌号数组；空数组 = 过
}
