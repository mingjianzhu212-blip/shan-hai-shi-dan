// 《山海食单》第一卷 · 青丘山 —— 游戏数据与战斗逻辑。
// 所有给定数值逐字照用户设定文档：生命、体力、牌、敌人、菜肴、奇遇后果一律不改。
// 文档未给定的运转数值（战斗贝币奖励、商店售价、初始贝币）集中在本文件顶部标注为「原型调校值」。

// ---------- 调校值（设定文档未给定，或第三步平衡调校后定版；最终值写在游戏内「食单手札」里） ----------
// 第三步定版（2026-12-03）：经多局实机＋模拟调校——Boss 强度、篝火收益、战斗奖励、商店价格均按
// 「裸打不稳赢也不必输、做菜买牌备战后胜率明显提升」的目标收口，详见手札末尾的交付说明。
export const TUNING = {
  startCoins: 30, // 开局贝币
  battleCoins: [16, 24] as const, // 普通战斗胜利贝币奖励区间（原 12–20）
  eliteCoins: [32, 42] as const, // 精英战斗胜利贝币奖励区间（原 25–35）
  bossCoins: 60, // Boss 胜利贝币奖励
  campfireHeal: 14, // 篝火歇脚回复生命（原 10；木柴另 +5 不变）
  shopCardPrices: { attack: 40, block: 35, draw: 45, heavy: 55 }, // 商店固定牌价（原 45/40/50/60）
  shopIngredientPrice: 20, // 商店食材单价（原 25；精卫羽 30、旋龟甲 35，见 SHOP_STOCK）
};

// ---------- 基础类型 ----------
export type IngredientId =
  | "wenyaoyu" | "gudiao" | "jingweiyu" | "baoxiaozhua" | "jiuweirong" | "shanjun" | "xuanguijia"
  | "lurong" | "pantao"
  | "huoyaoyu" | "yandangsun";
export type DishId =
  | "yukuai" | "zhirou" | "yutang" | "zhuabao" | "ronggeng" | "jiatang"
  | "junqing" | "mizhi" | "yujiu" | "pinpan" | "baiwei" | "jiuweiyan"
  | "lurongtang" | "pantaogeng" | "dunlurou" | "shanzhen" | "pantaoyan" | "quanshouyan"
  | "huoyaoyutang" | "sunpian" | "suntang" | "yandangyan";
export type CardId =
  | "zhan" | "pian" | "dianshao" | "changwei" | "menghuo"
  | "duo" | "kuaidao" | "cuan" | "men" | "diaotang" | "shiwei" | "jiachai" | "sayan"
  | "gouqian" | "baochao" | "wenhuo" | "daogong" | "huohou" | "shangcai" | "shouzhi"
  | "dun" | "jian" | "zheng" | "yan" | "lu" | "zha" | "liangban" | "hongshao"
  | "qingzheng" | "tieban" | "shaguo" | "zhanliao" | "dahuo" | "xiaohuo" | "shicai";
export type EnemyId =
  | "wenyaoyu" | "gudiao" | "baoxiao" | "xuangui" | "jiuweihu"
  | "shanjunjing" | "chiyu" | "baiyuan" | "shanxiao" | "zhuyan" | "zhuyanE" | "baiyuanwang"
  | "bailu" | "shanmao" | "qingshe" | "shihou" | "bailuwang"
  | "huoya" | "chihu" | "shanzhu" | "shixiangui" | "bifang";

export interface IngredientDef {
  id: IngredientId;
  name: string;
  blurb: string;
}
export const INGREDIENTS: Record<IngredientId, IngredientDef> = {
  wenyaoyu: { id: "wenyaoyu", name: "文鳐鱼", blurb: "会飞的鱼，肉质鲜甜。" },
  gudiao: { id: "gudiao", name: "蛊雕肉", blurb: "油脂丰润，最宜炙烤。" },
  jingweiyu: { id: "jingweiyu", name: "精卫羽", blurb: "花纹斑斓，入汤清香。" },
  baoxiaozhua: { id: "baoxiaozhua", name: "狍鸮爪", blurb: "坚硬的爪子，煲汤是一绝。" },
  jiuweirong: { id: "jiuweirong", name: "九尾绒", blurb: "九尾狐的绒毛，传说中的食材。" },
  shanjun: { id: "shanjun", name: "山菌", blurb: "雨后山菌，鲜得掉眉毛。" },
  xuanguijia: { id: "xuanguijia", name: "旋龟甲", blurb: "精英异兽的甲壳，久炖出胶。" },
  lurong: { id: "lurong", name: "鹿茸", blurb: "白鹿角上的嫩茸，大补元气。" },
  pantao: { id: "pantao", name: "蟠桃", blurb: "传说中的仙桃，香甜多汁，稀罕得很。" },
  huoyaoyu: { id: "huoyaoyu", name: "火鸦羽", blurb: "火鸦尾上带火星的羽毛，入汤辛香。" },
  yandangsun: { id: "yandangsun", name: "雁荡笋", blurb: "雁荡山雨后春笋，脆嫩清甜。" },
};
export const INGREDIENT_ORDER: IngredientId[] = [
  "wenyaoyu", "gudiao", "jingweiyu", "baoxiaozhua", "jiuweirong", "shanjun", "xuanguijia",
  "lurong", "pantao", "huoyaoyu", "yandangsun",
];
export function randomIngredient(): IngredientId {
  return INGREDIENT_ORDER[Math.floor(Math.random() * INGREDIENT_ORDER.length)]!;
}

/** 菜的数值效果（结构化，供战斗结算；effect 是给人看的文案） */
export interface DishFx {
  heal?: number;
  block?: number;
  atk?: number; // 本回合攻击 +
  draw?: number;
  drawNext?: number; // 下回合抽牌 +
  energyNext?: number; // 下回合体力 +
}
export interface DishDef {
  id: DishId;
  name: string;
  /** 固定食材需求（百味羹用 anyCount 表示「任意 N 种不同食材」） */
  needs: Partial<Record<IngredientId, number>>;
  anyCount?: number;
  effect: string;
  fx: DishFx;
}
export const DISHES: Record<DishId, DishDef> = {
  yukuai: { id: "yukuai", name: "文鳐鱼脍", needs: { wenyaoyu: 1 }, effect: "回 8 点生命，抽 1 张牌", fx: { heal: 8, draw: 1 } },
  zhirou: { id: "zhirou", name: "蛊雕炙肉", needs: { gudiao: 1 }, effect: "本回合攻击 +4", fx: { atk: 4 } },
  yutang: { id: "yutang", name: "精卫羽汤", needs: { jingweiyu: 1 }, effect: "得 8 点格挡，下回合 +1 体力", fx: { block: 8, energyNext: 1 } },
  zhuabao: { id: "zhuabao", name: "狍鸮爪煲", needs: { baoxiaozhua: 1 }, effect: "得 10 点格挡，下回合抽 1 张牌", fx: { block: 10, drawNext: 1 } },
  ronggeng: { id: "ronggeng", name: "九尾绒羹", needs: { jiuweirong: 1 }, effect: "回 12 点生命", fx: { heal: 12 } },
  jiatang: { id: "jiatang", name: "旋龟甲汤", needs: { xuanguijia: 1 }, effect: "得 12 点格挡", fx: { block: 12 } },
  junqing: { id: "junqing", name: "山菌清汤", needs: { shanjun: 1 }, effect: "抽 2 张牌", fx: { draw: 2 } },
  mizhi: { id: "mizhi", name: "蜜汁烤肉", needs: { gudiao: 1, wenyaoyu: 1 }, effect: "本回合攻击 +6", fx: { atk: 6 } },
  yujiu: { id: "yujiu", name: "精卫羽酒", needs: { jingweiyu: 1 }, effect: "下回合 +2 体力", fx: { energyNext: 2 } },
  pinpan: { id: "pinpan", name: "鱼脍拼盘", needs: { wenyaoyu: 2 }, effect: "回 10 点生命，抽 2 张牌", fx: { heal: 10, draw: 2 } },
  baiwei: { id: "baiwei", name: "百味羹", needs: {}, anyCount: 3, effect: "回 5 点生命、得 5 点格挡、本回合攻击 +2", fx: { heal: 5, block: 5, atk: 2 } },
  jiuweiyan: { id: "jiuweiyan", name: "九尾宴", needs: { jiuweirong: 1, jingweiyu: 1, gudiao: 1 }, effect: "回 15 点生命、得 10 点格挡、本回合攻击 +6", fx: { heal: 15, block: 10, atk: 6 } },
  // —— 内容加厚轮新增 6 道（鹿茸、蟠桃两样新食材入菜） ——
  lurongtang: { id: "lurongtang", name: "鹿茸炖汤", needs: { lurong: 1 }, effect: "回 10 点生命，得 5 点格挡", fx: { heal: 10, block: 5 } },
  pantaogeng: { id: "pantaogeng", name: "蟠桃羹", needs: { pantao: 1 }, effect: "回 8 点生命，下回合 +1 体力", fx: { heal: 8, energyNext: 1 } },
  dunlurou: { id: "dunlurou", name: "炖鹿肉", needs: { lurong: 1, gudiao: 1 }, effect: "本回合攻击 +5，得 5 点格挡", fx: { atk: 5, block: 5 } },
  shanzhen: { id: "shanzhen", name: "山珍拼盘", needs: { shanjun: 1, lurong: 1 }, effect: "抽 2 张牌，回 5 点生命", fx: { draw: 2, heal: 5 } },
  pantaoyan: { id: "pantaoyan", name: "蟠桃宴", needs: { pantao: 1, jiuweirong: 1, jingweiyu: 1 }, effect: "回 12 点生命、得 8 点格挡、抽 2 张牌", fx: { heal: 12, block: 8, draw: 2 } },
  quanshouyan: { id: "quanshouyan", name: "全兽宴", needs: { gudiao: 1, baoxiaozhua: 1, wenyaoyu: 1 }, effect: "本回合攻击 +8", fx: { atk: 8 } },
  // —— 冲线轮（第二卷）新增 4 道（火鸦羽、雁荡笋两样新食材入菜） ——
  huoyaoyutang: { id: "huoyaoyutang", name: "火鸦羽汤", needs: { huoyaoyu: 1 }, effect: "得 8 点格挡，下回合 +1 体力", fx: { block: 8, energyNext: 1 } },
  sunpian: { id: "sunpian", name: "笋片炒肉", needs: { yandangsun: 1, gudiao: 1 }, effect: "本回合攻击 +4，抽 1 张牌", fx: { atk: 4, draw: 1 } },
  suntang: { id: "suntang", name: "笋汤", needs: { yandangsun: 1 }, effect: "抽 2 张牌", fx: { draw: 2 } },
  yandangyan: { id: "yandangyan", name: "雁荡全席", needs: { huoyaoyu: 1, yandangsun: 1, jiuweirong: 1 }, effect: "回 12 点生命、得 8 点格挡、本回合攻击 +4", fx: { heal: 12, block: 8, atk: 4 } },
};
export const DISH_ORDER: DishId[] = [
  "yukuai", "zhirou", "yutang", "zhuabao", "ronggeng", "jiatang",
  "junqing", "mizhi", "yujiu", "pinpan", "baiwei", "jiuweiyan",
  "lurongtang", "pantaogeng", "dunlurou", "shanzhen", "pantaoyan", "quanshouyan",
  "huoyaoyutang", "sunpian", "suntang", "yandangyan",
];
export const MAX_DISHES = 4;

/** 检查食材是否够做这道菜；够则返回要消耗的食材清单（百味羹取消耗最少的 3 种） */
export function dishCost(
  have: Record<IngredientId, number>,
  dish: DishDef,
): Partial<Record<IngredientId, number>> | null {
  if (dish.anyCount) {
    const owned = INGREDIENT_ORDER.filter((i) => have[i] > 0);
    if (owned.length < dish.anyCount) return null;
    const sorted = [...owned].sort((a, b) => have[a] - have[b]);
    const cost: Partial<Record<IngredientId, number>> = {};
    for (const id of sorted.slice(0, dish.anyCount)) cost[id] = 1;
    return cost;
  }
  for (const [id, n] of Object.entries(dish.needs) as [IngredientId, number][]) {
    if (have[id] < n) return null;
  }
  return { ...dish.needs };
}
export function dishNeedsText(dish: DishDef): string {
  if (dish.anyCount) return `任意 ${dish.anyCount} 种不同食材各 ×1`;
  return (Object.entries(dish.needs) as [IngredientId, number][])
    .map(([id, n]) => `${INGREDIENTS[id].name} ×${n}`)
    .join("＋");
}

export interface CardDef {
  id: CardId;
  name: string;
  cost: number;
  kind: "attack" | "block" | "draw" | "skill";
  /** 主数值：攻击=每段伤害，格挡=格挡量，过牌=抽牌数，技能=主效果量（撒盐=减攻量） */
  value: number;
  hits?: number; // 攻击段数（快刀 2 段）
  draw?: number; // 额外抽牌（汆、吊汤）
  block?: number; // 额外格挡（上菜）
  heal?: number; // 回复生命（文火）
  atkBuff?: number; // 本回合攻击 +（刀工）
  energyNext?: number; // 下回合体力 +（加柴）
  weakenTurns?: number; // 削弱持续回合（撒盐）
  blockNextTurn?: number; // 下回合开始时再得格挡（勾芡）
  discardCost?: boolean; // 出牌后须弃 1 张手牌（爆炒）
  executeBelowHalf?: number; // 敌人生命低于一半时改用此伤害（收汁）
  dishBonusDamage?: number; // 持有任意一道菜时改用此伤害（煎）
  healIfEnemyBelowHalf?: number; // 敌人生命低于一半时回复此生命（清蒸）
  strongerIfAttacked?: number; // 本回合已打出过攻击牌时改用此伤害（大火收汁）
  drawNextTurn?: number; // 下回合额外抽牌（卤）
  drawThenDiscard?: number; // 抽牌后须弃 N 张手牌（试菜）
  text: string;
}
export const CARDS: Record<CardId, CardDef> = {
  zhan: { id: "zhan", name: "斩", cost: 1, kind: "attack", value: 6, text: "造成 6 点伤害" },
  pian: { id: "pian", name: "片", cost: 1, kind: "attack", value: 4, text: "造成 4 点伤害" },
  dianshao: { id: "dianshao", name: "颠勺", cost: 1, kind: "block", value: 5, text: "获得 5 点格挡" },
  changwei: { id: "changwei", name: "尝味", cost: 1, kind: "draw", value: 1, text: "抽 1 张牌" },
  menghuo: { id: "menghuo", name: "猛火", cost: 2, kind: "attack", value: 8, text: "造成 8 点伤害" },
  // —— 第二步新增 15 张（进奖励牌池与商店） ——
  duo: { id: "duo", name: "剁", cost: 2, kind: "attack", value: 9, text: "造成 9 点伤害" },
  kuaidao: { id: "kuaidao", name: "快刀", cost: 1, kind: "attack", value: 3, hits: 2, text: "造成 3 点伤害，两次" },
  cuan: { id: "cuan", name: "汆", cost: 1, kind: "attack", value: 5, draw: 1, text: "造成 5 点伤害，抽 1 张牌" },
  men: { id: "men", name: "焖", cost: 1, kind: "block", value: 8, text: "获得 8 点格挡" },
  diaotang: { id: "diaotang", name: "吊汤", cost: 1, kind: "block", value: 4, draw: 1, text: "获得 4 点格挡，抽 1 张牌" },
  shiwei: { id: "shiwei", name: "试味", cost: 1, kind: "draw", value: 2, text: "抽 2 张牌" },
  jiachai: { id: "jiachai", name: "加柴", cost: 0, kind: "skill", value: 0, energyNext: 1, text: "下回合 +1 体力" },
  sayan: { id: "sayan", name: "撒盐", cost: 1, kind: "skill", value: 3, weakenTurns: 2, text: "敌人攻击 -3（多段伤害每段也 -3），持续两回合" },
  gouqian: { id: "gouqian", name: "勾芡", cost: 1, kind: "block", value: 6, blockNextTurn: 3, text: "获得 6 点格挡；下回合开始时再得 3 点格挡" },
  baochao: { id: "baochao", name: "爆炒", cost: 1, kind: "attack", value: 10, discardCost: true, text: "造成 10 点伤害，打出后弃 1 张手牌" },
  wenhuo: { id: "wenhuo", name: "文火", cost: 1, kind: "attack", value: 3, heal: 3, text: "造成 3 点伤害，回复 3 点生命" },
  daogong: { id: "daogong", name: "刀工", cost: 1, kind: "skill", value: 0, atkBuff: 2, text: "本回合所有攻击 +2" },
  huohou: { id: "huohou", name: "火候", cost: 3, kind: "attack", value: 12, text: "造成 12 点伤害" },
  shangcai: { id: "shangcai", name: "上菜", cost: 1, kind: "attack", value: 4, block: 3, text: "造成 4 点伤害，获得 3 点格挡" },
  shouzhi: { id: "shouzhi", name: "收汁", cost: 1, kind: "attack", value: 7, executeBelowHalf: 12, text: "造成 7 点伤害；若敌人生命低于一半，改为 12 点" },
  // —— 内容加厚轮新增 15 张（进奖励牌池与商店） ——
  dun: { id: "dun", name: "炖", cost: 1, kind: "attack", value: 4, block: 4, text: "造成 4 点伤害，获得 4 点格挡" },
  jian: { id: "jian", name: "煎", cost: 1, kind: "attack", value: 7, dishBonusDamage: 10, text: "造成 7 点伤害；若你带着菜，改为 10 点" },
  zheng: { id: "zheng", name: "蒸", cost: 1, kind: "block", value: 6, heal: 2, text: "获得 6 点格挡，回复 2 点生命" },
  yan: { id: "yan", name: "腌", cost: 1, kind: "skill", value: 2, weakenTurns: 3, text: "敌人攻击 -2（多段伤害每段也 -2），持续三回合" },
  lu: { id: "lu", name: "卤", cost: 1, kind: "attack", value: 6, drawNextTurn: 1, text: "造成 6 点伤害，下回合多抽 1 张牌" },
  zha: { id: "zha", name: "炸", cost: 2, kind: "attack", value: 5, hits: 2, text: "造成 5 点伤害，两次" },
  liangban: { id: "liangban", name: "凉拌", cost: 1, kind: "draw", value: 1, block: 3, text: "抽 1 张牌，获得 3 点格挡" },
  hongshao: { id: "hongshao", name: "红烧", cost: 3, kind: "attack", value: 13, text: "造成 13 点伤害" },
  qingzheng: { id: "qingzheng", name: "清蒸", cost: 1, kind: "attack", value: 8, healIfEnemyBelowHalf: 5, text: "造成 8 点伤害；若敌人生命低于一半，回复 5 点生命" },
  tieban: { id: "tieban", name: "铁板", cost: 1, kind: "block", value: 10, text: "获得 10 点格挡" },
  shaguo: { id: "shaguo", name: "砂锅", cost: 1, kind: "attack", value: 3, heal: 5, text: "造成 3 点伤害，回复 5 点生命" },
  zhanliao: { id: "zhanliao", name: "蘸料", cost: 1, kind: "skill", value: 0, atkBuff: 1, draw: 1, text: "本回合所有攻击 +1，抽 1 张牌" },
  dahuo: { id: "dahuo", name: "大火收汁", cost: 2, kind: "attack", value: 9, strongerIfAttacked: 13, text: "造成 9 点伤害；若本回合已打过一张攻击牌，改为 13 点" },
  xiaohuo: { id: "xiaohuo", name: "小火慢炖", cost: 1, kind: "block", value: 5, energyNext: 1, text: "获得 5 点格挡，下回合 +1 体力" },
  shicai: { id: "shicai", name: "试菜", cost: 1, kind: "draw", value: 2, drawThenDiscard: 1, text: "抽 2 张牌，然后弃 1 张手牌" },
};
/** 奖励牌池：第二步 15 张＋内容加厚轮 15 张，共 30 张，战斗胜利三选一与商店都从这里出 */
export const REWARD_POOL: CardId[] = [
  "duo", "kuaidao", "cuan", "men", "diaotang", "shiwei", "jiachai", "sayan",
  "gouqian", "baochao", "wenhuo", "daogong", "huohou", "shangcai", "shouzhi",
  "dun", "jian", "zheng", "yan", "lu", "zha", "liangban", "hongshao",
  "qingzheng", "tieban", "shaguo", "zhanliao", "dahuo", "xiaohuo", "shicai",
];
/** 从奖励牌池随机抽 n 张不重复的牌 */
export function drawRewardCards(n: number): CardId[] {
  return shuffle(REWARD_POOL).slice(0, n);
}
/** 起手牌组 10 张：斩×3、片×2、颠勺×2、尝味×2、猛火×1（保留为下方「快刀流」的原型说明，现已并入三选一） */
export const STARTER_DECK: CardId[] = [
  "zhan", "zhan", "zhan", "pian", "pian", "dianshao", "dianshao", "changwei", "changwei", "menghuo",
];

/** 开局牌组三选一（冲线轮）：开始进山时选一套 10 张起手牌，选完本局锁定 */
export type DeckStyleId = "kuaidao" | "wenshou" | "menghuo";
export interface DeckStyleDef {
  id: DeckStyleId;
  name: string;
  desc: string;
  cards: CardId[];
}
export const DECK_STYLES: DeckStyleDef[] = [
  {
    id: "kuaidao",
    name: "快刀流",
    desc: "斩×4、片×3、快刀×1、颠勺×2——刀快手勤，抢攻为主。",
    cards: ["zhan", "zhan", "zhan", "zhan", "pian", "pian", "pian", "kuaidao", "dianshao", "dianshao"],
  },
  {
    id: "wenshou",
    name: "稳守流",
    desc: "颠勺×4、焖×2、尝味×2、斩×2——格挡厚、过牌稳，先站住再说。",
    cards: ["dianshao", "dianshao", "dianshao", "dianshao", "men", "men", "changwei", "changwei", "zhan", "zhan"],
  },
  {
    id: "menghuo",
    name: "猛火流",
    desc: "猛火×2、爆炒×1、斩×3、片×2、加柴×2——火力全开，爆发压人。",
    cards: ["menghuo", "menghuo", "baochao", "zhan", "zhan", "zhan", "pian", "pian", "jiachai", "jiachai"],
  },
];

/** 厨具遗物三选一（冲线轮）：开局只能带一件进山，整局生效 */
export type RelicId = "paoding" | "dashao" | "wenhuo";
export interface RelicDef {
  id: RelicId;
  name: string;
  item: string;
  desc: string;
}
export const RELICS: Record<RelicId, RelicDef> = {
  paoding: { id: "paoding", name: "庖丁", item: "菜刀", desc: "所有攻击 +2。刀是厨子的胆，出手先快三分。" },
  dashao: { id: "dashao", name: "大勺", item: "铁锅", desc: "每场战斗开始得 5 点格挡。锅盖一扣，先护住自己。" },
  wenhuo: { id: "wenhuo", name: "文火", item: "砂锅", desc: "每回合回 2 点生命。汤在锅里温着，人也跟着缓过来。" },
};
export const RELIC_ORDER: RelicId[] = ["paoding", "dashao", "wenhuo"];

export const MAX_HP = 40;
export const HAND_SIZE = 5;
export const BASE_ENERGY = 3;

// ---------- 敌人 ----------
export type IntentKind = "attack" | "charge" | "debuff" | "multi" | "charm" | "steal" | "roar" | "heal";
export interface Intent {
  kind: IntentKind;
  label: string;
  damage?: number; // 单次伤害（未含任何加成）
  hits?: number;
  steal?: number; // 偷取贝币数（白猿系、石猴）
  drawCut?: number; // 使玩家下回合抽牌 -N（山菌精孢子）
  handCut?: number; // 使玩家下回合手牌上限 -N（山魈吼叫）
  poison?: boolean; // 给玩家上毒：回合开始掉 3 血，持续两回合（青蛇）
  healSelf?: number; // 敌人回复自身生命（白鹿王）
}
export interface EnemyDef {
  id: EnemyId;
  name: string;
  title: string;
  maxHp: number;
  startBlock: number;
  dropIngredient: IngredientId;
  dropCount: number;
  kind: "normal" | "elite" | "boss";
  intro: string;
}
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  wenyaoyu: {
    id: "wenyaoyu", name: "文鳐鱼", title: "溪涧飞鱼", maxHp: 16, startBlock: 0,
    dropIngredient: "wenyaoyu", dropCount: 1, kind: "normal",
    intro: "一条长着翅膀的鱼从溪里跃出，冲着你的锅就来了！",
  },
  gudiao: {
    id: "gudiao", name: "蛊雕", title: "林间凶禽", maxHp: 22, startBlock: 0,
    dropIngredient: "gudiao", dropCount: 1, kind: "normal",
    intro: "婴孩啼哭般的叫声从林子里传来——蛊雕盯上了你的干粮袋。",
  },
  baoxiao: {
    id: "baoxiao", name: "狍鸮", title: "羊身虎面", maxHp: 18, startBlock: 0,
    dropIngredient: "baoxiaozhua", dropCount: 1, kind: "normal",
    intro: "羊身虎面的狍鸮拦住山路，爪子上还沾着油光。",
  },
  shanjunjing: {
    id: "shanjunjing", name: "山菌精", title: "孢子小妖", maxHp: 12, startBlock: 0,
    dropIngredient: "shanjun", dropCount: 1, kind: "normal",
    intro: "一朵会走路的大蘑菇从草丛里探出头，菌盖上孢子簌簌往下掉。",
  },
  chiyu: {
    id: "chiyu", name: "赤鱬", title: "人面红鱼", maxHp: 20, startBlock: 0,
    dropIngredient: "wenyaoyu", dropCount: 1, kind: "normal",
    intro: "溪水里浮起一张人脸——是赤鱬！它的尾巴像扇子一样拍打着水面。",
  },
  baiyuan: {
    id: "baiyuan", name: "白猿", title: "林间窃贼", maxHp: 24, startBlock: 0,
    dropIngredient: "shanjun", dropCount: 1, kind: "normal",
    intro: "白猿蹲在枝头冲你挤眉弄眼，眼睛却一直盯着你的钱袋。",
  },
  shanxiao: {
    id: "shanxiao", name: "山魈", title: "独脚山怪", maxHp: 26, startBlock: 0,
    dropIngredient: "baoxiaozhua", dropCount: 1, kind: "normal",
    intro: "独脚的山魈蹦跳着拦路，扯开嗓子就是一声怪吼。",
  },
  zhuyan: {
    id: "zhuyan", name: "朱厌", title: "白头红脚", maxHp: 30, startBlock: 0,
    dropIngredient: "gudiao", dropCount: 1, kind: "normal",
    intro: "白头红脚的朱厌捶着胸口走来，拳头有砂锅大——这一拳不好接。",
  },
  xuangui: {
    id: "xuangui", name: "旋龟", title: "精英 · 磐石老龟", maxHp: 38, startBlock: 6,
    dropIngredient: "baoxiaozhua", dropCount: 2, kind: "elite",
    intro: "山道被一座小山堵住了——不，是一只旋龟。它的壳，是上好的汤锅料。",
  },
  zhuyanE: {
    id: "zhuyanE", name: "精英·朱厌", title: "精英 · 拳镇山道", maxHp: 44, startBlock: 0,
    dropIngredient: "xuanguijia", dropCount: 1, kind: "elite",
    intro: "比寻常朱厌大出一圈的精英朱厌堵在道口，红脚把石板踩出了裂纹。",
  },
  baiyuanwang: {
    id: "baiyuanwang", name: "精英·白猿王", title: "精英 · 猿王", maxHp: 40, startBlock: 0,
    dropIngredient: "xuanguijia", dropCount: 1, kind: "elite",
    intro: "白猿王头顶一撮金毛，怀里抱着一堆果子，笑得见牙不见眼——手可一点不慢。",
  },
  bailuwang: {
    id: "bailuwang", name: "精英·白鹿王", title: "精英 · 鹿王", maxHp: 42, startBlock: 0,
    dropIngredient: "lurong", dropCount: 2, kind: "elite",
    intro: "鹿角如冠的白鹿王踱出林子，角上还挂着晨露——它这一顶，不好接。",
  },
  bailu: {
    id: "bailu", name: "白鹿", title: "林间灵鹿", maxHp: 20, startBlock: 0,
    dropIngredient: "lurong", dropCount: 1, kind: "normal",
    intro: "一只通体雪白的鹿从雾里走出来，角上的嫩茸还带着绒光——它低下头，角尖对准了你。",
  },
  shanmao: {
    id: "shanmao", name: "山猫", title: "山野灵猫", maxHp: 12, startBlock: 0,
    dropIngredient: "gudiao", dropCount: 1, kind: "normal",
    intro: "草丛里窜出一只山猫，耳朵尖上两撮黑毛，爪子在石头上磨得锃亮。",
  },
  qingshe: {
    id: "qingshe", name: "青蛇", title: "碧鳞毒蛇", maxHp: 18, startBlock: 0,
    dropIngredient: "wenyaoyu", dropCount: 1, kind: "normal",
    intro: "一条青蛇盘在路中间的石头上，信子嘶嘶地吐着——它的牙，有毒。",
  },
  shihou: {
    id: "shihou", name: "石猴", title: "石皮野猴", maxHp: 26, startBlock: 0,
    dropIngredient: "shanjun", dropCount: 1, kind: "normal",
    intro: "一只浑身石皮的猴子蹲在崖边，手里掂着块石头，眼睛还直往你钱袋上瞟。",
  },
  jiuweihu: {
    id: "jiuweihu", name: "九尾狐·白面", title: "Boss · 青丘之主", maxHp: 45, startBlock: 0,
    dropIngredient: "jiuweirong", dropCount: 1, kind: "boss",
    intro: "九条尾巴在月光里展开。白面含笑：「厨子，食单残页在我这儿——赢了我，才配看。」",
  },
  // —— 冲线轮（第二卷 · 雁荡山）新增敌人 ——
  huoya: {
    id: "huoya", name: "火鸦", title: "带火的鸦", maxHp: 8, startBlock: 0,
    dropIngredient: "huoyaoyu", dropCount: 1, kind: "normal",
    intro: "一只尾巴上带着火星的鸦从枫林里扑出来，冲着你的背篓就啄！",
  },
  chihu: {
    id: "chihu", name: "赤狐", title: "红毛狐狸", maxHp: 16, startBlock: 0,
    dropIngredient: "gudiao", dropCount: 1, kind: "normal",
    intro: "一团火红从草丛里窜出来——赤狐绕着你打转，眼睛盯着你的干粮袋。",
  },
  shanzhu: {
    id: "shanzhu", name: "山猪", title: "横冲直撞", maxHp: 24, startBlock: 0,
    dropIngredient: "gudiao", dropCount: 1, kind: "normal",
    intro: "灌木丛哗啦一响，一头鬃毛倒竖的山猪低着头冲了出来，獠牙闪着光！",
  },
  shixiangui: {
    id: "shixiangui", name: "石像鬼", title: "石皮石心", maxHp: 28, startBlock: 0,
    dropIngredient: "xuanguijia", dropCount: 1, kind: "normal",
    intro: "路边的石像忽然睁开一双黄眼睛，抖落一身灰，抡起石拳——它活了！",
  },
  bifang: {
    id: "bifang", name: "毕方·赤羽", title: "Boss · 雁荡之主", maxHp: 45, startBlock: 0,
    dropIngredient: "huoyaoyu", dropCount: 1, kind: "boss",
    intro: "绝顶的火枫林里，一只独脚的赤羽神鸟单足而立。赤羽展开翅膀：「厨子，雁荡山的残页，烧着了才拿得走——接火吧。」",
  },
};
/** 普通战斗敌人池（节点 1/2/4 随机抽取） */
export const NORMAL_POOL: EnemyId[] = [
  "wenyaoyu", "gudiao", "baoxiao", "shanjunjing", "chiyu", "baiyuan", "shanxiao", "zhuyan",
  "bailu", "shanmao", "qingshe", "shihou",
];
/** 精英敌人池（节点 7 随机抽取） */
export const ELITE_POOL: EnemyId[] = ["xuangui", "zhuyanE", "baiyuanwang", "bailuwang"];
/** 第二卷普通战斗敌人池：第一卷的老面孔 8 种＋雁荡山新敌人 4 种，同档混抽 */
export const NORMAL_POOL_V2: EnemyId[] = [
  "wenyaoyu", "gudiao", "baoxiao", "shanjunjing", "baiyuan", "shanxiao", "zhuyan", "bailu",
  "huoya", "chihu", "shanzhu", "shixiangui",
];
/** 每场战斗的掉落池：胜利后从池中出 3 种食材，任选 1 种带走（数量 = 该敌人 dropCount） */
export const DROP_POOLS: Record<EnemyId, IngredientId[]> = {
  wenyaoyu: ["wenyaoyu", "shanjun", "jingweiyu"],
  gudiao: ["gudiao", "shanjun", "wenyaoyu"],
  baoxiao: ["baoxiaozhua", "gudiao", "shanjun"],
  shanjunjing: ["shanjun", "wenyaoyu", "gudiao"],
  chiyu: ["wenyaoyu", "jingweiyu", "shanjun"],
  baiyuan: ["shanjun", "baoxiaozhua", "wenyaoyu"],
  shanxiao: ["baoxiaozhua", "shanjun", "gudiao"],
  zhuyan: ["gudiao", "baoxiaozhua", "shanjun"],
  xuangui: ["baoxiaozhua", "xuanguijia", "shanjun"],
  zhuyanE: ["gudiao", "baoxiaozhua", "xuanguijia"],
  baiyuanwang: ["shanjun", "baoxiaozhua", "xuanguijia"],
  bailu: ["lurong", "shanjun", "wenyaoyu"],
  shanmao: ["gudiao", "shanjun", "baoxiaozhua"],
  qingshe: ["wenyaoyu", "jingweiyu", "shanjun"],
  shihou: ["shanjun", "baoxiaozhua", "gudiao"],
  bailuwang: ["lurong", "xuanguijia", "shanjun"],
  jiuweihu: ["jiuweirong", "jingweiyu", "gudiao"],
  huoya: ["huoyaoyu", "shanjun", "wenyaoyu"],
  chihu: ["gudiao", "huoyaoyu", "shanjun"],
  shanzhu: ["gudiao", "shanjun", "baoxiaozhua"],
  shixiangui: ["xuanguijia", "shanjun", "gudiao"],
  bifang: ["huoyaoyu", "jiuweirong", "jingweiyu"],
};
/** 精英战胜利后的额外稀有食材池：再选 1 个带走 */
export const RARE_POOL: IngredientId[] = ["jiuweirong", "xuanguijia"];
export function randomEnemy(pool: EnemyId[]): EnemyId {
  return pool[Math.floor(Math.random() * pool.length)]!;
}

/** 敌人意图机：按回合数与内部状态决定下一步行动。返回 [意图, 新状态] */
export function nextIntent(enemyId: EnemyId, state: string): [Intent, string] {
  switch (enemyId) {
    case "wenyaoyu": {
      // 咬 5；偶尔跃起蓄势，下回合咬 8
      if (state === "leap") return [{ kind: "attack", label: "重咬 8", damage: 8 }, "calm"];
      if (state === "calm" && Math.random() < 0.4) return [{ kind: "charge", label: "跃起蓄势：下回合重咬 8" }, "leap"];
      return [{ kind: "attack", label: "咬 5", damage: 5 }, "calm"];
    }
    case "gudiao": {
      // 啄 6；蓄力一回合后重击 10
      if (state === "charged") return [{ kind: "attack", label: "重击 10", damage: 10 }, "calm"];
      if (state === "calm" && Math.random() < 0.45) return [{ kind: "charge", label: "蓄力：下回合重击 10" }, "charged"];
      return [{ kind: "attack", label: "啄 6", damage: 6 }, "calm"];
    }
    case "baoxiao": {
      // 抓 5，并上 1 层油腻
      return [{ kind: "debuff", label: "油爪抓 5 · 油腻", damage: 5 }, "calm"];
    }
    case "shanjunjing": {
      // 孢子：打 4，并使玩家下回合抽牌 -1
      return [{ kind: "debuff", label: "孢子 4 · 下回合抽牌 -1", damage: 4, drawCut: 1 }, "calm"];
    }
    case "chiyu": {
      return [{ kind: "attack", label: "尾击 7", damage: 7 }, "calm"];
    }
    case "baiyuan": {
      // 掷果 6 与偷取 5 贝币交替
      if (state === "steal") return [{ kind: "steal", label: "偷取：偷 5 贝币", steal: 5 }, "throw"];
      return [{ kind: "attack", label: "掷果 6", damage: 6 }, "steal"];
    }
    case "shanxiao": {
      // 吼叫（下回合手牌 -1）与爪击 7 交替
      if (state === "claw") return [{ kind: "attack", label: "爪击 7", damage: 7 }, "roar"];
      return [{ kind: "roar", label: "吼叫：下回合手牌 -1", handCut: 1 }, "claw"];
    }
    case "zhuyan": {
      // 重拳 9；蓄力一回合后重拳 13
      if (state === "charged") return [{ kind: "attack", label: "蓄力重拳 13", damage: 13 }, "calm"];
      if (state === "calm" && Math.random() < 0.4) return [{ kind: "charge", label: "蓄力：下回合重拳 13" }, "charged"];
      return [{ kind: "attack", label: "重拳 9", damage: 9 }, "calm"];
    }
    case "xuangui": {
      return [{ kind: "attack", label: "撞 7", damage: 7 }, "calm"];
    }
    case "zhuyanE": {
      // 重拳 9；蓄力一回合后 14
      if (state === "charged") return [{ kind: "attack", label: "蓄力重拳 14", damage: 14 }, "calm"];
      if (state === "calm" && Math.random() < 0.4) return [{ kind: "charge", label: "蓄力" }, "charged"];
      return [{ kind: "attack", label: "重拳 9", damage: 9 }, "calm"];
    }
    case "baiyuanwang": {
      // 掷果 6 与偷 10 贝币交替
      if (state === "steal") return [{ kind: "steal", label: "偷取：偷 10 贝币", steal: 10 }, "throw"];
      return [{ kind: "attack", label: "掷果 6", damage: 6 }, "steal"];
    }
    case "bailu": {
      // 角顶 5
      return [{ kind: "attack", label: "角顶 5", damage: 5 }, "calm"];
    }
    case "shanmao": {
      // 爪击 4；偶尔连抓两次 3+3
      if (state === "calm" && Math.random() < 0.35) return [{ kind: "multi", label: "连抓 3×2", damage: 3, hits: 2 }, "calm"];
      return [{ kind: "attack", label: "爪击 4", damage: 4 }, "calm"];
    }
    case "qingshe": {
      // 毒咬 4，并上 1 层中毒（回合开始掉 3 血，持续两回合）
      return [{ kind: "debuff", label: "毒咬 4 · 中毒", damage: 4, poison: true }, "calm"];
    }
    case "shihou": {
      // 掷石 6；偶尔偷 5 贝币
      if (state === "calm" && Math.random() < 0.3) return [{ kind: "steal", label: "偷取：偷 5 贝币", steal: 5 }, "calm"];
      return [{ kind: "attack", label: "掷石 6", damage: 6 }, "calm"];
    }
    case "bailuwang": {
      // 角顶 8；偶尔回 5 点生命
      if (state === "calm" && Math.random() < 0.3) return [{ kind: "heal", label: "舔伤：回 5 点生命", healSelf: 5 }, "calm"];
      return [{ kind: "attack", label: "角顶 8", damage: 8 }, "calm"];
    }
    case "jiuweihu": {
      // 三招轮换：魅惑 → 九尾连击 → 魅惑 → 连击…（以回合奇偶近似轮换，另有随机扰动）
      const turn = Number(state || "0");
      const next = String(turn + 1);
      if (turn % 3 === 1) return [{ kind: "multi", label: "九尾连击 4×3", damage: 4, hits: 3 }, next];
      if (turn % 3 === 0) return [{ kind: "charm", label: "魅惑：废一张手牌" }, next];
      return [{ kind: "multi", label: "九尾连击 4×3", damage: 4, hits: 3 }, next];
    }
    case "huoya": {
      // 啄 3
      return [{ kind: "attack", label: "啄 3", damage: 3 }, "calm"];
    }
    case "chihu": {
      // 抓 5
      return [{ kind: "attack", label: "抓 5", damage: 5 }, "calm"];
    }
    case "shanzhu": {
      // 冲撞 7；偶尔刨地蓄势，下回合冲撞 10
      if (state === "charged") return [{ kind: "attack", label: "蓄势冲撞 10", damage: 10 }, "calm"];
      if (state === "calm" && Math.random() < 0.35) return [{ kind: "charge", label: "刨地蓄势：下回合冲撞 10" }, "charged"];
      return [{ kind: "attack", label: "冲撞 7", damage: 7 }, "calm"];
    }
    case "shixiangui": {
      // 石拳 8；偶尔石化：打 8 并使玩家下回合少抽 1 张
      if (state === "calm" && Math.random() < 0.35)
        return [{ kind: "debuff", label: "石化凝视 8 · 下回合少抽 1 张", damage: 8, drawCut: 1 }, "calm"];
      return [{ kind: "attack", label: "石拳 8", damage: 8 }, "calm"];
    }
    case "bifang": {
      // 毕方·赤羽：火羽连击 6×2 为主，间或单发重啄 9；召唤火鸦与二阶段在战斗结算里处理
      const turn = Number(state || "0");
      const next = String(turn + 1);
      if (turn % 4 === 3) return [{ kind: "attack", label: "赤羽重啄 9", damage: 9 }, next];
      return [{ kind: "multi", label: "火羽连击 6×2", damage: 6, hits: 2 }, next];
    }
  }
}

// ---------- 地图 ----------
export type NodeKind = "start" | "battle" | "event" | "campfire" | "shop" | "elite" | "dream" | "boss";
export interface MapNode {
  index: number;
  kind: NodeKind;
  label: string;
  sub: string;
}
/** 路线（用户给定＋打磨轮托梦节点＋内容加厚轮两处新岔路）：山脚 →（战斗/奇遇）→（战斗/奇遇）→ 篝火 →（战斗/商店）→（商店/奇遇）→（篝火/奇遇）→ 精英 → 山神托梦 → Boss，共 5 处二选一 */
export const MAP_NODES: MapNode[] = [
  { index: 0, kind: "start", label: "山脚", sub: "青丘山下" },
  { index: 1, kind: "battle", label: "溪涧 / 林间", sub: "战斗或奇遇，二选一" },
  { index: 2, kind: "battle", label: "半山腰", sub: "战斗或奇遇，二选一" },
  { index: 3, kind: "campfire", label: "背风坡", sub: "篝火休整" },
  { index: 4, kind: "battle", label: "乱石涧", sub: "战斗或商店，二选一" },
  { index: 5, kind: "shop", label: "山间岔口", sub: "商店或奇遇，二选一" },
  { index: 6, kind: "campfire", label: "望月台", sub: "篝火或奇遇，二选一" },
  { index: 7, kind: "elite", label: "磐石道", sub: "精英守关" },
  { index: 8, kind: "dream", label: "山神托梦", sub: "梦里有话要交代" },
  { index: 9, kind: "boss", label: "青丘山顶", sub: "Boss · 九尾狐·白面" },
];
/** 普通战斗的兜底敌人（节点 1/2/4 实际从 NORMAL_POOL 随机抽取） */
export const BATTLE_POOL: Record<number, EnemyId> = { 1: "wenyaoyu", 2: "gudiao", 4: "baoxiao" };

/** 第二卷「雁荡山」路线（冲线轮）：结构同第一卷——山脚 → 岔路（战斗/奇遇）→ 战斗/奇遇 → 篝火 → 战斗/商店 → 商店/奇遇 → 篝火/奇遇 → 精英 → 山神托梦 → Boss */
export const MAP_NODES_V2: MapNode[] = [
  { index: 0, kind: "start", label: "山脚", sub: "雁荡山下" },
  { index: 1, kind: "battle", label: "灵峰 / 飞渡", sub: "战斗或奇遇，二选一" },
  { index: 2, kind: "battle", label: "枫林道", sub: "战斗或奇遇，二选一" },
  { index: 3, kind: "campfire", label: "听瀑台", sub: "篝火休整" },
  { index: 4, kind: "battle", label: "乱石坡", sub: "战斗或商店，二选一" },
  { index: 5, kind: "shop", label: "雁荡岔口", sub: "商店或奇遇，二选一" },
  { index: 6, kind: "campfire", label: "卧云坪", sub: "篝火或奇遇，二选一" },
  { index: 7, kind: "elite", label: "断崖道", sub: "精英守关" },
  { index: 8, kind: "dream", label: "山神托梦", sub: "梦里有话要交代" },
  { index: 9, kind: "boss", label: "雁荡绝顶", sub: "Boss · 毕方·赤羽" },
];

// ---------- 商店 ----------
export interface ShopItem {
  key: string;
  name: string;
  desc: string;
  price: number;
  kind: "card" | "ingredient";
  cardId?: CardId;
  ingredientId?: IngredientId;
}
export function shopStock(priceMul: number): ShopItem[] {
  const p = (base: number) => Math.round(base * priceMul);
  const poolCards = drawRewardCards(2);
  const cardPrice = (c: CardDef) => (c.kind === "attack" ? 45 : c.kind === "block" ? 40 : 35);
  return [
    { key: "c-zhan", name: "牌 · 斩", desc: "造成 6 点伤害（耗 1 体力）", price: p(TUNING.shopCardPrices.attack), kind: "card", cardId: "zhan" },
    { key: "c-dianshao", name: "牌 · 颠勺", desc: "获得 5 点格挡（耗 1 体力）", price: p(TUNING.shopCardPrices.block), kind: "card", cardId: "dianshao" },
    { key: "c-changwei", name: "牌 · 尝味", desc: "抽 1 张牌（耗 1 体力）", price: p(TUNING.shopCardPrices.draw), kind: "card", cardId: "changwei" },
    { key: "c-menghuo", name: "牌 · 猛火", desc: "造成 8 点伤害（耗 2 体力）", price: p(TUNING.shopCardPrices.heavy), kind: "card", cardId: "menghuo" },
    ...poolCards.map((cid, i) => {
      const c = CARDS[cid];
      return {
        key: `c-pool-${i}`,
        name: `牌 · ${c.name}`,
        desc: `${c.text}（耗 ${c.cost} 体力）`,
        price: p(cardPrice(c)),
        kind: "card" as const,
        cardId: cid,
      };
    }),
    { key: "i-wenyaoyu", name: "食材 · 文鳐鱼", desc: "做菜用：文鳐鱼脍、蜜汁烤肉、鱼脍拼盘、全兽宴", price: p(TUNING.shopIngredientPrice), kind: "ingredient", ingredientId: "wenyaoyu" },
    { key: "i-gudiao", name: "食材 · 蛊雕肉", desc: "做菜用：蛊雕炙肉、蜜汁烤肉、炖鹿肉、全兽宴、九尾宴", price: p(TUNING.shopIngredientPrice), kind: "ingredient", ingredientId: "gudiao" },
    { key: "i-jingweiyu", name: "食材 · 精卫羽", desc: "做菜用：精卫羽汤、精卫羽酒、蟠桃宴、九尾宴", price: p(30), kind: "ingredient", ingredientId: "jingweiyu" },
    { key: "i-shanjun", name: "食材 · 山菌", desc: "做菜用：山菌清汤、山珍拼盘", price: p(TUNING.shopIngredientPrice), kind: "ingredient", ingredientId: "shanjun" },
    { key: "i-xuanguijia", name: "食材 · 旋龟甲", desc: "做菜用：旋龟甲汤", price: p(35), kind: "ingredient", ingredientId: "xuanguijia" },
    { key: "i-pantao", name: "食材 · 蟠桃", desc: "稀有货：做菜用：蟠桃羹、蟠桃宴", price: p(40), kind: "ingredient", ingredientId: "pantao" },
    { key: "i-yandangsun", name: "食材 · 雁荡笋", desc: "雁荡山特产：做菜用：笋片炒肉、笋汤、雁荡全席", price: p(TUNING.shopIngredientPrice), kind: "ingredient", ingredientId: "yandangsun" },
    { key: "i-huoyaoyu", name: "食材 · 火鸦羽", desc: "做菜用：火鸦羽汤、雁荡全席", price: p(30), kind: "ingredient", ingredientId: "huoyaoyu" },
  ];
}

// ---------- 工具 ----------
export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]!;
    a[i] = a[j]!;
    a[j] = t;
  }
  return a;
}
export function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}
/** 猜拳（赌鬼奇遇）：石头/剪刀/布，返回胜负 */
export type RpsHand = "rock" | "scissors" | "paper";
export const RPS_LABEL: Record<RpsHand, string> = { rock: "✊ 石头", scissors: "✌ 剪刀", paper: "🖐 布" };
export function rpsJudge(a: RpsHand, b: RpsHand): "win" | "lose" | "draw" {
  if (a === b) return "draw";
  if (
    (a === "rock" && b === "scissors") ||
    (a === "scissors" && b === "paper") ||
    (a === "paper" && b === "rock")
  )
    return "win";
  return "lose";
}
export function rpsRandom(): RpsHand {
  const hands: RpsHand[] = ["rock", "scissors", "paper"];
  return hands[Math.floor(Math.random() * hands.length)]!;
}

/** 掷骰子比大小：玩家与山神各掷一颗，玩家点数大为赢，平局重掷——赢面恰为 50% */
export function diceDuel(): { player: number; god: number; win: boolean } {
  let player = randInt(1, 6);
  let god = randInt(1, 6);
  while (player === god) {
    player = randInt(1, 6);
    god = randInt(1, 6);
  }
  return { player, god, win: player > god };
}
