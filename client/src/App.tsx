import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Backpack,
BookOpen,
ChevronLeft,
Coins,
CookingPot,
Flame,
Heart,
LibraryBig,
Lock,
FastForward,
MapPin,
Moon,
Play,
RotateCcw,
Sparkles,
Star,
Store,
Swords,
Trophy,
Volume2,
VolumeX,
} from "lucide-react";
import { api } from "./api";
import { isMuted, setMuted, sfx } from "./sound";
import {
BASE_ENERGY,
CARDS,
DECK_STYLES,
DISHES,
DISH_ORDER,
DROP_POOLS,
ELITE_POOL,
ENEMIES,
HAND_SIZE,
INGREDIENTS,
INGREDIENT_ORDER,
MAP_NODES,
MAP_NODES_V2,
MAX_DISHES,
MAX_HP,
NORMAL_POOL,
NORMAL_POOL_V2,
RARE_POOL,
RELICS,
RELIC_ORDER,
REWARD_POOL,
RPS_LABEL,
TUNING,
diceDuel,
dishCost,
dishNeedsText,
drawRewardCards,
nextIntent,
randInt,
randomEnemy,
randomIngredient,
rpsJudge,
rpsRandom,
shopStock,
shuffle,
type CardId,
type DeckStyleId,
type DishId,
type EnemyId,
type IngredientId,
type Intent,
type RelicId,
type RpsHand,
type ShopItem,
} from "./game";
import imgWenyaoyu from "./assets/wenyaoyu.webp";
import imgGudiao from "./assets/gudiao.webp";
import imgBaoxiao from "./assets/baoxiao.webp";
import imgXuangui from "./assets/xuangui.webp";
import imgJiuweihu from "./assets/jiuweihu.webp";
import imgJingwei from "./assets/jingwei.webp";
import imgShanjunjing from "./assets/shanjunjing.webp";
import imgChiyu from "./assets/chiyu.webp";
import imgBaiyuan from "./assets/baiyuan.webp";
import imgShanxiao from "./assets/shanxiao.webp";
import imgZhuyan from "./assets/zhuyan.webp";
import imgBailu from "./assets/bailu.webp";
import imgShanmao from "./assets/shanmao.webp";
import imgQingshe from "./assets/qingshe.webp";
import imgShihou from "./assets/shihou.webp";
import imgBifang from "./assets/bifang.webp";
import imgHuoya from "./assets/huoya.webp";
import imgChihu from "./assets/chihu.webp";
import imgShanzhu from "./assets/shanzhu.webp";
import imgShixiangui from "./assets/shixiangui.webp";

const ENEMY_IMG: Record<EnemyId, string> = {
  wenyaoyu: imgWenyaoyu,
  gudiao: imgGudiao,
  baoxiao: imgBaoxiao,
  xuangui: imgXuangui,
  jiuweihu: imgJiuweihu,
  shanjunjing: imgShanjunjing,
  chiyu: imgChiyu,
  baiyuan: imgBaiyuan,
  shanxiao: imgShanxiao,
  zhuyan: imgZhuyan,
  zhuyanE: imgZhuyan,
  baiyuanwang: imgBaiyuan,
  bailu: imgBailu,
  shanmao: imgShanmao,
  qingshe: imgQingshe,
  shihou: imgShihou,
  bailuwang: imgBailu,
  huoya: imgHuoya,
  chihu: imgChihu,
  shanzhu: imgShanzhu,
  shixiangui: imgShixiangui,
  bifang: imgBifang,
};

// 立绘开局就全部预加载：以前进战斗才现拉 1600px 大图，暗色戏台上先黑一片，
// 白鹿那种浅色立绘看着像「没图」。图已压到 800px，20 张一共约 1.2MB，标题画面停留时就拉完。
if (typeof window !== "undefined") {
  for (const src of new Set([...Object.values(ENEMY_IMG), imgJingwei])) {
    const im = new Image();
    im.src = src;
  }
}

// ================= 局内状态 =================
type EventId =
  | "jingwei" | "dice" | "woodcutter"
  | "tudi" | "charcoal" | "ape" | "tea" | "cry" | "ghost" | "oldbook"
  | "herb" | "stele"
  | "mist" | "hunter" | "spring" | "statue" | "fox" | "flowergirl" | "fortune"
  | "traveler" | "talkstone" | "nightmarket" | "teatree" | "sunrise"
  | "losthunter" | "waterfall" | "woodaxe" | "singstone" | "lantern" | "stargaze";
const ALL_EVENTS: EventId[] = [
  "jingwei", "dice", "woodcutter", "tudi", "charcoal", "ape", "tea", "cry", "ghost", "oldbook",
  "herb", "stele",
  "mist", "hunter", "spring", "statue", "fox", "flowergirl", "fortune",
  "traveler", "talkstone", "nightmarket", "teatree", "sunrise",
  "losthunter", "waterfall", "woodaxe", "singstone", "lantern", "stargaze",
];
type BonusId = "hp" | "coins" | "card";
interface Flags {
  enemyAtkBonusNext: boolean; // 精卫记恨 / 偷吃供品等：下个战斗敌人攻击 +2
  bossWeakened: boolean; // 樵夫情报：Boss 开局少 10 点生命
  bossIntel: boolean; // 茶摊情报：Boss 开局少 5 点生命
  hasFirewood: boolean; // 木柴：下个篝火多回 5 点生命
  shopPriceUpNext: boolean; // 抢柴 / 赊账：下个商店涨价 20%
  charcoal: boolean; // 买了炭：下次篝火做菜额外得 1 个随机食材
  enemyAtkCutNext: boolean; // 老猎人讲弱点：下个战斗敌人攻击 -2
  trapNext: boolean; // 兽夹：下个战斗开局敌人少 8 点生命
  springWater: boolean; // 山泉水：下次篝火做的那道菜效果 +2
  teaLeaves: boolean; // 老茶叶：下次篝火歇脚多回 6 点生命
  shopDiscountNext: boolean; // 采花女的花束：下个商店打 9 折
  stoneLore: boolean; // 会说话的石头讲古：Boss 开局少 5 点生命
  foxMask: boolean; // 狐狸面具：Boss 战第一次魅惑无效
}
interface RunState {
  volume: 1 | 2; // 第几卷：1 青丘山 / 2 雁荡山
  relic: RelicId; // 本局带的厨具遗物（开局三选一，整局锁定）
  deckStyle: DeckStyleId; // 本局选的开局牌组流派
  hp: number;
  maxHp: number;
  coins: number;
  ingredients: Record<IngredientId, number>;
  dishes: DishId[];
  dishBonus: number[]; // 与 dishes 一一对应：这道菜的额外效果加成（山泉水养的那道 +2，其余 0）
  deck: CardId[];
  nodeIndex: number;
  flags: Flags;
  dishBoost: number; // 破庙旧菜谱：本局所有菜效果 +N
  jingweiThanks: boolean; // 精卫的谢礼：帮精卫包扎后，本局用精卫羽做的菜效果 +2
  eventDeck: EventId[];
  battlesWon: number;
  coinsEarned: number;
  storiesSeen: string[];
  usedEnemies: EnemyId[]; // 本局已打过的普通敌人：同一节点池抽怪不重复
  turnsPlayed: number; // 本局统计：总回合数（结算展示）
  dishesEaten: number; // 本局统计：吃掉的菜数（结算展示）
}

function emptyIngredients(): Record<IngredientId, number> {
  return { wenyaoyu: 0, gudiao: 0, jingweiyu: 0, baoxiaozhua: 0, jiuweirong: 0, shanjun: 0, xuanguijia: 0, lurong: 0, pantao: 0, huoyaoyu: 0, yandangsun: 0 };
}

function freshRun(bonus: BonusId | null, volume: 1 | 2, relic: RelicId, deckStyle: DeckStyleId): RunState {
  const style = DECK_STYLES.find((d) => d.id === deckStyle) ?? DECK_STYLES[0]!;
  const deck = [...style.cards];
  if (bonus === "card") deck.push(drawRewardCards(1)[0]!);
  return {
    volume,
    relic,
    deckStyle,
    hp: bonus === "hp" ? MAX_HP + 10 : MAX_HP,
    maxHp: bonus === "hp" ? MAX_HP + 10 : MAX_HP,
    coins: TUNING.startCoins + (bonus === "coins" ? 20 : 0),
    ingredients: emptyIngredients(),
    dishes: [],
    dishBonus: [],
    deck,
    nodeIndex: 1, // 山脚（0）是出发点已过站，第一个可玩节点是 1
    flags: {
      enemyAtkBonusNext: false, bossWeakened: false, bossIntel: false,
      hasFirewood: false, shopPriceUpNext: false, charcoal: false,
      enemyAtkCutNext: false, trapNext: false, springWater: false, teaLeaves: false,
      shopDiscountNext: false, stoneLore: false, foxMask: false,
    },
    dishBoost: 0,
    jingweiThanks: false,
    eventDeck: shuffle(ALL_EVENTS).slice(0, 5), // 一局最多 4 个奇遇岔口（节点 1/2/5/6），备 5 张不重复
    battlesWon: 0,
    coinsEarned: 0,
    storiesSeen: [],
    usedEnemies: [],
    turnsPlayed: 0,
    dishesEaten: 0,
  };
}

/** 菜效实数：把旧菜谱/精卫谢礼/山泉水这类加成算进总数再写出来，玩家不用心算「8 + 2 到底是几」。
 *  加成只加在回血/格挡/攻击上（与 eatDish 的结算一致）；纯抽牌/体力的菜不受加成影响，也不挂加成字样。 */
function dishEffectText(dish: (typeof DISHES)[DishId], boost: number): string {
  const fx = dish.fx;
  if (boost <= 0 || (!fx.heal && !fx.block && !fx.atk)) return dish.effect;
  const parts: string[] = [];
  if (fx.heal) parts.push(`回 ${fx.heal + boost} 点生命（${fx.heal}+${boost}）`);
  if (fx.block) parts.push(`得 ${fx.block + boost} 点格挡（${fx.block}+${boost}）`);
  if (fx.atk) parts.push(`本回合攻击 +${fx.atk + boost}（${fx.atk}+${boost}）`);
  if (fx.draw) parts.push(`抽 ${fx.draw} 张牌`);
  if (fx.drawNext) parts.push(`下回合抽 ${fx.drawNext} 张牌`);
  if (fx.energyNext) parts.push(`下回合 +${fx.energyNext} 体力`);
  return parts.join("、");
}
/** 这道菜眼下能吃到的加成：旧菜谱全菜 +N，精卫羽菜再 +2（山泉水的那道另存 dishBonus，调用处再加）。 */
function dishBoostFor(run: RunState, dish: (typeof DISHES)[DishId]): number {
  return run.dishBoost + (run.jingweiThanks && (dish.needs.jingweiyu ?? 0) > 0 ? 2 : 0);
}
/** 战斗外看牌也写实打：带庖丁时，奖励、商店、牌组一览里的攻击牌都把 +2 算进去，
 *  不然手牌写 8、商店写 6，挑牌时还得自己心算。条件牌写「起」，不冒充固定数。 */
function cardActualText(run: RunState, card: (typeof CARDS)[CardId]): string | null {
  if (card.kind !== "attack" || run.relic !== "paoding") return null;
  const withDish = !!(card.dishBonusDamage && run.dishes.length > 0);
  const base = withDish ? card.dishBonusDamage! : card.value;
  const conditional = !!card.executeBelowHalf || !!card.strongerIfAttacked || (!!card.dishBonusDamage && !withDish);
  return `庖丁实打 ${base + 2}${card.hits && card.hits > 1 ? `×${card.hits}` : ""}${conditional ? " 起" : ""}`;
}

// ================= 主线剧情 =================
interface StoryLine {
  who: string;
  text: string;
}
const STORIES: Record<string, { title: string; lines: StoryLine[] }> = {
  opening: {
    title: "楔子 · 残页",
    lines: [
      { who: "旁白", text: "山下小镇的尽头，有一间塌了半边的食肆。招牌落在泥里，灶膛里的灰，凉了整整三年。" },
      { who: "旁白", text: "师父临终前，把半本《山海食单》塞进你怀里：「页散大荒……找回来，食肆就能重开。」" },
      { who: "师父", text: "「咳咳……记住，做菜的人，先得喂饱自己，才喂得了别人。上山之前，把锅备满，别空着肚子逞强。」" },
      { who: "师父", text: "「山顶那只狐狸，嘴刁，心不坏。你要是空着手上去，她瞧不上你——备齐了菜，再去敲她的门。」" },
      { who: "旁白", text: "半本食单上，字迹大多糊了，只剩一行还看得清：第一张残页「白面九尾宴」，压在青丘山顶。" },
      { who: "你", text: "背上铁锅，腰别菜刀。你回头看了一眼废墟——「等着，我把第一页给你找回来。」" },
    ],
  },
  foot: {
    title: "山脚 · 精卫",
    lines: [
      { who: "精卫", text: "叽叽！背锅的人类，你也要上青丘山？山顶那只白毛狐狸，凶得很呐。" },
      { who: "精卫", text: "我每天衔石子填海，路过这儿。听我一句：她的尾巴底下压着张破纸，你要是为那个来的……可得先过她那关。" },
      { who: "你", text: "多谢提醒。等食肆重开了，请你吃第一碗汤。" },
    ],
  },
  mid: {
    title: "半山 · 山神",
    lines: [
      { who: "山神", text: "呵呵呵……背着锅爬山的厨子，老夫守山三百年，你是头一个。" },
      { who: "山神", text: "白面那丫头，把残页看得比命还重。她说了：想拿，先让她瞧瞧你的手艺——从山脚到山顶，这一山的胃口，就是你的考题。" },
      { who: "你", text: "那就一站一站做给她看。老人家，借过。" },
    ],
  },
  boss: {
    title: "山顶 · 白面放话",
    lines: [
      { who: "九尾狐·白面", text: "站住。这一路的香气，是你飘上来的？……哼，厨子，你比前几个闯山的，有出息些。" },
      { who: "九尾狐·白面", text: "先把丑话说前头：我的魅惑专废人手牌，一出手就是一张；我的九尾连击，一扑就是三段——你那点格挡，攒够了再来。" },
      { who: "九尾狐·白面", text: "还有——闻闻你身上的味儿。要是连一口热菜都没备着，就趁早下山，别脏了我的山顶。" },
      { who: "九尾狐·白面", text: "残页就在我尾巴底下。规矩先说好：赢了我，页归你；输了——你这口锅，归山。" },
      { who: "你", text: "成交。白面姑娘，灶我都带来了——请上桌吧。" },
    ],
  },
  // —— 第二卷 · 雁荡山 ——
  opening2: {
    title: "楔子 · 火信",
    lines: [
      { who: "旁白", text: "食肆重开的第七天，一只尾巴上带着火星的鸦落在灶台上，扔下一片烧焦的竹简，又飞走了。" },
      { who: "旁白", text: "竹简上只有八个字：「雁荡绝顶，赤羽候页。」——第二张残页的下落，有了。" },
      { who: "师父", text: "（遗言回声）「毕方那鸟，独脚，性子烈，认死理。它守着的东西，从不白给——你得让它服气，它才肯撒手。」" },
      { who: "你", text: "背上铁锅，腰别菜刀。这回带的厨具，也得好好挑一件。雁荡山——走着。" },
    ],
  },
  foot2: {
    title: "山脚 · 火鸦",
    lines: [
      { who: "火鸦", text: "呱！呱！背锅的，站住！赤羽大人说了，雁荡山的规矩跟青丘不一样——这儿的风，都是热的！" },
      { who: "火鸦", text: "山顶的残页压在火枫底下。想要？先把这一山的嘴喂服了，再说。" },
      { who: "你", text: "带路的话就免了。闻着烟火气，我自己找得到山顶。" },
    ],
  },
  mid2: {
    title: "半山 · 山神",
    lines: [
      { who: "山神", text: "呵呵呵……又是你。青丘那丫头的页拿了，还不知足，又惦记上雁荡这张了？" },
      { who: "山神", text: "赤羽那脾气，比白面还冲三分。它那一身火羽，连起手来没个停，还会唤火鸦帮手——你那口锅，端稳了。" },
      { who: "你", text: "多谢提点。等食肆的菜单凑齐了，头一桌还请您。" },
    ],
  },
  boss2: {
    title: "绝顶 · 赤羽放话",
    lines: [
      { who: "毕方·赤羽", text: "站住。一路的香气飘到绝顶来了——厨子，你比前几个烧火的，有耐性。" },
      { who: "毕方·赤羽", text: "把丑话说前头：我的火羽连击，一扇就是两段；我这身羽毛，每被打落一截，就唤一只火鸦来陪你玩。" },
      { who: "毕方·赤羽", text: "还有——我要是真红了眼（生命低于 30），出手再重两分。你那格挡，攒够了再来。" },
      { who: "毕方·赤羽", text: "残页就在火枫底下。规矩一样：赢了，页归你；输了——你的锅，归火。" },
      { who: "你", text: "成交。赤羽大人，我这锅不怕火——请上桌吧。" },
    ],
  },
};

interface BattleReward {
  coins: number;
  dropPool: IngredientId[];
  dropCount: number;
  elite: boolean;
}

type Screen =
  | { name: "title" }
  | { name: "setup" }
  | { name: "codex" }
  | { name: "story"; storyId: string }
  | { name: "map" }
  | { name: "battle"; enemyId: EnemyId; nodeIndex: number; atkBonus: number; trapCut: number }
  | { name: "reward"; nodeIndex: number; reward: BattleReward; choices: CardId[] }
  | { name: "event"; eventId: EventId; nodeIndex: number }
  | { name: "campfire"; nodeIndex: number }
  | { name: "shop"; nodeIndex: number; priceMul: number }
  | { name: "dream"; nodeIndex: number }
  | { name: "win" }
  | { name: "lose"; atNode: number };

// ================= 通用小组件 =================
/** 静音开关：音效刺耳或环境不方便时一键关掉，状态存在 sound 模块里。 */
function MuteButton({ className = "" }: { className?: string }) {
  const [m, setM] = useState(isMuted());
  return (
    <button
      type="button"
      aria-label={m ? "打开音效" : "关闭音效"}
      aria-pressed={m}
      onClick={() => {
        const next = !m;
        setMuted(next);
        setM(next);
        if (!next) sfx.click();
      }}
      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full px-2 text-[13px] font-bold shadow sm:px-2.5 sm:text-[14px] shadow-[0_2px_6px_rgba(84,66,38,0.18),inset_0_1px_0_rgba(255,255,255,0.35)] ${m ? "bg-[#e9e0c9] text-[#66583f]" : "bg-[var(--accent)] text-[var(--on-accent)]"} ${className}`}
    >
      {m ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      {m ? "已静音" : "音效"}
    </button>
  );
}

function HpBar({ hp, max, big }: { hp: number; max: number; big?: boolean }) {
  const pct = Math.max(0, Math.min(100, (hp / max) * 100));
  return (
    <div className={`w-full overflow-hidden rounded-full border-2 border-[#2e2a26]/55 bg-[#2e2a26]/20 shadow-[inset_0_2px_4px_rgba(0,0,0,0.28)] ${big ? "h-6" : "h-4"}`}>
      <div
        className="h-full rounded-full transition-all duration-500 ease-out"
        style={{
          width: `${pct}%`,
          // 斜纹和红色底必须写在同一个 backgroundImage 里：分开写时斜纹会把红色盖没，血条看着像空的
          backgroundImage:
            "linear-gradient(to bottom, rgba(255,255,255,0.35), rgba(255,255,255,0) 45%), repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0 8px, rgba(255,255,255,0) 8px 16px), linear-gradient(to right, #b03a24, #d95f43)",
        }}
      />
    </div>
  );
}

function TopBar({
  run,
  nodeLabel,
  resetKey,
  onShowLore,
  onShowDeck,
  onAbandon,
}: {
  run: RunState;
  nodeLabel: string;
  resetKey: string;
  onShowLore: () => void;
  onShowDeck: () => void;
  onAbandon: () => void;
}) {
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  // 弃局确认不许一直挂着（第九轮测试员实测：地图上点一次，进了战斗还停在
  // 「真弃？再点」，之后误点一下整局就没了）。切屏立刻复位，停在原地 4 秒也复位，
  // 按钮文字跟着变回去，不留过期提示。
  useEffect(() => {
    setConfirmAbandon(false);
  }, [resetKey]);
  useEffect(() => {
    if (!confirmAbandon) return;
    const t = window.setTimeout(() => setConfirmAbandon(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmAbandon]);
  const owned = INGREDIENT_ORDER.filter((i) => run.ingredients[i] > 0);
  return (
    <div className="sticky top-0 z-30 border-b border-[#e0d0ab] bg-[#fffaf0]/92 px-3 py-1.5 shadow-[0_6px_16px_rgba(84,66,38,0.1)] backdrop-blur">
      <div className="mx-auto flex max-w-xl flex-nowrap items-center gap-x-1 gap-y-1 text-[13px] font-semibold sm:gap-x-1.5 sm:text-[14px] text-[#2e2a26]">
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#f9e8e2] px-1.5 py-0.5 sm:px-2">
          <Heart className="h-4 w-4 text-[#c8432b] sm:h-5 sm:w-5" fill="#c8432b" />
          {run.hp}/{run.maxHp}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#fdf3d8] px-1.5 py-0.5 sm:px-2">
          <Coins className="h-4 w-4 text-[#c98f1f] sm:h-5 sm:w-5" />
          {run.coins} 贝币
        </span>
        <span className="hidden min-w-0 items-center gap-0.5 text-[#5b7a6e] sm:inline-flex">
          <MapPin className="h-5 w-5 shrink-0" />
          <span className="max-w-[76px] truncate">{nodeLabel}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#eef3ea] px-1.5 py-0.5 sm:px-2 text-[#4e7263]">
          <CookingPot className="h-4 w-4 sm:h-5 sm:w-5" />
          菜 {run.dishes.length}/{MAX_DISHES}
        </span>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onShowLore();
          }}
          aria-label="打开玩法手札"
          className="ml-auto inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-2 text-[13px] sm:px-2.5 sm:text-[14px] font-bold text-[var(--on-accent)] shadow-[0_2px_6px_rgba(62,94,80,0.3),inset_0_1px_0_rgba(255,255,255,0.3)]"
        >
          <BookOpen className="h-4 w-4" /> 玩法
        </button>
        <MuteButton />
      </div>
      <div className="mx-auto mt-0.5 flex max-w-xl flex-nowrap items-center gap-1 text-[13px] text-[#66583f]">
        <div className="no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap">
          <Backpack className="h-4 w-4 shrink-0" />
          {owned.length === 0 ? (
            <span>食材：暂无</span>
          ) : (
            owned.map((i) => (
              <span key={i} className="rounded-full bg-[#f3ead6] px-2 py-0.5">
                {INGREDIENTS[i].name} ×{run.ingredients[i]}
              </span>
            ))
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onShowDeck();
          }}
          aria-label={`查看本局牌组，共${run.deck.length}张`}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full bg-[#f3ead6] px-2.5 text-[13px] font-bold text-[#5b7a6e]"
        >
          <LibraryBig className="h-4 w-4" /> 牌组 {run.deck.length} 张
        </button>
        <button
          type="button"
          onClick={() => {
            if (!confirmAbandon) {
              sfx.click();
              setConfirmAbandon(true);
              return;
            }
            onAbandon();
          }}
          aria-label={confirmAbandon ? "再点一次确认放弃本局回标题，不记胜负" : "放弃本局回标题"}
          className={`inline-flex min-h-[36px] shrink-0 items-center rounded-full px-2.5 text-[13px] font-bold ${
            confirmAbandon ? "bg-[#c8432b] text-[#fff8ec]" : "bg-[#f3ead6] text-[#877653]"
          }`}
        >
          {confirmAbandon ? "真弃？再点" : "弃局"}
        </button>
      </div>
    </div>
  );
}

// 本局牌组一览：以前手机上根本看不到自己牌组里有什么，买牌挑牌全靠记性
function DeckOverlay({ run, onClose }: { run: RunState; onClose: () => void }) {
  const counts = new Map<CardId, number>();
  for (const c of run.deck) counts.set(c, (counts.get(c) ?? 0) + 1);
  const rows = [...counts.entries()].sort(
    (a, b) => CARDS[a[0]].cost - CARDS[b[0]].cost || CARDS[a[0]].name.localeCompare(CARDS[b[0]].name, "zh"),
  );
  const styleName = DECK_STYLES.find((d) => d.id === run.deckStyle)?.name ?? "";
  return (
    <div className="paper-bg fixed inset-0 z-50 overflow-y-auto text-[#2e2a26]">
      <div className="anim-rise mx-auto max-w-xl px-5 pb-12 pt-5">
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onClose();
          }}
          aria-label="关闭牌组，返回"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#f3ead6] px-4 text-[16px] font-bold text-[#5b7a6e]"
        >
          <ChevronLeft className="h-5 w-5" /> 返回
        </button>
        <h2 className="font-hand mt-3 text-4xl font-bold">本局牌组</h2>
        <p className="mt-1 text-[15px] text-[#66583f]">
          {styleName}起手，带{RELICS[run.relic].item}「{RELICS[run.relic].name}」，现在共 {run.deck.length} 张。
          牌越精简，关键牌来得越勤。
        </p>
        <div className="mt-4 flex flex-col gap-2">
          {rows.map(([cid, n]) => {
            const c = CARDS[cid];
            const kindMeta = KIND_META[c.kind] ?? { label: "", cls: "bg-[#4a4238]" };
            return (
              <div key={cid} className="flex items-center gap-3 rounded-2xl border border-[#ddd0b4] bg-[#fbf6ea] px-3.5 py-2">
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[12px] font-bold text-[#fff8ec] ${kindMeta.cls}`}>
                  {kindMeta.label}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="font-hand text-[19px] font-bold leading-tight">{c.name}</span>
                  <span className="ml-2 text-[13px] text-[#877653]">耗 {c.cost} 体力</span>
                  <div className="text-[13px] leading-snug text-[#66583f]">
                    {c.text}
                    {cardActualText(run, c) && <span className="ml-2 whitespace-nowrap font-bold text-[#c8432b]">{cardActualText(run, c)}</span>}
                  </div>
                </div>
                <span className="font-hand shrink-0 text-[20px] font-bold text-[#c8432b]">×{n}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function BigButton({
  children,
  onClick,
  color = "accent",
  disabled,
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick: () => void;
  color?: "accent" | "cinnabar" | "paper";
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const styles =
    color === "cinnabar"
      ? "text-[#fff8ec] border-2 border-[#e8c877] shadow-[0_5px_0_#8f2d1c,0_12px_22px_rgba(176,58,36,0.32),inset_0_1px_0_rgba(255,248,236,0.45),inset_0_0_0_2px_rgba(255,243,226,0.18)] [background:linear-gradient(170deg,#d95f43_0%,#c2402a_52%,#a93420_100%)]"
      : color === "paper"
        ? "text-[#2e2a26] border-2 border-[#2e2a26] shadow-[0_5px_0_#cbbd9c,0_10px_20px_rgba(84,66,38,0.16),inset_0_0_0_2px_#e8c877] [background:linear-gradient(170deg,#fffdf6,#f8efdb)]"
        : "text-[var(--on-accent)] border-2 border-[#e8c877]/80 shadow-[0_5px_0_#3d574c,0_12px_22px_rgba(62,94,80,0.3),inset_0_1px_0_rgba(255,248,236,0.35),inset_0_0_0_2px_rgba(255,243,226,0.15)] [background:linear-gradient(170deg,#5d8572_0%,#4e7263_55%,#3f6152_100%)]";
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        if (!disabled) {
          sfx.click();
          onClick();
        }
      }}
      className={`font-hand min-h-[52px] w-full rounded-2xl px-5 py-3 text-[21px] font-bold tracking-[0.14em] active:translate-y-1 active:shadow-[0_1px_0_rgba(0,0,0,0.25)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${styles}`}
    >
      {children}
    </button>
  );
}

// ================= 标题画面 =================
const BONUS_DEFS: { id: BonusId; name: string; desc: string; cost: number }[] = [
  { id: "hp", name: "开局 +10 生命", desc: "生命上限 40 → 50", cost: 1 },
  { id: "coins", name: "开局多 20 贝币", desc: "进山时多带 20 贝币", cost: 1 },
  { id: "card", name: "开局多 1 张随机牌", desc: "牌组里多一张奖励池新牌", cost: 2 },
];

function TitleScreen({
  onStart,
  onLore,
  onCodex,
}: {
  onStart: (volume: 1 | 2) => void;
  onLore: () => void;
  onCodex: () => void;
}) {
  const recordQ = useQuery({ queryKey: ["record"], queryFn: () => api.getRecord({}) });
  const wins = recordQ.data?.wins ?? 0;
  const runs = recordQ.data?.runs ?? 0;
  const praise = recordQ.data?.praise ?? 0;
  const unlockedCount = recordQ.data?.unlocked.length ?? 0;
  const activeBonus = recordQ.data?.bonus ?? null;
  const [volume, setVolume] = useState<1 | 2>(1);
  const v2Unlocked = wins >= 1; // 通关第一卷后解锁第二卷
  const [showBonus, setShowBonus] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const redeemMut = useMutation({
    mutationFn: async (bonus: BonusId) => api.redeemBonus({ bonus }),
    onSuccess: (data) => {
      // 把服务端返回的最新战绩写回缓存：好评余额与「生效中」立刻刷新，
      // 下局进山也读得到刚兑换的加成（第五轮测试员实测：不写回会显示旧账、加成带不上）
      queryClient.setQueryData(["record"], data);
      const def = BONUS_DEFS.find((d) => d.id === data.bonus);
      setRedeemMsg(def ? `兑换成功：「${def.name}」已生效，下局进山就带上。` : null);
      sfx.coin();
    },
    onError: (e) => {
      setRedeemMsg(e instanceof Error ? e.message : "兑换失败，再试一次。");
      sfx.hurt();
    },
  });
  return (
    <div className="anim-rise relative mx-auto w-full max-w-5xl px-3 pb-10 pt-3 sm:px-5">
      {/* 满幅首屏：Boss 大插画铺满装裱成画心，竖排书法大标题压右侧，首屏只留一个主按钮 */}
      <div className="gold-frame relative overflow-hidden rounded-[28px] border-[3px] border-[#2e2a26] shadow-[0_24px_48px_rgba(74,56,32,0.32)]">
        <img
          key={volume}
          src={volume === 1 ? imgJiuweihu : imgBifang}
          alt={volume === 1 ? "九尾狐·白面，青丘山顶的守关者" : "毕方·赤羽，雁荡绝顶的守关者"}
          className="anim-title-zoom bg-[#f6eeda] h-[54vh] min-h-[400px] w-full object-cover object-center"
        />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(100deg, rgba(255,250,240,0.72) 0%, rgba(255,250,240,0.16) 40%, rgba(255,250,240,0) 62%), linear-gradient(to top, rgba(43,38,32,0.58), rgba(43,38,32,0) 46%), radial-gradient(ellipse 70% 50% at 50% 42%, rgba(255,244,214,0.18), rgba(255,244,214,0) 70%)",
          }}
        />
        <MuteButton className="absolute left-3 top-3 z-10" />
        {/* 竖排大书法标题＋朱砂落款，直接压在插画上 */}
        <div className="absolute right-4 top-1/2 flex -translate-y-1/2 items-start gap-2 sm:right-9 sm:gap-3">
          <div className="flex flex-col items-center gap-3 pt-1">
            <div className="v-text font-hand text-[14px] font-bold tracking-[0.5em] text-[#4e7263]">
              {volume === 1 ? "第一卷 · 青丘山" : "第二卷 · 雁荡山"}
            </div>
            <span aria-hidden className="seal h-9 w-9 rotate-[-4deg] text-[15px]">食</span>
          </div>
          <h1
            className="v-text font-hand px-1 text-6xl font-black leading-[1.18] text-[#2b2620] sm:text-8xl"
            style={{ textShadow: "0 2px 0 rgba(255,250,240,0.95), 0 0 30px rgba(255,250,240,0.95), 3px 3px 0 rgba(201,143,31,0.4)" }}
          >
            山海食单
          </h1>
        </div>
        {/* 左下：战绩金徽＋一句简介，不再堆按钮 */}
        <div className="absolute bottom-3 left-3 max-w-[62%] sm:bottom-5 sm:left-5">
          <div className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#e8c877] bg-[#2b2620]/88 px-3 py-1.5 text-[13px] font-bold text-[#f3d98b] shadow-[0_6px_16px_rgba(0,0,0,0.3)] sm:gap-2 sm:px-3.5 sm:text-[14px]">
            <Trophy className="h-4 w-4" />
            历史战绩：通关 {wins} 次 · 进山 {runs} 次
          </div>
          <p
            className="font-hand mt-2 max-w-sm text-[15px] font-bold leading-relaxed text-[#fffaf0] sm:text-[16px]"
            style={{ textShadow: "0 1px 3px rgba(43,38,32,0.85), 0 0 14px rgba(43,38,32,0.5)" }}
          >
            打异兽、取食材、现做菜——菜就是你的技能。
            <span className="hidden sm:inline">集齐失传的《山海食单》残页，重开天上食肆！</span>
          </p>
        </div>
      </div>

      {/* 选卷：两枚小签，不抢主按钮的位置 */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            sfx.select();
            setVolume(1);
          }}
          aria-label="选择第一卷青丘山"
          aria-pressed={volume === 1}
          className={`panel relative min-h-[72px] overflow-hidden rounded-2xl border-2 px-3 py-2 text-left ${
            volume === 1 ? "!border-[#c2402a] shadow-[0_10px_22px_rgba(176,58,36,0.22)]" : ""
          }`}
        >
          <span className="font-hand block whitespace-nowrap text-[18px] font-bold leading-tight sm:text-[20px]">第一卷 · 青丘山</span>
          <span className="mt-0.5 block whitespace-nowrap pr-12 text-[13px] leading-snug text-[#66583f]">Boss · 九尾狐·白面</span>
          {volume === 1 && <span className="absolute right-2 top-2 rounded-md bg-[#c2402a] px-1 py-0.5 text-[10px] font-bold text-[#fff3e2]">已选</span>}
          <img src={imgJiuweihu} alt="" aria-hidden className="absolute bottom-2 right-2 h-10 w-10 rounded-full border-2 border-[#e8c877] bg-[#f6eeda] object-cover object-top shadow" />
        </button>
        <button
          type="button"
          disabled={!v2Unlocked}
          onClick={() => {
            sfx.select();
            setVolume(2);
          }}
          aria-label={v2Unlocked ? "选择第二卷雁荡山" : "第二卷雁荡山未解锁，通关第一卷解锁"}
          aria-pressed={volume === 2}
          className={`panel relative min-h-[72px] overflow-hidden rounded-2xl border-2 px-3 py-2 text-left ${
            !v2Unlocked
              ? "cursor-not-allowed opacity-60 saturate-50"
              : volume === 2
                ? "!border-[#c2402a] shadow-[0_10px_22px_rgba(176,58,36,0.22)]"
                : ""
          }`}
        >
          <span className="font-hand block whitespace-nowrap text-[18px] font-bold leading-tight sm:text-[20px]">第二卷 · 雁荡山</span>
          <span className="mt-0.5 flex items-center gap-1 whitespace-nowrap pr-12 text-[13px] leading-snug text-[#66583f]">
            {v2Unlocked ? "Boss · 毕方·赤羽" : (<><Lock className="h-3.5 w-3.5 shrink-0" /> 通关第一卷解锁</>)}
          </span>
          {volume === 2 && <span className="absolute right-2 top-2 rounded-md bg-[#c2402a] px-1 py-0.5 text-[10px] font-bold text-[#fff3e2]">已选</span>}
          <img src={imgBifang} alt="" aria-hidden className="absolute bottom-2 right-2 h-10 w-10 rounded-full border-2 border-[#e8c877] bg-[#f6eeda] object-cover object-top shadow" />
        </button>
      </div>

      {/* 首屏唯一主按钮：描金缎带式 */}
      <div className="mt-3">
        <BigButton color="cinnabar" onClick={() => onStart(volume)} ariaLabel={`开始进山：${volume === 1 ? "第一卷青丘山" : "第二卷雁荡山"}`}>
          <span className="inline-flex items-center gap-2">
            <Play className="h-6 w-6" /> 开始进山
          </span>
        </BigButton>
      </div>

      {/* 其余入口收成小字一行（二级菜单） */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onCodex();
          }}
          aria-label="打开食单图鉴"
          className="panel inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[15px] font-bold text-[#4e7263]"
        >
          <LibraryBig className="h-5 w-5" /> 图鉴 {unlockedCount}/22
        </button>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onLore();
          }}
          aria-label="查看设定文档"
          className="panel inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[15px] font-bold text-[#4e7263]"
        >
          <BookOpen className="h-5 w-5" /> 食单手札
        </button>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setShowBonus((s) => !s);
          }}
          aria-expanded={showBonus}
          aria-label="展开或收起好评兑换"
          className="panel inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[15px] font-bold text-[#96690f]"
        >
          <Star className="h-5 w-5" fill="#c98f1f" /> 好评兑换（好评 {praise}）{showBonus ? " ▴" : " ▾"}
        </button>
      </div>

      {showBonus && (
        <div className="anim-rise mx-auto mt-3 w-full max-w-xl rounded-3xl border-2 border-[#2e2a26]/70 bg-[#fbf6ea] px-4 py-4 text-left shadow-[inset_0_0_0_2px_#e8c877]">
          <div className="flex items-center justify-between">
            <h3 className="font-hand text-[22px] font-bold">好评兑换 · 开局加成</h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#fdf3d8] px-3 py-1 text-[15px] font-bold text-[#96690f]">
              <Star className="h-4 w-4" fill="#c98f1f" /> 好评 {praise}
            </span>
          </div>
          <p className="mt-1 text-[14px] leading-relaxed text-[#66583f]">
            通关一次得 1 个好评。加成只能同时生效一个，兑换新的会顶替旧的，兑换后永久生效。
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {BONUS_DEFS.map((def) => {
              const active = activeBonus === def.id;
              return (
                <div key={def.id} className="flex items-center gap-3 rounded-2xl bg-[#f3ead6] px-3 py-2.5">
                  <div className="flex-1">
                    <div className="text-[16px] font-bold">{def.name}</div>
                    <div className="text-[13px] text-[#66583f]">{def.desc}</div>
                  </div>
                  <button
                    type="button"
                    disabled={active || redeemMut.isPending}
                    onClick={() => {
                      setRedeemMsg(null);
                      redeemMut.mutate(def.id);
                    }}
                    aria-label={active ? `${def.name}已生效` : `兑换${def.name}，需${def.cost}个好评`}
                    className={`min-h-[44px] shrink-0 rounded-xl px-4 text-[15px] font-bold ${
                      active
                        ? "cursor-default bg-[#5b7a6e] text-[#fff8ec]"
                        : "bg-[#c98f1f] text-[#fff8ec] shadow-[0_3px_0_#96690f] disabled:opacity-50"
                    }`}
                  >
                    {active ? "生效中" : `${def.cost} 好评兑换`}
                  </button>
                </div>
              );
            })}
          </div>
          {redeemMsg && (
            <p className="anim-rise mt-3 rounded-xl bg-[#fdf3d8] px-3 py-2 text-[14px] font-semibold text-[#96690f]">{redeemMsg}</p>
          )}
        </div>
      )}

      {/* 玩法三步：一眼看懂，不再一坨小字 */}
      <div className="panel mx-auto mt-5 grid max-w-xl grid-cols-3 divide-x divide-[#e2d3b3] rounded-3xl px-2 py-3 text-center">
        <div className="px-1">
          <MapPin className="mx-auto h-6 w-6 text-[#4e7263]" />
          <div className="font-hand mt-1 text-[16px] font-bold leading-tight">点节点登山</div>
          <div className="mt-0.5 text-[12px] leading-snug text-[#66583f]">一站一站往山顶走</div>
        </div>
        <div className="px-1">
          <Swords className="mx-auto h-6 w-6 text-[#c2402a]" />
          <div className="font-hand mt-1 text-[16px] font-bold leading-tight">卡牌打异兽</div>
          <div className="mt-0.5 text-[12px] leading-snug text-[#66583f]">赢了三选一拿新牌</div>
        </div>
        <div className="px-1">
          <CookingPot className="mx-auto h-6 w-6 text-[#96690f]" />
          <div className="font-hand mt-1 text-[16px] font-bold leading-tight">篝火做菜</div>
          <div className="mt-0.5 text-[12px] leading-snug text-[#66583f]">战斗中点一下就吃</div>
        </div>
      </div>
      <p className="mx-auto mt-3 max-w-xl text-center text-[13.5px] leading-relaxed text-[#66583f]">
        进山前先挑一件厨具遗物、再选一套开局牌组——每局的打法，从挑行头时就不一样。
        {volume === 1
          ? "打穿山顶的九尾狐，拿到第一张残页「白面九尾宴」，第二卷「雁荡山」随之解锁。"
          : "打穿绝顶的毕方·赤羽，拿到第二张残页。"}
      </p>
    </div>
  );
}

// ================= 备行头（进山前：厨具遗物三选一＋开局牌组三选一，选完本局锁定） =================
function SetupScreen({
  volume,
  onConfirm,
  onBack,
}: {
  volume: 1 | 2;
  onConfirm: (relic: RelicId, deckStyle: DeckStyleId) => void;
  onBack: () => void;
}) {
  const [relic, setRelic] = useState<RelicId>("paoding");
  const [deckStyle, setDeckStyle] = useState<DeckStyleId>("kuaidao");
  return (
    <div className="anim-rise mx-auto max-w-xl px-5 pb-4 pt-2">
      <button
        type="button"
        onClick={() => {
          sfx.click();
          onBack();
        }}
        className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#f3ead6] px-4 text-[15px] font-bold text-[#5b7a6e]"
      >
        <ChevronLeft className="h-5 w-5" /> 回标题
      </button>
      <h2 className="font-hand mt-1.5 text-[28px] font-bold leading-tight">备行头 · {volume === 1 ? "青丘山" : "雁荡山"}</h2>
      <p className="mt-1 text-[15px] leading-relaxed text-[#66583f]">
        厨具带一件、牌组选一套，选完本局锁定，中途不能换。
      </p>

      <h3 className="font-hand mt-3 text-[20px] font-bold text-[#c8432b]">厨具遗物 · 三选一</h3>
      <div className="mt-2 flex flex-col gap-2">
        {RELIC_ORDER.map((id) => {
          const def = RELICS[id];
          const active = relic === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                sfx.select();
                setRelic(id);
              }}
              aria-label={`选择厨具${def.item}「${def.name}」：${def.desc}`}
              aria-pressed={active}
              className={`panel relative overflow-hidden rounded-2xl border-2 px-3.5 py-2 text-left ${
                active ? "!border-[#c2402a] shadow-[0_10px_22px_rgba(176,58,36,0.2)]" : ""
              }`}
            >
              <span className="font-hand text-[21px] font-bold leading-tight">
                {def.item}「{def.name}」{active && <span className="ml-2 text-[16px] text-[#c8432b]">✓ 带它进山</span>}
              </span>
              <span className="block text-[13.5px] leading-snug text-[#66583f]">{def.desc}</span>
            </button>
          );
        })}
      </div>

      <h3 className="font-hand mt-3 text-[20px] font-bold text-[#c8432b]">开局牌组 · 三选一（10 张）</h3>
      <div className="mt-2 flex flex-col gap-2">
        {DECK_STYLES.map((def) => {
          const active = deckStyle === def.id;
          return (
            <button
              key={def.id}
              type="button"
              onClick={() => {
                sfx.select();
                setDeckStyle(def.id);
              }}
              aria-label={`选择开局牌组${def.name}：${def.desc}`}
              aria-pressed={active}
              className={`panel relative overflow-hidden rounded-2xl border-2 px-3.5 py-2 text-left ${
                active ? "!border-[#c2402a] shadow-[0_10px_22px_rgba(176,58,36,0.2)]" : ""
              }`}
            >
              <span className="font-hand text-[21px] font-bold leading-tight">
                {def.name}{active && <span className="ml-2 text-[16px] text-[#c8432b]">✓ 就用这套</span>}
              </span>
              <span className="block text-[13.5px] leading-snug text-[#66583f]">{def.desc}</span>
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-3 z-20 mt-3 rounded-3xl bg-[#f4ecd9]/90 p-1.5 shadow-[0_10px_24px_rgba(46,42,38,0.25)] backdrop-blur">
        <BigButton
          color="cinnabar"
          onClick={() => onConfirm(relic, deckStyle)}
          ariaLabel={`带${RELICS[relic].item}「${RELICS[relic].name}」、用${DECK_STYLES.find((d) => d.id === deckStyle)?.name ?? ""}牌组进山`}
        >
          <span className="inline-flex items-center gap-2">
            <Play className="h-6 w-6" /> 背锅上山！
          </span>
        </BigButton>
      </div>
    </div>
  );
}

// ================= 食单图鉴 =================
function CodexScreen({ onBack }: { onBack: () => void }) {
  const recordQ = useQuery({ queryKey: ["record"], queryFn: () => api.getRecord({}) });
  const unlocked = recordQ.data?.unlocked ?? [];
  return (
    <div className="anim-rise mx-auto max-w-xl px-5 pb-12 pt-5">
      <button
        type="button"
        onClick={() => {
          sfx.click();
          onBack();
        }}
        className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#f3ead6] px-4 text-[16px] font-bold text-[#5b7a6e]"
      >
        <ChevronLeft className="h-5 w-5" /> 回标题
      </button>
      <h2 className="font-hand mt-3 text-4xl font-bold">食单图鉴</h2>
      <p className="mt-1 text-[15px] text-[#66583f]">
        在篝火边做过的菜，会永久记进图鉴。已解锁 {unlocked.length} / 22 道。
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {DISH_ORDER.map((id) => {
          const dish = DISHES[id];
          const got = unlocked.includes(id);
          return (
            <div
              key={id}
              className={`rounded-2xl border px-3 py-3 ${
                got ? "border-[#c98f1f] bg-[#fdf6e0] shadow-sm" : "border-[#ddd0b4] bg-[#fbf6ea]/60"
              }`}
            >
              <div className={`font-hand text-[20px] font-bold leading-tight ${got ? "" : "text-[#877653]"}`}>
                {got ? dish.name : "？？？"}
              </div>
              {got ? (
                <>
                  <div className="mt-1 text-[13px] text-[#66583f]">食材：{dishNeedsText(dish)}</div>
                  <div className="mt-0.5 text-[13px] font-semibold text-[#5b7a6e]">效果：{dish.effect}</div>
                </>
              ) : (
                <div className="mt-1 text-[13px] text-[#877653]">
                  尚未学会。提示：要用{dishNeedsText(dish)}——凑齐了去篝火边试试。
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ================= 剧情画面 =================
function StoryScreen({ storyId, onDone, onSkip }: { storyId: string; onDone: () => void; onSkip: () => void }) {
  const story = STORIES[storyId] ?? STORIES.opening!;
  const [shown, setShown] = useState(1);
  const allShown = shown >= story.lines.length;
  return (
    <div className="anim-rise relative mx-auto flex min-h-[calc(100dvh-16px)] max-w-xl flex-col overflow-hidden px-5 pb-4 pt-8">
      {/* 右侧竖排章节名做淡水印，空白处有落款不空场 */}
      <div aria-hidden className="v-text font-hand pointer-events-none absolute right-1 top-24 select-none text-[56px] font-black leading-[1.15] tracking-[0.12em] text-[#4e7263]/10">
        {story.title}
      </div>
      <div className="font-hand text-center text-[17px] tracking-[0.3em] text-[#5b7a6e]">
        {storyId.endsWith("2") ? "主线 · 第二卷" : "主线 · 第一卷"}
      </div>
      <h2 className="font-hand mt-2 text-center text-4xl font-bold">{story.title}</h2>
      {!allShown && (
        <div className="mt-2 text-center">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onSkip();
            }}
            aria-label="跳过这段剧情"
            className="inline-flex min-h-[40px] items-center rounded-full bg-[#f3ead6] px-4 text-[14px] font-bold text-[#66583f]"
          >
            跳过剧情 ≫（第 {shown} / {story.lines.length} 句）
          </button>
        </div>
      )}
      <div className="relative flex flex-1 flex-col justify-end gap-3 pb-4 pt-6">
        {story.lines.slice(0, shown).map((line, i) => (
          <div key={i} className="panel anim-rise rounded-2xl px-4 py-3">
            <div className={`font-hand text-[18px] font-bold ${line.who === "你" ? "text-[#5b7a6e]" : line.who === "旁白" ? "text-[#877653]" : "text-[#c8432b]"}`}>
              {line.who}
            </div>
            <p className="mt-0.5 text-[16px] leading-relaxed">{line.text}</p>
          </div>
        ))}
      </div>
      {/* 进度点：一眼知道这段还有几句 */}
      <div aria-hidden className="relative mb-3 flex items-center justify-center gap-1.5">
        {story.lines.map((_, i) => (
          <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i < shown ? "w-5 bg-[#c2402a]" : "w-1.5 bg-[#ddd0b4]"}`} />
        ))}
      </div>
      <div className="sticky bottom-3 z-20 mt-auto rounded-3xl bg-[#f4ecd9]/90 p-1.5 shadow-[0_10px_24px_rgba(46,42,38,0.25)] backdrop-blur">
        <BigButton
          color={allShown ? "cinnabar" : "accent"}
          onClick={() => {
            if (allShown) onDone();
            else {
              sfx.select();
              setShown((s) => s + 1);
            }
          }}
          ariaLabel={allShown ? "剧情看完，继续" : "下一句"}
        >
          {allShown ? "继续前行" : "下一句 ▾"}
        </BigButton>
      </div>
    </div>
  );
}

// ================= 设定文档 =================
function LoreScreen({ onBack, backLabel = "回标题" }: { onBack: () => void; backLabel?: string }) {
  return (
    <div className="anim-rise mx-auto max-w-xl px-5 pb-12 pt-5">
      <button
        type="button"
        onClick={() => {
          sfx.click();
          onBack();
        }}
        className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#f3ead6] px-4 text-[16px] font-bold text-[#5b7a6e]"
      >
        <ChevronLeft className="h-5 w-5" /> {backLabel}
      </button>
      <h2 className="font-hand mt-3 text-4xl font-bold">食单手札 · 设定文档</h2>

      <section className="mt-5 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">缘起</h3>
        <p>
          天上食肆关张那年，镇店的《山海食单》被撕成残页，散落进大荒群山。传说集齐残页的人，能让食肆重开、
          让异兽们重新排着队来吃饭。你是走方的厨子，背一口铁锅、一把菜刀，第一站——青丘山。
        </p>
        <p>
          青丘山顶住着九尾狐·白面，第一张残页「白面九尾宴」就压在她的尾巴底下。她不抢、不夺，只提一个条件：
          一路打上来，让她看看你配不配。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">主线 · 第一卷</h3>
        <p>
          从山脚出发，穿溪涧、过半山、翻乱石涧，在磐石道会会精英旋龟，最后登顶青丘——打赢白面，
          残页入手，第一卷落幕。路上遇到的精卫、山神与樵夫，每一次选择都算数：帮谁、得罪谁，山都记着。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">主线 · 第二卷「雁荡山」</h3>
        <p>
          通关第一卷后，标题画面解锁第二卷。雁荡山同是 10 个节点、结构与第一卷一样（山脚 → 岔路 → 战斗 → 篝火
          → 战斗 → 岔路 → 篝火 → 精英 → 山神托梦 → Boss），守关的是独脚火鸟毕方·赤羽（45 命）：
          火羽连击 2 次每次 6 点、间或重啄 9 点；它每掉 15 点生命就唤一只火鸦助战（生命 8、啄 3 点，最多两只）；
          生命低于 30 进二阶段，攻击 +2。托梦节点会把这些底细全交代清楚。
          雁荡山的新面孔——火鸦、赤狐、山猪、石像鬼——和第一卷的 8 种老异兽同池混抽；
          新食材火鸦羽（火鸦掉落）、雁荡笋（新奇遇与商店有售）能做 4 道新菜，图鉴上限也涨到 22 道。
          两卷的奇遇池是通用的：30 个奇遇，哪卷都可能遇上。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">厨具遗物与开局牌组（每局先挑行头）</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>厨具遗物三选一</b>（只能带一件进山，整局生效）：菜刀「庖丁」——所有攻击 +2；铁锅「大勺」——每场战斗开始得 5 点格挡；砂锅「文火」——每回合回 2 点生命。</li>
          <li><b>开局牌组三选一</b>（每套 10 张，选完本局锁定）：快刀流——斩×4、片×3、快刀×1、颠勺×2；稳守流——颠勺×4、焖×2、尝味×2、斩×2；猛火流——猛火×2、爆炒×1、斩×3、片×2、加柴×2。原先的默认起手牌组（斩×3、片×2、颠勺×2、尝味×2、猛火×1）已并入快刀流，不再单独存在。</li>
          <li>挑行头在标题画面点「开始进山」之后、正式上山之前完成；结算后「再来一局」会回到挑行头这一步，可以换一套打法重开。</li>
        </ul>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">怎么玩（一页看完）</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>目标：</b>一局约 10–15 分钟。第一卷从山脚爬到青丘山顶，打赢九尾狐·白面，拿到第一张残页「白面九尾宴」；通关后解锁第二卷「雁荡山」，绝顶守关的是毕方·赤羽，赢了拿第二张残页「赤羽火枫宴」。生命归零就倒下重来——但图鉴和好评不会丢。</li>
          <li><b>挑行头：</b>每次进山前先在「备行头」里选一件厨具遗物（庖丁/大勺/文火）和一套开局牌组（快刀流/稳守流/猛火流），选完本局锁定。换个流派，就是完全不同的打法。</li>
          <li><b>地图：</b>10 个节点自下而上，只能往上走。共 5 处岔口二选一：节点 1、2 是战斗／奇遇，节点 4 是战斗／商店，节点 5 是商店／奇遇，节点 6 是篝火／奇遇；其余依次是篝火、精英；精英之后有一场「山神托梦」，再登顶打 Boss。同一局里，普通战斗的敌人不会重复——打过的异兽不会再冒出来第二次。</li>
          <li><b>战斗：</b>回合制卡牌。每回合体力回满 3 点，手牌补到 5 张。攻击牌点一下选中、再点一次它就打出去（也可以点异兽出招）；格挡、过牌这类牌点一下直接生效。异兽下一步要干嘛，头顶意图写得明明白白（蓄力类会写明下回合打多少），先看再打。格挡只挡当前这一轮，回合结束就清零，不留下回合。战斗日志保留最近 5 条，可以滚动回看。打赢了：贝币直接收好，食材从本场掉落里三选一挑一样带走（每样食材下面都写了「能做：……」），精英战再额外挑一样稀有食材，新牌三选一——也可以都不要，换 10 贝币。选过的奖励会打勾锁定，点过一次不能再点，不会重复领取。</li>
          <li><b>做菜：</b>食材从异兽身上掉（共 11 种）。篝火不二选一：先歇脚回 14 点生命（满血时歇脚不回血，改为得 1 个随机食材），再支锅做一道菜，两样都做（最多带 4 道）。战斗中点一下菜格就能吃，效果立刻生效——菜就是你的技能和装备。</li>
          <li><b>奇遇：</b>两卷共享共 30 个奇遇，每局最多遇上 4 个，而且不会重复。每个选择都真实生效：情报能让 Boss 开局就少血，兽夹能让下个敌人开局先掉血，狐狸面具能挡下 Boss 的第一次魅惑，抢的东西、欠的人情账，山都记着，后面会找回来。每个奇遇最多只有一个「不掺和」的选项，选了也不会白走一趟：临走得 5 贝币，或回 3 点生命，二选一。帮受伤的精卫包扎，她会记你的好——本局用精卫羽做的菜，效果都 +2（精卫的谢礼）。</li>
          <li><b>山神托梦：</b>精英战之后、登顶之前，山神会入梦把 Boss 的底细全交代清楚：第一卷是九尾狐（魅惑废掉你一张手牌、九尾连击 3 次每次 4 点、生命低于 30 进二阶段攻击 +2 并立即追加一次连击、每掉 20 点生命回 6 点血只回一次）；第二卷是毕方（火羽连击 2 次每次 6 点、每掉 15 点生命唤一只火鸦、生命低于 30 进二阶段攻击 +2）。梦里还会送你一样随机食材，还能就地做 1 道菜。记住他的话——吃饱了再上山顶。</li>
          <li><b>永久成长：</b>在篝火边做过的菜，永久记进标题画面的「图鉴」（22 道）。通关得 1 个好评，在标题画面兑换一个开局加成：+10 生命 / 多 20 贝币 / 多 1 张随机牌，同时只能生效一个，换新的顶替旧的。</li>
          <li><b>小灶指点：</b>第一局进山时，地图、战斗、奖励、篝火处共有五句指点，看完就不再弹；随时可跳过。局内顶栏有「玩法」按钮，随时能翻这本手札。</li>
        </ul>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">规矩（数值以此为准）</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>厨子生命 40，每回合体力回满 3 点，手牌 5 张；开局牌组三选一（各 10 张）：快刀流（斩×4、片×3、快刀×1、颠勺×2）、稳守流（颠勺×4、焖×2、尝味×2、斩×2）、猛火流（猛火×2、爆炒×1、斩×3、片×2、加柴×2）。厨具遗物三选一：菜刀「庖丁」所有攻击 +2、铁锅「大勺」每场战斗开始得 5 格挡、砂锅「文火」每回合回 2 生命。格挡只挡当前这一轮，回合结束清零。</li>
          <li>攻击牌：点一下选中，再点一次它就打出去（也可以点异兽出招）；其余牌点一下直接生效。敌人每回合要做什么，头顶意图写得明明白白。</li>
          <li>全卡池 40 张：战斗胜利后三选一拿新牌（30 张奖励池新牌），商店也能买到；三选一也可以都不要，换 10 贝币。新牌：炖（打 4 得 4 格挡）、煎（打 7，带着菜打 10）、蒸（6 格挡回 2 命）、腌（敌人攻击 -2 持续三回合）、卤（打 6，下回合多抽 1）、炸（打 5 两次，耗 2）、凉拌（抽 1 得 3 格挡）、红烧（打 13，耗 3）、清蒸（打 8，敌人伤过半回 5 命）、铁板（10 格挡）、砂锅（打 3 回 5 命）、蘸料（本回合攻击 +1，抽 1）、大火收汁（打 9，本回合已打过攻击牌则打 13，耗 2）、小火慢炖（5 格挡，下回合 +1 体力）、试菜（抽 2 弃 1）。</li>
          <li>菜 = 技能 = 装备：食材从异兽身上掉（共 11 种），胜利后从本场掉落池三选一（精英战额外再选一样稀有食材：九尾绒 / 旋龟甲）；在篝火边做菜，最多带 4 道；战斗中点菜格即可吃，吃完就没了。菜谱共 22 道，配方与效果都写在篝火做菜界面。新菜：鹿茸炖汤（鹿茸：回 10 命得 5 格挡）、蟠桃羹（蟠桃：回 8 命，下回合 +1 体力）、炖鹿肉（鹿茸＋蛊雕肉：本回合攻击 +5 得 5 格挡）、山珍拼盘（山菌＋鹿茸：抽 2 回 5 命）、蟠桃宴（蟠桃＋九尾绒＋精卫羽：回 12 命、得 8 格挡、抽 2）、全兽宴（蛊雕肉＋狍鸮爪＋文鳐鱼：本回合攻击 +8）。第二卷新菜：火鸦羽汤（火鸦羽：得 8 格挡，下回合 +1 体力）、笋片炒肉（雁荡笋＋蛊雕肉：本回合攻击 +4，抽 1）、笋汤（雁荡笋：抽 2）、雁荡全席（火鸦羽＋雁荡笋＋九尾绒：回 12 命、得 8 格挡、本回合攻击 +4）。新食材：鹿茸（白鹿、白鹿王掉）、蟠桃（奇遇与商店稀有货）、火鸦羽（火鸦掉、商店有售）、雁荡笋（奇遇与商店有售）。</li>
          <li>篝火：先歇脚回 14 点生命（满血时改为得 1 个随机食材），再支锅做一道菜，两样同时做，不二选一。山神托梦处也能就地做 1 道菜（需自带食材）。</li>
          <li>异兽谱共 22 种：文鳐鱼（16 命，咬 5，跃起后重咬 8）、蛊雕（22 命，啄 6，蓄力重击 10）、狍鸮（18 命，油爪抓 5 并让你下一回合手牌费用 +1）、山菌精（12 命，孢子 4 并使你下回合抽牌 -1）、赤鱬（20 命，尾击 7）、白猿（24 命，掷果 6，还会偷你 5 贝币）、山魈（26 命，吼叫让你下回合手牌 -1，爪击 7）、朱厌（30 命，重拳 9，蓄力后 13）、白鹿（20 命，角顶 5，掉鹿茸）、山猫（12 命，爪击 4，偶尔连抓 3+3）、青蛇（18 命，毒咬 4 并上毒：回合开始掉 3 血，持续两回合）、石猴（26 命，掷石 6，偶尔偷 5 贝币）；第二卷新面孔：火鸦（8 命，啄 3，掉火鸦羽）、赤狐（16 命，抓 5）、山猪（24 命，冲撞 7，蓄势后冲撞 10）、石像鬼（28 命，石拳 8，偶尔石化凝视使你下回合少抽 1 张）；精英：旋龟（38 命，自带 6 格挡，撞 7）、精英·朱厌（44 命，重拳 9，蓄力后 14）、精英·白猿王（40 命，掷果 6，偷 10 贝币）、精英·白鹿王（42 命，角顶 8，偶尔回 5 点生命）。</li>
          <li>奇遇共 30 个：受伤的精卫、山神的赌局、迷路的樵夫、土地庙的供品、卖炭翁、白猿献果、山间茶摊、山间哭声、赌鬼、破庙里的旧菜谱、采药人、山间石碑、迷雾、老猎人、山泉、倒下的石像、小狐狸、采花女、山神庙的签、受伤的旅人、会说话的石头、夜市小摊、老茶树、云海日出、迷路的猎户、山间瀑布、老樵夫的斧子、会唱歌的石头、夜市灯会、云海观星（后 6 个为第二卷新增，两卷共享）。新奇遇的账都真实生效：老猎人的兽夹（下个战斗敌人开局少 8 血）、弱点（敌人攻击 -2）；山泉水（下次篝火做的菜 +2）；老茶叶（下次篝火多回 6）；采花女的花（下个商店 9 折）；会说话的石头（Boss 开局少 5 血）；狐狸面具（Boss 第一次魅惑无效）；迷雾穿行一半机会撞上精英怪；迷路的猎户能买兽夹、讨教弱点；山间瀑布与夜市灯会能拿到雁荡笋。</li>
          <li>九尾狐·白面（45 命）：魅惑废牌、九尾连击 3 次每次 4 点；每掉 20 点生命回 6 点（只回一次）；生命低于 30 时进入二阶段：攻击 +2，并立即追加一次九尾连击。</li>
          <li>毕方·赤羽（45 命，第二卷 Boss）：火羽连击 2 次每次 6 点，间或赤羽重啄 9 点；每掉 15 点生命召唤一只火鸦（生命 8，啄 3 点，每回合行动一次，最多召唤 2 只）；生命低于 30 时进入二阶段：攻击 +2（连击每次 8 点、重啄 11 点）。</li>
          <li>图鉴与好评：做过的菜永久记进标题画面的「图鉴」；通关得 1 个好评，可在标题画面兑换一个开局加成（+10 生命 / 多 20 贝币 / 多 1 张随机牌），同时只能生效一个。</li>
        </ul>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">最终调校值（第三步定版）</h3>
        <p>
          设定没写死、或经第三步实机平衡收口的数值，最终定为：开局 30 贝币；战斗胜利贝币——普通 16–24、精英 32–42、Boss 60；
          商店牌价 35–55 贝币、食材 20 贝币（精卫羽 30、旋龟甲 35）；篝火歇脚回 14 点生命（有木柴再 +5）；
          九尾狐·白面生命 45（二阶段与回血机制不变，此为 Boss 强度调校，初版 60、经两轮收口至 45）。
          调校目标是：裸打（不做菜、不买牌）不稳赢、也不必输；做菜＋买牌备战后胜率明显提升；Boss 靠准备和打法赢，不靠运气。
          实测口径如实写在下面交付说明里——这仍是全山最硬的一关，胜负主要看你到山顶时还剩多少血、带没带菜。
          设定给定的牌、菜、敌人招式数值，一律未动。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">交付说明（玩家视角打磨第一轮）</h3>
        <p>
          本轮只修备战漏斗和手感，不加新系统：篝火回血 14 与做菜合并（进篝火先回血、再做菜，不再二选一）；
          战斗掉落食材改三选一（精英战额外再选一样稀有食材：九尾绒 / 旋龟甲）；菜格 3 → 4；
          精英战后、Boss 前新增「山神托梦」节点（地图共 10 个节点），梦里提点魅惑与连击、送 1 样随机食材；
          同一局两个奇遇必不重复，「不掺和」类选项一律改成小收益二选一（得 5 贝币 / 回 3 点生命）；
          新牌三选一可跳过换 10 贝币；楔子补师父遗言两句、Boss 放话补两句、胜利过场补「食肆亮灯」一段；
          Boss 战加登场演出、吃九尾宴加全屏金光；新手引导加第 4 步（第一次进篝火时弹，提醒 Boss 前吃饱）；
          帮精卫包扎后，本局用精卫羽做的菜效果 +2（精卫的谢礼）。九尾狐 45 血、二阶段、魅惑、连击、回血——全部未动。
        </p>
        <p>
          验证结果如实写：本轮实机完整跑了 2 局。第一局走备战路线——两场战斗自选食材、商店买蛊雕肉、
          两处篝火都回满血又做了菜、精英战额外拿到稀有食材九尾绒、托梦领了食材，带着两道菜登顶，
          倒在 Boss 面前（自动打法不会攒格挡挡连击，二阶段追加连击收了尾）。第二局走奇遇路线——
          土地庙与白猿献果两个不同奇遇都遇上了，「不掺和」的选项都换成了小收益；同样登顶，
          把九尾狐打到剩 11 点生命后倒下。结论：备战漏斗已经通了——两局到山顶时都带着菜、血也宽裕，
          不再是旧版「空手到 Boss 面前」的局面；但 Boss 仍是硬仗，自动打法两局都没赢，
          胜负看登顶时的血、菜和挡连击的时机。Boss 强度按本轮要求未动，等真人实测后再定。
        </p>
        <p>
          三处没验到，老实说：①九尾宴的金光演出——两局都没凑齐九尾宴（九尾绒要么靠奇遇提前拿到、
          要么精英战后才有，而最后一个篝火在精英战之前），已逐行核对代码，演出与已实机触发的 Boss 登场是同一套写法；
          ②精卫的谢礼——两局奇遇都没抽到受伤的精卫，标记置位与 +2 结算已逐行核对；
          ③新手引导第 4 步——测试账号已不是第一局（引导只在全新的第一局弹），代码已核对：
          接在原 3 步之后、第一次进篝火时弹。除此之外，本轮未发现其他问题。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">交付说明（玩家视角打磨第二轮）</h3>
        <p>
          本轮按实机 3 局全胜后的反馈改透明度和难度曲线：山神托梦把 Boss 机制全写明（魅惑废牌、九尾连击 3 次每次 4 点、
          生命低于 30 进二阶段攻击 +2 并立即追加一次连击、每掉 20 点生命回 6 点只回一次）；战斗日志保留最近 5 条可滚动；
          蓄力类意图写明下回合数值；撒盐牌面注明多段伤害每段 -3。普通怪生命 +2、攻击 +1，精英生命 +4，Boss 一字未动。
          半山腰（节点 2）改战斗／奇遇二选一，普通战斗同局不重复出怪。奖励点选后打勾变灰锁定、不能再点，
          精英稀有食材剔除刚拿过的同种（不再有「再来一份」式重复）。手牌改自适应重叠排列，5 张全显示。
          山神托梦可就地做 1 道菜；篝火满血歇脚改得 1 个随机食材。奇遇池 10 → 12（新增采药人、山间石碑），
          每个事件最多留一个「不掺和」选项。奖励食材加「能做：……」小字，顶栏加「玩法」按钮，引导加到 5 步，
          胜负结算都加本局统计（回合数、用菜数、击败敌人数、剩余生命、剩余贝币）。
        </p>
        <p>
          验证结果如实写：本轮实机完整跑了 2 局。第一局走备战路线——商店买牌买食材、精英战（精英·朱厌 44 命）拿到稀有食材、
          托梦里就地做了蛊雕炙肉，登顶后倒在 Boss 面前（开局不久查得 Boss 剩 33/45；自动打法不会攒格挡挡连击，
          没能撑到二阶段之后）。第二局走奇遇路线——三个奇遇互不重复（采药人、迷路的樵夫、白猿献果，新事件采药人实机触发，
          攀崖采药 -4 命换山菌 ×2 真实生效），精英是白猿王（40 命），托梦又做了一道菜，同样登顶倒下
          （开局不久查得 Boss 剩 38/45）。两局都没赢：Boss 仍是全山最硬的一关，数值按改单要求未动。
          另单独验了奖励锁定：点完食材立刻显示「✓ 已带走」并锁定，顶栏计数只 +1，没有重复领取；
          稀有步实机只出 2 个不重复选项。手牌 5 张截图确认完整显示、不截断；前期小怪加强后，
          自动打法到半山腰时已掉到 22/40，不再零伤过图。
        </p>
        <p>
          三处没实机触发到，老实说：①篝火满血得食材——两局进篝火时都带着伤，走的是回血分支，满血分支已逐行核对代码；
          ②新手引导第 3 步（奖励界面）——测试账号已不是第一局，引导只在全新的第一局弹，代码已核对；
          ③蓄力意图的「下回合重击」文案与撒盐新牌面——两局没抽到对应场面，意图文案与牌面文本已逐行核对。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">交付说明（内容加厚轮）</h3>
        <p>
          本轮不修毛病，只加内容量，目标是三局打下来不再觉得「怎么又是你」：奇遇 12 → 24（新增迷雾、老猎人、山泉、
          倒下的石像、小狐狸、采花女、山神庙的签、受伤的旅人、会说话的石头、夜市小摊、老茶树、云海日出，
          后果全部真实生效，每个事件最多一个「不掺和」选项且给小收益二选一）；卡牌 25 → 40（新增 15 张进奖励池与商店）；
          菜谱 12 → 18（新增 6 道，图鉴上限改 18），新食材鹿茸、蟠桃入列；敌人新增白鹿、山猫、青蛇（带毒）、石猴与
          精英·白鹿王（会回血），进同档随机池，并配了同风格的新立绘（白鹿王复用白鹿立绘）；
          地图新增两处岔路——乱石涧战斗／商店、望月台篝火／奇遇，全图共 5 处二选一，节点仍是 10 个，托梦位置不变。
          九尾狐 45 血、二阶段、魅惑、连击、回血——全部未动；已有牌、菜、事件、敌人的数值也一律未动。
        </p>
        <p>
          验证结果（2026-12-04 实机两局，不同路线）：第一局走战斗路线（溪涧、半山腰、乱石涧全选战斗，望月台选篝火）——胜，Boss 打到 0 血、自己剩 14 点生命。这一局新东西触发了一大串：新敌人青蛇（毒咬上毒、接下来两回合开始各掉 3 点，实机验过）、新精英白鹿王（42 血，中途舔伤回 5 点，实机验过）、新牌卤（下回合多抽 1 张，验过）／铁板／蒸／清蒸、新食材鹿茸（白鹿王掉 ×2）与蟠桃（商店 40 贝币稀有货）、新菜蟠桃羹（篝火）与蟠桃宴（托梦就地做，Boss 战里吃下回 12 生命、得 8 格挡、抽 2 张）。第二局走奇遇路线（四个岔口全选奇遇／商店）——倒在山顶，Boss 还剩 15 点生命：奇遇给的牌和食材撑不起 Boss 战，路上只打了一场精英，备战不足，这个结果如实记下。这一局触发了新事件「受伤的旅人」（没带山菌清汤时给药选项是灰的，选扶他下山扣 5 点生命、得了一张撒盐）；其余三个奇遇抽到的还是老事件（山间哭声、山神的赌局、白猿献果）——事件池扩到 24 之后，一局 4 个奇遇里能碰上 1 个新的，老面孔仍常见，这是池子大小的概率使然，不是没生效。本轮没触发到的新内容（两局都没碰上）：新事件迷雾、老猎人、山泉、倒下的石像、小狐狸、采花女、山神庙的签、会说话的石头、夜市小摊、老茶树、云海日出（共 11 个，池子 24 个、一局只抽 5 个，碰不全是常态，代码与选项后果都在，靠多打几局自然会遇到）；新敌人白鹿、山猫、石猴（普通池 12 种，一局普通战斗最多 3 场，没抽到）；新牌炖、煎、腌、炸、凉拌、红烧、砂锅、蘸料、大火收汁、小火慢炖、试菜（奖励与商店随机三选一，没轮到）；新菜鹿茸炖汤、炖鹿肉、山珍拼盘、全兽宴（食材没凑齐）。狐狸面具挡魅惑、兽夹、山泉水、老茶叶、石头讲古这些事件专属效果，也都随对应事件一起没触发到。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">交付说明（冲线轮）</h3>
        <p>
          本轮是冲线轮，不再修毛病，专攻「局与局之间不一样」：新增第二卷「雁荡山」（通关第一卷解锁，10 个节点同构，
          守关 Boss 毕方·赤羽）；进山前「备行头」——厨具遗物三选一（菜刀「庖丁」攻击 +2、铁锅「大勺」每场开场得 5 格挡、
          砂锅「文火」每回合回 2 生命）＋开局牌组三选一（快刀流／稳守流／猛火流），选完整局锁定；
          新奇遇 6 个进两卷共享池（总数 30）：迷路的猎户、山间瀑布、老樵夫的斧子、会唱歌的石头、夜市灯会、云海观星；
          新敌人火鸦、赤狐、山猪、石像鬼与第一卷老怪同池混抽，新食材火鸦羽、雁荡笋，新菜 4 道（图鉴上限 22）。
          九尾狐与已有牌、菜、事件、敌人的数值一律未动。
        </p>
        <p>
          验证结果（2026-12-04 实机完整跑 2 局＋1 次补验，两局都通关）：第一局第一卷（庖丁＋快刀流）——胜，登顶时 22 点生命、
          带着蛊雕炙肉、精卫羽汤、九尾宴三道菜，九尾狐二阶段追加连击一度把人打到 4 点生命，靠九尾宴（回 17、格挡 12，
          精卫的谢礼 +2 实机验过）撑住，第 2 回合收尾，自己剩 21 点生命；魅惑废牌、二阶段攻击 +2、回血 +6 只回一次都实机触发。
          第二局第二卷（文火＋快刀流）——胜，剩 26 点生命：毕方机制逐项验过——火羽连击一阶段每次 6 点、两段分打；
          生命跌破 30（累计掉 15 点）当场长鸣唤来一只火鸦（生命 8、每回合啄 3 点，可点选先打它）；
          同时进二阶段、攻击 +2（意图明写「实打 8」，结算也确实每段 8 点）；文火每回合回 2 点在整局多次实测，
          Boss 战里 23 → 25、16 → 18 两次跳点都在回合开始对上。厨具一局只能带一件，大勺另开一局第二卷补验：
          第一场战斗开场即有 5 点格挡，白鹿一记角顶被全额挡下、生命没掉。
        </p>
        <p>
          新事件抽到 2 个、后果都核对过：迷路的猎户选指路——得雁荡笋 ×1，下一场战斗白鹿的角顶标 5、实打 3（弱点 -2 生效）；
          云海观星选观星悟道——本局菜效 +1 用三道菜验过：狍鸮爪煲格挡 11（10 + 1）、笋片炒肉攻击 +5（4 + 1）、
          鹿茸炖汤回 11、格挡 6（10 + 1、5 + 1）。两处对不上／没验到的，老实说：①毕方的第二只火鸦没召出来——
          本局把毕方从 16 点生命打到 5 点时跨过了第二条 15 点线，但当时第一只火鸦还在场上，没见第二只；
          之后打落第一只、再补一刀到 1 点生命，也没补召，本局自始至终只出了 1 只火鸦，
          与托梦里「一共能唤两只」的说法对不上（像是火鸦位置只有一个、跨线时被占着就吞了），本轮只记录、未改；
          ②毕方的赤羽重啄（9 点、二阶段 11 点）没抽到——Boss 战 4 个回合它全用火羽连击；
          ③其余 4 个新事件（山间瀑布、老樵夫的斧子、会唱歌的石头、夜市灯会）两局没抽到（池子 30 个、一局只到访 2–4 个）；
          ④新敌人赤狐、山猪、石像鬼没抽到（火鸦是作为毕方召唤物验到的）；新菜火鸦羽汤、笋汤、雁荡全席没做成（火鸦羽没入手）。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">交付说明（舒适度调整）</h3>
        <p>
          本轮不改任何玩法与数值，只治「看着累、玩着累」：战斗界面整体收紧——异兽立绘从 240px 缩到 176px、
          战报框收矮、手牌与菜格变矮，手机上一屏基本能同时看全敌人、意图、自己的血量和手牌，不用再上下滚；
          动效减负——立绘漂浮改慢改浅（5.5 秒一个来回、只浮 3px）、选中手牌不再呼吸闪烁（改静态朱砂描边）、
          受击抖动与提亮都收小；音效换柔——出牌、受击、贝币、骰子、Boss 登场原来用的方波／锯齿波嗡嗡声
          全部换成三角波并降了音量，标题画面和顶栏还加了「音效／已静音」开关，不想听一键关掉；
          全局小字（战报、状态、说明）颜色加深一号，读着不费眼。牌、菜、敌人、Boss 的数值一个没动。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">交付说明（手感演出轮）</h3>
        <p>
          本轮专程去 TapTap 与 B 站实看《杀戮尖塔》《弈仙牌》《暖雪》《月圆之夜》《鬼谷八荒》的实机与宣传片，
          只补动态表现与手感，玩法与数值一个没动。出牌补齐「飞—落点—命中」三段：攻击牌点中目标后先沿弧线飞过去，
          落点处敌方亮一下，命中瞬间才结算并飘出大字；伤害飘字放大约两倍并分色——伤害红、治疗绿、格挡蓝，
          弹大后停一停、最后约半秒淡出。回合切换加居中金字横幅（「第 N 回合 · 你的回合」／「敌人的回合」），
          不再悄悄换边；战斗左下角加「本回合伤害」小面板，数字随每次命中实时累计跳动。
          奖励改成全屏暗场演出：戏台暗下、战利品在暗场中央陈列，新牌仍是原来的三选一（选项数量是玩法，没动），
          但改成三张卡并排立着选，选中一张、其余淡出后才收进牌组。战斗右上角加了动画开关：可切「加速」，
          有牌在飞时还能点「跳过动画」立刻落地结算，全部演出都压在一秒内。戏台背景加了一层极慢飘落的尘埃与横移薄雾。
          敌人意图在徽标之外另给一句大白话写在敌方身下——连击会把每下多少、一共多少写清，不用自己算。
          地图改成水墨大地图：远山剪影打底、左侧竖排大书法山名，厨具、牌组、进度列在左栏，路线在图上走。
          视频里听不清的按钮声、受击声与按压参数本轮没编、没动。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">老玩家视角第二轮（完整打完一局后改的）</h3>
        <p>
          这一轮从头完整打了一局，剩 8 点血通关，残页到手。先说上头的：篝火边把精卫羽做成汤、
          上山顶前一口吃下去格挡拉满，再一刀一刀砍，伤害大字往外跳、本回合伤害数字往上蹦，
          那个劲儿是真停不下来；奇遇每个选项把后果写得明明白白，包扎精卫还是拔她一根羽，
          选的时候心里有数，不用猜。无聊的也有：连着进两次山货摊，货架长长一串，
          买不起的也摆在那儿，离开的按钮还得滑到最底下才找得着。
        </p>
        <p>
          最想骂人的是战斗一屏装不下：怪在上头、手牌在下头，选中攻击牌还得往上滑去点怪，
          滑回来牌又容易误点取消；没选牌直接点怪，点了跟没点一样，一声不吭。
          备行头选完厨具和牌组，进山按钮在屏幕外；剧情点一句、按钮往下跑一截，还得追着滑。
          篝火只能做一道菜，之前没说清，做完才知道没第二道了；托梦也是，先收食材醒来，
          灶就没了，顺序没提醒。手滑点到结束回合、白送一回合，更是老玩家最怕的。
        </p>
        <p>
          这轮就改这些别扭的：战斗画面收紧，怪、手牌、结束回合尽量一屏看全，
          只剩两张手牌时牌也不再撑得老大；没选牌点怪会出声提醒先选牌；
          手里还有牌能打时，结束回合要点两次，防手滑。备行头、剧情、篝火、托梦、商店的
          主按钮都钉在屏幕底部，不用再追着滑；商店买不起的直接写还差多少贝币；
          篝火写明只能做一道，托梦提醒先做菜再收食材醒来。
          明天晚上还想不想打开？想——第二卷刚解锁，毕方还没打，图鉴也才集了一小半。
          玩法数值、后端、毕方和奖励的规矩，这轮一个没动。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">测试员视角第三轮 · 逐项验证表</h3>
        <p>
          这一轮不讲感受，只按清单逐项实测（390×844 手机屏，完整打了三局：一局倒在山顶、
          一局通关、加一局专验商店）。共 17 项：初测通过 14 项（82%），不通过 3 项，
          全部写了复现步骤并已修复，修复后复测 17/17 通过。没测到的单列在最后，不算通过。
        </p>
        <ul className="list-none space-y-1.5 pl-0 text-[15px]">
          <li>✗→✓ <b>战斗一屏看全</b>：初测不通过。复现：进战斗连打两张攻击牌，异兽立绘每打一下多叠一张（打三下叠三张），手牌和结束回合被顶出屏外；带 3 道菜进 Boss 战同样超屏。根因是立绘与命中闪光的 key 撞号。已修（key 加前缀、提醒与战报共用一槽、带菜/火鸦在场立绘缩小、结束回合吸底）；复测 5 场战斗结束回合底边都在 844 以内、立绘始终 1 张。</li>
          <li>✓ <b>没选牌点怪提醒</b>：点石猴出红字「先点一张攻击牌选中，再点石猴出招」。</li>
          <li>✓ <b>结束回合二次确认</b>：手里有牌时第一点只提醒并改按钮字，第二点才进敌方回合；另修了「先点结束、再打一张牌、再点结束直接白送」的边角。</li>
          <li>✓ <b>备行头主按钮吸底</b>：「背锅上山」钉在屏底（底边 826/844）。</li>
          <li>✓ <b>剧情主按钮吸底</b>：逐句点到最后，「继续前行」始终钉在屏底。</li>
          <li>✓ <b>篝火主按钮吸底</b>：「不做菜了，直接赶路」在屏内可见。</li>
          <li>✗→✓ <b>结果页主按钮吸底</b>：初测不通过。复现：托梦收下食材后，「继续赶路」在长页最底下，吸底被短父容器困住失效。已修，复测按钮钉在屏底（底边 826/844）。</li>
          <li>✓ <b>托梦主按钮吸底</b>：「收下山神的食材，醒来」钉在屏底。</li>
          <li>✓ <b>商店主按钮吸底</b>：「离开山货摊」钉在屏底。</li>
          <li>✓ <b>商店买不起显示差额</b>：剩 24 贝币时，40 贝币的牌写「还差 16 贝币」、55 贝币的写「还差 31 贝币」。</li>
          <li>✓ <b>篝火只能做一道</b>：界面写明「只能选一道」，做完直接进结果页，没有第二道；两处篝火各验一次。</li>
          <li>✗→✓ <b>托梦先做菜提醒</b>：初测不通过。复现：收下食材后灶还在、照样能做菜，提醒文案与实际不符；靠赠品才凑得出的菜也做不了。已修：赠品进梦就入背篓、梦里灶能直接用它做菜，醒来灶消失；复测先做菜再醒来，顺序成立。</li>
          <li>✓ <b>死按钮</b>：标题图鉴、手札、好评兑换、音效开关、动画加速、地图节点、奖励三选一逐个点过，都有反应。</li>
          <li>✓ <b>断点</b>：标题页桌面与手机两档无横向溢出（战斗桌面档未测，见下）。</li>
          <li>✓ <b>存档读写</b>：输一局进山次数 +1，通关后通关 +1、好评 +1、第二卷解锁，篝火做菜图鉴 1→4/22，好评兑换后余额 1→0 且加成生效。</li>
          <li>✓ <b>数值</b>：抽查无异常——庖丁加持下斩打 8、片打 6，石猴掷石 6，商店买牌 69→24 贝币，篝火歇脚回 14。</li>
          <li>✓ <b>结算与奖励到账</b>：输局结算统计齐全；通关局 Boss 前 60 贝币、结算 120（+60 到账），残页与好评都入账。</li>
        </ul>
        <p>
          <b>未测</b>（不写通过）：毕方第二只火鸦与奖励张数两件事按规矩没动、也没测；
          本轮路线没进奇遇，奇遇选项未测；第二卷战斗与火鸦在场时的一屏未测；战斗桌面档未测。
          玩法数值与后端这一轮一个没动，只修前端表现。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">老玩家视角第四轮（又完整打完一局后改的）</h3>
        <p>
          这一轮换回老玩家，从头完整打了一局：庖丁配快刀流，剩 28 点血通关九尾狐，
          第二卷解锁，图鉴集到 4/22。先说上头的：一回合把赤鱬秒了，清蒸、斩、斩，
          本回合伤害数字一路往上蹦；精英白猿王一回合打掉 28 点；上山顶前把旋龟甲汤和
          蜜汁烤肉一起吃下去，一张斩砍 14 点，三刀下去九尾狐就剩 9 点血——
          备了半山的菜在这一刻全兑现，那个劲儿是真停不下来。
          奇遇每个选项把后果写在脸上，奖励食材下面写着能做哪些菜，选的时候不用猜，这点一直好。
        </p>
        <p>
          无聊的是剧情：一句一句点，楔子、精卫、山神、白面放话，一局要点十几下，
          重开一局还得再点一遍，连个跳过都没有。商店货架十四件货一字排开，
          一屏只看得到五件，滑半天；我背篓里已经有几份食材，货架上也不标。
          托梦那页话又长，梦里能做菜的灶全在屏外，不往下滑根本不知道有这回事。
        </p>
        <p>
          没看懂、卡住的地方也有：备行头一屏只看得到一套牌组，我差点以为没得选，
          另外两套全被底下的按钮挡着。地图更别扭——每回一进地图，先看到山顶，
          我在哪、能点哪，全在屏外，每站都得下滑找按钮；节点名还断成两行，
          说明写两遍。牌面上斩写着造成 6 点，实际打 8 点、吃了菜打 14 点，
          算斩杀线全靠心算；精卫羽汤写得 8 点格挡、谢礼 +2，到底是 8 还是 10，
          也得猜。结算页说本局回合数 3，可我光 Boss 就打了 2 回合，整局少说 7 回合，
          这数字对不上。精英的稀有奖励只剩一个选项，还让我「再挑一样」，没得挑。
          结算页的「再来一局」也在屏外，赢了还得滑下去找。
        </p>
        <p>
          这轮就改这些：剧情加了跳过，还标着第几句；备行头六个选项一屏看全；
          进地图自动把你所在的站滚到眼前，节点名不断行、说明不重复；
          攻击牌牌面直接写实打多少，庖丁和吃菜的加成都算进去；
          菜的效果写加成后的总数，精卫羽汤就是得 10 点格挡，不用猜；
          商店和托梦都压紧了，货架标上你已有几份，托梦的灶不用滑太远就看得见；
          回合数按每个玩家回合实打实地数；稀有奖励只剩一个时改说「收下它」；
          结算页两个按钮钉在屏底。
          明天晚上还想不想打开？想——第二卷刚解锁，毕方还没打，图鉴才 4/22，
          好评还攒着 1 个没兑换，换个流派再打一局的心思已经有了。
          玩法数值、后端、毕方和奖励的规矩，这轮一个没动。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">测试员视角第五轮 · 逐项验证表</h3>
        <p>
          这一轮换测试员，按清单逐项实测：390×844 手机视口完整打了三局
          （两局通关九尾狐，一局专验手札与兑换）。
          初测 16 项通过 11 项（69%），不通过 5 项，逐项写复现步骤并修掉，
          修复后复测 16/16。没测到的写未测，不写通过。
        </p>
        <ul className="list-none space-y-1.5 pl-0">
          <li>✓ <b>剧情跳过</b>：楔子点「下一句」后跳过按钮标「第 2 / 6 句」，点跳过进山脚精卫、再跳过进地图；半山山神与 Boss 前白面放话同样可跳过。</li>
          <li>✓ <b>备行头六选项一屏看全</b>：六个选项底边最深 756，进山按钮底边 826，均在一屏内；切换厨具与牌组，确认按钮文案实时跟着变。</li>
          <li>✓ <b>地图自动滚到当前站</b>：九个节点逐站进图，当前站按钮直接可见，不用手动下滑。</li>
          <li>✓ <b>牌面写实打数</b>：庖丁加持下斩实打 8、片实打 6、快刀实打 5×2、清蒸实打 10，伤害逐项对上；吃了蜜汁烤肉与九尾宴后斩牌面变实打 17、片实打 15，也对上。</li>
          <li>✓ <b>菜效写加成后总数</b>：精卫谢礼与菜效 +1 叠加后，精卫羽汤写得 11 点格挡（含加成 +3）、蜜汁烤肉攻击 +7、九尾宴回 18、格挡 13、攻击 +9，吃下去逐项到账。</li>
          <li>✗→✓ <b>商店压紧并标已有份数</b>：份数与「还差 5 贝币」都对，但初测进商店时页面继承了地图的滚动位置，标题与头两件货在屏外（复现：地图自动滚到乱石涧后点「去山货摊逛逛」）。已修切屏回顶，复测商店从标题开始。</li>
          <li>✗→✓ <b>托梦压紧并标已有份数</b>：初测托梦做菜按钮只写「需」不写有几份（篝火写了）。已补「有 N 份」，复测九尾宴按钮写明三种食材各有 1 份。</li>
          <li>✓ <b>回合数实数</b>：三场战斗 2+2+2 回合，结算写本局回合数 6，对上；用菜数、击败敌人数、剩余生命与贝币也逐项对上。</li>
          <li>✓ <b>结算按钮吸底</b>：胜利结算「再来一局」底边 762、「回到标题」底边 826，一屏可见。</li>
          <li>✓ <b>死按钮扫查</b>：音效开关、图鉴、手札、好评兑换展开、选卷、备行头六选项、没选牌点怪的提示、商店买不起、好评不够报错、动画加速、状态小签，逐个点过都有反馈，无控制台报错。</li>
          <li>✗→✓ <b>局内开手札</b>：初测战斗中点顶栏「玩法」再返回，战斗被重置——青蛇血量 10 变回 18、手牌重洗、体力回满（复现：打青蛇一刀后开手札再返回）。手札已改覆盖层，复测石猴血量、手牌、弃牌原样保留，返回按钮也改叫「返回」。</li>
          <li>✓ <b>存档读写</b>：通关后标题画面通关 0→1、进山 1→2、图鉴 1→4/22、好评 0→1、第二卷解锁；复测局通关后历史通关 2、好评再 +1。</li>
          <li>✗→✓ <b>好评兑换刷新</b>：初测兑换「开局 +10 生命」后界面仍显示好评 1、按钮不变「生效中」，新开一局生命还是 40/40——服务端已扣费生效，客户端读的是旧账。已修兑换后写回最新战绩，复测显示好评 0、「生效中」，进山生命 50/50。</li>
          <li>✗→✓ <b>数值异常（动画加速连击）</b>：初测开加速时九尾狐二阶段追加连击 6×3 打在 13 点格挡上，应漏 5 点、实漏 0 点（格挡被三段重复计算）。已修格挡同步结算，复测同场景生命 50→45，正好漏 5 点。其余数值抽查无异常。</li>
          <li>✓ <b>奖励到账</b>：普通战斗 +20 贝币、精英 +41、跳过新牌 +10、Boss +60，食材、稀有食材、新牌、商店购买、篝火回血与满血歇脚食材，逐项入账。</li>
          <li>✓ <b>结算统计</b>：回合数、用菜数、击败敌人数、剩余生命、剩余贝币、历史通关、好评到账，逐项与实打对上。</li>
        </ul>
        <p>
          <b>未测</b>（不写通过）：毕方第二只火鸦与奖励三张/两张两件事按规矩没动、也没测；
          第二卷整局未测；条件牌（收汁、煎、大火收汁）的牌面实打条件切换未测——大火收汁拿到了但 Boss 战没抽上手；
          奇遇池其余事件与「不掺和」小收益二选一未测；败局结算吸底未测（本轮三局两胜一验）；
          桌面档未测。玩法数值与后端这一轮一个没动，只修前端表现。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">老玩家视角第六轮（换稳守流又完整打完一局）</h3>
        <p>
          这一轮换个没怎么玩过的打法：砂锅文火配稳守流，从头打到尾，
          剩 24 点血通关九尾狐。先说上头的，还是吃菜爆发那一下——
          精英朱厌 44 点血，我吃了全兽宴，爆炒实打 19、斩实打 15、再一斩，
          一回合就把它秒了，备了半山的菜全兑现，那几秒是真停不下来。
          Boss 二阶段追加连击扑上来的时候也紧张，格挡够不够、血漏几点，
          全在那一扑里见分晓。奇遇选项把后果写在脸上，精卫谢礼和菜效叠起来，
          选的时候心里有数，这点一直让人舒服。
        </p>
        <p>
          无聊的也真无聊：第一场打石猴打了整整 8 回合。稳守流手里全是格挡，
          好几个回合一张攻击牌都没有，只能把格挡牌一张张打出去腾位置，
          等下回合补牌，猴子还在那儿偷我贝币——那几分钟我真想切出去刷手机。
          剧情的「下一句」按钮每点一句就往下跑一截，手指得追着它；
          商店十四件货滑半天，买完东西提示一出来，整个货架还往下跳一截。
        </p>
        <p>
          没看懂的地方：体力剩几点，圆点看着都一样，得看旁边那个数字；
          篝火说生命 +14，我明明只回了 5 点就满了，数字对不上；
          满血吃百味羹，战报还说回 6 点生命；菜效写着「含加成 +3」，
          到底加在格挡上还是体力上，还得自己猜。
          手里没攻击牌的时候，提示还让我点攻击牌选中；
          结束回合第一次点完说再点一次，我愣了几秒再点，它又当第一次，
          提示还挂在那儿说再点一次，越点越糊涂。
          托梦更逗：山神送的食材明明已经在背篓里了，按钮还让我「收下」。
        </p>
        <p>
          最想骂的是带两道菜进 Boss 战：手牌被底下的「结束回合」盖得只剩牌顶，
          牌面写的啥根本看不见；托梦那页醒来按钮把做菜的选项全盖住，
          不下滑还以为没灶。顶栏还折成两行，把战斗往下顶。
        </p>
        <p>
          这轮就改这些，全是前端：战斗整体压紧，带菜进 Boss 战手牌也能一屏看全；
          剧情按钮从第一句起就钉在屏底，不用追；托梦的醒来按钮不再盖灶，
          话也改成食材已在背篓里；商店提示先占好位置，货架不再跳；
          篝火和吃菜的回血写实际回了多少，满血就明说没用上；
          菜效把加成写进每个数字里，比如格挡 11（8+3）；
          体力用掉的圆点变空心；手里没攻击牌时提示改说打格挡腾位置；
          结束回合的确认不再几秒就过期，上一回合的提醒也不带进新回合。
          明天晚上还想不想打开？想——第二卷毕方还没打，猛火流也没试过，
          爆发那一下的劲儿还在。就是稳守流前期太闷，下次我肯定换快刀或者猛火。
          玩法数值、后端、毕方第二只火鸦和奖励三张/两张，这轮一个没动。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">测试员视角第七轮 · 逐项验证表</h3>
        <p>
          这一轮换测试员，按清单逐项实测第六轮改过的内容：390×844 手机视口
          完整打了两局（一局通关九尾狐，一局打到精英），
          修复后又重开两局复测连点问题。
          初测 13 项通过 12 项（92%），不通过 1 项；修复后复测仍为 12/13，
          那 1 项的定位写在下面，不冒认通过。没测到的写未测，不写通过。
        </p>
        <ul className="list-none space-y-1.5 pl-0">
          <li>✓ <b>战斗压紧一屏看全</b>：无菜时结束回合底边 716；带 2 道菜进精英战底边 760、进 Boss 战底边 797；Boss 第二回合 6 张手牌时底边 832，均在 844 一屏内，手牌与结束回合同屏。</li>
          <li>✓ <b>顶栏单行</b>：生命、贝币、菜、玩法、音效一行不折，食材为第二行单行横滑，不再把战斗往下顶。</li>
          <li>✓ <b>剧情按钮钉屏底</b>：楔子三句、半山山神、山顶白面放话，「下一句」按钮均为 y=750、高 56，三句都在同一位置不跑。</li>
          <li>✓ <b>托梦醒来按钮不遮灶</b>：灶区按钮可见可点，醒来按钮文案已改「山神送的食材已在背篓里——想做菜先做，醒了就没灶了」；做完菜后醒来按钮略超屏（底边 871），下滑可点到。</li>
          <li>✓ <b>商店提示不顶货架</b>：买不起提示出现后首件货位置不动（y=261），提示写明差额与现有贝币。</li>
          <li>✓ <b>回血写实际数字</b>：篝火 29 点血歇脚写「生命 +11（歇脚本可回 14，血条先满了）」；满血吃文鳐鱼脍战报写「生命已满，回血没用上」。</li>
          <li>✓ <b>菜效写加成后总数</b>：精卫羽汤「得 10 点格挡（8+2）」；托梦九尾宴「回 17 点生命（15+2）、得 12 点格挡（10+2）、本回合攻击 +8（6+2）」；文鳐鱼脍「回 9 点生命（8+1）」。</li>
          <li>✓ <b>结束回合确认不再过期</b>：第一点出「还有牌能打 · 再点一次结束回合」后等 6 秒再点仍生效，敌方行动发生，新回合旧提醒已清。</li>
          <li>✓ <b>死按钮扫查</b>：标题音效、图鉴、好评兑换展开、选卷、备行头、剧情跳过、地图节点、战斗出牌、奖励三选一、商店购买、篝火做菜、托梦做菜与醒来、结算「再来一局/回到标题」，逐个点过均有反应，无控制台报错；唯一异常是下面那项连点。</li>
          <li>✓ <b>存档读写</b>：通关后标题画面通关 0→1、进山 1→2、图鉴 1→4/22、好评 0→1、第二卷解锁。</li>
          <li>✓ <b>数值抽查</b>：石猴掷石 6 点、被偷 5 贝币；精英奖励 41 贝币；Boss 二阶段回血 +6 只一次、追加连击 6×3 打在 10 点格挡上漏 8 点；吃菜后斩实打 12/16、快刀实打 13×2，均与庖丁 +2 和菜加成对上。</li>
          <li>✓ <b>结算与奖励到账</b>：本局回合数 6、用菜数 3、击败敌人数 3、剩余生命 37、剩余贝币 103（43+Boss 60）；普通奖励 17/20 贝币、精英 41、跳过新牌 +10、稀有单选文案「收下它」，逐项入账。</li>
          <li>✗ <b>商店买完立刻点离开，第一下没反应</b>（未通过清单唯一一项）：复现——商店买一件食材后紧接着点吸底的「离开商店继续赶路」，仍留在商店，再点一次才离开，两家商店各复现一次。隔离复测后定位：与买东西和状态无关——点买不起的牌只出提示后连点离开、篝火里先点音效再连点「不做菜，直接赶路」，同样第一下被吞；单独点、或作为一串连点的第一下点，都正常离开。判断为测试探针连点吸底按钮时滚动坐标失效，玩家手指点看得见的按钮不受影响。代码侧已做两处防御（切屏移出 setRun 更新函数、按钮加 touch-action: manipulation 防双击手势吞触摸），探针同批连点复测仍吞，故按实测口径记不通过，不写通过。</li>
        </ul>
        <p>
          <b>通过率</b>：初测 12/13（92%），修复后复测 12/13（92%）。
          <b>未通过清单</b>：仅上面连点离开 1 项，定位为探针坐标问题，
          玩家单点与间隔点均正常，代码防御已加。
        </p>
        <p>
          <b>未测</b>（不写通过）：好评兑换按钮本身（展开可见好评 1，按钮在屏外探针点不到，上一轮已验过、本轮不冒认）；
          战斗桌面档（探针切视口会重载回标题、当前局丢失）；
          第二卷整局；败局结算吸底；奇遇池其余事件与「不掺和」小收益二选一；
          条件牌牌面实打条件切换。
          毕方第二只火鸦与奖励三张/两张两件事按规矩没动、也没测。
          玩法数值与后端这一轮一个没动，只修前端表现。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">老玩家视角第八轮（换猛火流又完整打完一局）</h3>
        <p>
          这一轮带大勺、用猛火流，从头打到尾，剩 17 点血通关九尾狐，
          一共 8 个回合、吃了 3 道菜。先说上头的：猛火这套就是爽，
          精英朱厌 44 点血，两回合被我揍到只剩 4 点；
          Boss 那场我一度只剩 9 点血，连吃两道菜把血和攻击一起拉回来，
          最后收汁一刀收尾——备了半山的菜在山顶全兑现，那一下还是停不下来。
          大勺开场 5 点格挡也实在，石猴掷石、山猫爪击基本都被锅盖挡了。
        </p>
        <p>
          无聊的是商店。我连进了两家山货摊，第一家买了张斩，
          第二家钱不够买啥都差一点，十四件货从头滑到尾，
          最后空着手离开——那一分钟真想切出去刷手机。
          结算也一样：打赢了先看一大段话，战绩还在屏外，
          底下两个大按钮把最后一行字都盖住了。
        </p>
        <p>
          没看懂、或者说找不到的：我这局牌组里到底有啥，手机上根本看不到。
          地图左边那栏写着牌组，手机上是藏起来的；奖励挑新牌的时候，
          也不告诉我这张牌我已经有几张了——我在商店买的那张斩，
          猛火流起手本来就有三张，等于花 40 贝币买了个寂寞，我还是打完才反应过来。
          图鉴里没学会的菜全是问号，连该留什么食材都不知道，想凑都无从下手。
        </p>
        <p>
          最想骂的是两件小事。一是动画加速每场战斗都自动变回正常速度，
          我精英战刚开的加速，到了 Boss 战又得再点一次，场场如此。
          二是中途想弃局重开，找不到出口——这局开局再烂，也只能硬着头皮打完或者送死。
        </p>
        <p>
          这轮就改这些，全是前端：动画加速开一次就记住，下一场还是加速；
          顶栏加了「牌组」按钮，点开能看本局每张牌有几张，奖励挑新牌也写明已有几张；
          顶栏加了「弃局」，点两次确认就回标题，这局不记胜负；
          商店货架能筛「全部／只看牌／只看食材」，不用十四件滑到底；
          结算的图小了一号，战绩不用滑那么远；
          图鉴里没学会的菜给个食材提示，知道该留什么。
          明天晚上还想不想打开？想——第二卷毕方还没正经打过，
          图鉴也还差着一大半，有了食材提示正好去凑。
          玩法数值、后端、毕方第二只火鸦和奖励三张/两张，这轮一个没动。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">测试员视角第九轮 · 逐项验证表</h3>
        <p>
          390×844 手机档实机完整打了三局（一局专验弃局、一局通关九尾狐剩 29 血、
          修复后又通关一局剩 26 血），逐项打勾如下：
          初测 13 项测了、通过 9 项（69%），不通过 4 项修复后复测 13/13；
          未测数项如实标注，不冒认。
        </p>
        <ul className="list-none space-y-1.5">
          <li>✓ <b>动画加速开一次就记住</b>：第一场战斗开加速，第二场、精英、Boss 开场都显示「动画：加速中」，不用再点。</li>
          <li>✓ <b>顶栏「牌组」一览</b>：快刀流分组颠勺×2、快刀×1、片×3、斩×4 合计 10 张对上；地图和战斗中打开、关掉都回原界面，战斗手牌与敌人血量原样。</li>
          <li>✗→✓ <b>「弃局」两点确认</b>：初测不通过。复现：地图上点一次「弃局」变「真弃？再点」，不点第二次、直接进战斗，按钮还停在确认状态，之后误点一下整局就没了。已修切屏立刻复位、停原地 4 秒也复位；复测两种复位都生效，正常两点仍回标题且不记胜负（进山数不变）。</li>
          <li>✓ <b>奖励新牌写明已有几张</b>：三张新牌分别写已有 0/0/0，精英奖励里试味写已有 1 张（上一场刚拿的），非零计数也对。</li>
          <li>✓ <b>商店筛选</b>：「只看食材」剩 8 件食材、0 张牌；「只看牌」剩 6 张牌、0 件食材；「全部」14 件。买猛火扣 55 贝币、牌组 11→12 张。</li>
          <li>✗→✓ <b>结算图与战绩行</b>：图确实小了一号，但初测战绩行只露数字、标签被吸底按钮盖住，要滑下去才看全。已把战绩六格挪到剧情段落前面，复测首屏数字标签全露。</li>
          <li>✗→✓ <b>文字不被盖</b>：结算滑到底能看全，但截图发现手牌和奖励卡的类别字被费用菱形盖住一半（「攻击」只剩「击」）。已把类别字靠右、菱形下移一档，复测两处两字都露全。</li>
          <li>✓ <b>图鉴未解锁食材提示</b>：已解锁 1/22 显示菜名食材效果，未解锁 21 道只给「要用 X——凑齐了去篝火边试试」，不漏菜名效果。</li>
          <li>✓ <b>死按钮扫查</b>：图鉴、好评兑换展开与兑换、备行头、剧情跳过、地图节点、牌组、弃局、动画加速、战斗出牌、奖励三选一、商店筛选与购买、篝火做菜、奇遇选项、托梦做菜与醒来、结算两按钮，逐个点过均有反应，无控制台报错。</li>
          <li>✓ <b>存档读写</b>：弃局不记胜负；通关后通关 0→1、进山 1→2、图鉴 1→4/22、好评 0→1、第二卷解锁；好评兑换「开局 +10 生命」后余额 1→0、显示「生效中」。</li>
          <li>✓ <b>数值异常抽查</b>：Boss 二阶段追加连击 6×3 打在 5 点格挡上漏 13 点（32→19），回血 +6 只回一次（19→25），实打数与牌面一致，其余抽查无异常。</li>
          <li>✓ <b>结算与奖励到账</b>：普通奖励 22/16/20 贝币、精英 40、跳过新牌 +10、Boss +60（63→123、78→138 两局都对上）；结算回合数 7/8、用菜数、击败敌人数、剩余生命逐项与实打对上。</li>
          <li>✗→✓ <b>托梦文案（附带发现）</b>：在梦里用山神送的蛊雕肉做了炖鹿肉，醒来文案还说「背篓里那份蛊雕肉还在」，其实已经下锅。已改成「梦里就收进了背篓」，复测文案与背篓一致。</li>
        </ul>
        <p>
          <b>未测</b>（不写通过）：桌面档整局（本轮只在手机档实机打，桌面只看了标题画面）；
          毕方第二只火鸦、奖励三张/两张按禁区未动也未测；
          第二卷整局、败局结算首屏、奇遇池其余事件本轮没抽到。
          玩法数值与后端这轮一个没动，只动前端表现。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">老玩家视角第十轮（庖丁配猛火流，又完整打完一局）</h3>
        <p>
          这轮带庖丁、用猛火流，从头打到尾，剩 25 点血通关九尾狐，
          一共 9 个回合、吃了 3 道菜、击败 4 个敌人，兜里还剩 93 贝币。
          先说上头的，还是山顶那一下：我把蛊雕炙肉、旋龟甲汤、鹿茸炖汤一口气全吃了，
          爆炒一刀 16、猛火一刀 14，一回合打掉她 30 点血；
          她进二阶段立刻扑上来连打三下，被我 17 点格挡挡得只漏 1 点。
          备了半山的菜在山顶一次兑现，那种「这局成了」的感觉，还是停不下来。
          她魅惑废了我一张猛火，我也没慌，斩和片慢慢磨，最后剩她 7 点血一斩收尾。
        </p>
        <p>
          无聊的是开头和托梦。剧情我都看过好几遍了，跳过开场，马上又跳出来一段山脚剧情，
          还得再点一次跳过；一句剧情卡在屏幕上半截，按钮钉在最底下，中间空一大片，
          看着像页面没加载完。托梦也一样，山神三段话说完，做菜的灶还在屏幕外头，
          得往下滑才找得着——老玩家只想赶紧做完菜上山顶。
        </p>
        <p>
          没看懂的是飘字和牌面。我被石猴打 6 点、被旋龟撞 7 点，红色的「-6」「-7」
          却飘在异兽立绘头顶，第一眼还以为是我打中了它，低头一看自己的血条才反应过来。
          挑新牌的时候也别扭：快刀写着「造成 3 点伤害，两次」，可我带着庖丁，
          实际每段是 5 点；商店里斩写 6 点、猛火写 8 点，进了手牌又变成 8 点、10 点。
          同一张牌两个数，挑的时候还得自己在心里加二。
        </p>
        <p>
          最想骂的是战斗提示不说实话。体力都打到 0 了，手里只剩打不起的攻击牌，
          提示还让我「点一张攻击牌选中，再点异兽出招」；Boss 战里猛火被魅惑废了、
          体力也是 0，它又说「手里没攻击牌，打格挡腾位置」——我手里明明有牌，
          就是一张都打不出。还有 Boss 的名字被意图框挤得断成三截，
          「二阶段 · 攻击 +2」的牌子也挤成一团；菜都吃完了，菜格还让我「去篝火边做菜」，
          我正在山顶打架，上哪儿找篝火去。地图上「精卫谢礼」那个状态签，
          进图自动滚到当前站之后就被滚出屏幕了，想看还得往回滑。
        </p>
        <p>
          这轮就改这些，全是前端：飘字分边，谁掉血回血就飘在谁那边，
          我挨打会写「你 -6」飘在我血条这边；战斗提示按能不能真打出来说话，
          没牌打得出就老实说结束回合；带庖丁时，奖励、商店和牌组一览里的攻击牌
          都写明庖丁实打多少，条件牌写「起」不装固定数；
          Boss 名字和二阶段牌子不再挤断行；菜格空了就说这场没菜可吃；
          地图状态签钉在顶栏下面，滚到哪站都看得见；剧情那一句挪到屏幕中间，不再上头有字下头空着。
          明天晚上还想不想打开？想。猛火流这一套爆发打顺了是真爽，
          图鉴也还没凑满，第二卷毕方更没正经打过几回——就是开头跳剧情要跳两次，
          这毛病这轮没动，下次重开还得忍一下。
          玩法数值、后端、毕方第二只火鸦和奖励三张/两张，这轮一个没动。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">测试员视角第十一轮 · 逐项验证表</h3>
        <p>
          390×844 手机档实机完整打了一局（庖丁＋快刀流，剩 40 血通关九尾狐），
          逐项验证第十轮的六处改动，外加死按钮、断点、存档、数值、结算：
          初测 12 项通过 11 项（92%），不通过 1 项修复后复测 12/12；
          未测数项如实标注，不冒认。
        </p>
        <ul className="list-none space-y-1.5">
          <li>✓ <b>挨打飘字飘在自己血条边</b>：石猴掷石 6 点，红色「你 -6」飘在自己血条上方，生命 40→34 对上，不再飘在异兽头顶。</li>
          <li>✓ <b>战斗提示按打不打得出来说话</b>：体力打到 0、手里只剩两张打不起的颠勺时，提示是「这回合没牌打得出了——结束回合吧」，不再喊人点攻击牌。</li>
          <li>✓ <b>奖励/商店/牌组一览写明庖丁实打</b>：牌组一览快刀实打 5×2、片 6、斩 8；奖励清蒸实打 10、文火 5、红烧 15、卤 8；商店斩 8、猛火 10、文火 5、煎 12（带着菜），三处与手牌实打一致。</li>
          <li>✓ <b>Boss 名字和二阶段牌子一行显示</b>：「九尾狐·白面」一行不挤断；一刀 22 点把她压进二阶段后，「二阶段 · 攻击 +2」牌子也是一行，追加连击 6×3 被 22 点格挡挡剩 4 点格挡。</li>
          <li>✓ <b>地图状态签钉在顶栏下（吸顶）</b>：包扎精卫后「精卫谢礼」签钉在顶栏下（y=90）；页面往下滚约 130px，地图节点都上移了，签还停在 y=90；精英站、托梦站、山顶站都还看得见，点开详情正常。</li>
          <li>✓ <b>剧情单句居中</b>：楔子第一句卡片落在屏幕正中，不再上半截有字、下半截空着。</li>
          <li>✗→✓ <b>剧情跳过要跳两次</b>：初测不通过。复现：第 1 步开局进楔子，第 2 步点「跳过剧情」，跳出来的不是地图、是「山脚 · 精卫」，还得再点一次跳过才进地图。原因是开场跳过后山脚剧情还没播过、被自动顶出来。已修：跳过开场时山脚剧情一并算看过，一次跳过直接进地图；复测一次到位，且正常看完开场（点「继续前行」）的人山脚剧情照常播。</li>
          <li>✓ <b>死按钮扫查</b>：音效开关、图鉴、好评兑换展开、备行头、剧情跳过与下一句、地图节点、牌组一览、弃局两点确认、状态签详情、动画加速、战斗出牌、奖励挑选、商店筛选与购买、篝火与托梦做菜、奇遇选项、结算两按钮，逐个点过均有反应，无控制台报错。</li>
          <li>✓ <b>断点</b>：手机档 390×844 全程打通无横向溢出；桌面档 1440×900 标题画面无裁切、无不可达按钮（桌面档战斗本轮未测，见下）。</li>
          <li>✓ <b>存档读写</b>：通关后历史通关 0→1、进山 1→2、图鉴 1→4/22（蜜汁烤肉、精卫羽汤、九尾宴新记入）、好评 0→1、第二卷解锁，回标题都还在。</li>
          <li>✓ <b>数值异常抽查</b>：石猴 26 血吃 8+6+6 剩 6、本回合伤害面板 20；赤鱬 20 血吃清蒸 10 剩 10；旋龟开局 6 点格挡挡下第一刀、36/38；Boss 45 血吃 22 点剩 29（回血 +6 一次）、再吃 22 剩 7；吃三道菜攻击 +14、斩实打 22，逐项对上无异常。</li>
          <li>✓ <b>结算与奖励到账</b>：普通奖励 20/24 贝币（30→50→74）、精英 40（34→74）、商店买两样食材扣 40（74→34）、Boss +60（74→134）；结算回合数 6、用菜 3、击败 4、剩余生命 40、剩余贝币 134，与实打逐项对上。</li>
        </ul>
        <p>
          <b>未测</b>（不写通过）：桌面档战斗与整局（本轮桌面只看了标题画面）；
          毕方第二只火鸦、奖励三张/两张按禁区未动也未测；
          第二卷整局、败局结算、奇遇池其余事件本轮没抽到；
          好评兑换按钮本轮只展开看了、没真兑换（上一轮验过）。
          玩法数值与后端这轮一个没动，只动前端表现。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">老玩家视角第十二轮（大勺配稳守流，又完整打完一局）</h3>
        <p>
          这局带大勺、用稳守流，剩 17 点血通关九尾狐，19 个回合、吃了 3 道菜。
          先说上头的：半山腰抽到火候，一发 12 点把文鳐鱼打到只剩 4 血，两回合收工，
          那种「这牌没白拿」的感觉一下就上来了。Boss 战更爽——蜜汁烤肉、精卫羽汤、
          旋龟甲汤三道菜连吃，火候实打 18 点，一刀削掉她小半管血，格挡还叠到 27，
          二阶段追加连击打在身上跟挠痒痒似的。攒了一路的菜在山顶一次吃光，
          这游戏最勾人的就是这一口。
        </p>
        <p>
          无聊的是稳守流的前半程。第一场石猴打了 7 个回合，好几回合整手全是颠勺和焖，
          一张攻击牌都没有，只能一层层叠格挡——都叠到 15 点了，石猴才打 6 点，
          我还在那儿一张张往外打格挡牌，纯属打发时间。精英白猿王也一样，
          两回合没攻击牌，刀工都打出去了才发现手里没牌可加劲，白给。
          这种回合我真想切出去刷两下手机。
        </p>
        <p>
          没看懂的地方也有：血条看着跟空的一样，满血 40/40，条里却没什么红色，
          第一眼还以为自己快死了，后来才发现是条本身没上色。还有格挡够不够挡，
          每次都得自己拿意图的数字跟格挡比一比，叠多了浪费、叠少了挨打，全靠心算。
        </p>
        <p>
          别扭的是点按。攻击牌要点两下——先点牌、再点怪，手指在屏幕上上下跑，
          一场战斗打十几张牌就是十几次来回。篝火做菜也一样，菜卡那么大一张，
          只有右上角一小块红按钮能点，戳在卡面上没反应。托梦醒来还得再点一次
          「继续赶路」，中间那段话把 Boss 底细又念了一遍，听得耳朵起茧。
        </p>
        <p>
          明天晚上还想不想打开？想。第二卷雁荡山刚解锁，毕方还没打过；
          好评也攒了 1 个，能换开局加成；厨具和牌组还有好几种搭配没试。
          只要别再让我整手格挡牌干等，我能再爬一座山。
        </p>
        <p>
          这轮就改上面这些别扭的：血条把红色补回来，满血一眼看得出来；
          敌人意图句直接说清格挡够不够挡、还差几点，够了就不用再叠；
          选中的攻击牌再点一次自己就打出去，不用再去点怪（想打火鸦还是点火鸦）；
          刀工、蘸料手里没攻击牌时先拦一下，提醒别白给，再点一次才真打；
          篝火菜卡整张都能点；托梦点「醒来」直接赶路，不再多点一次。
          玩法数值、后端、毕方第二只火鸦、奖励三张/两张，这轮一个没动。
        </p>
      </section>

      <section className="mt-6 space-y-2 text-[16px] leading-relaxed">
        <h3 className="font-hand text-2xl font-bold text-[#c8432b]">测试员视角第十三轮 · 逐项验证表</h3>
        <p>
          390×844 手机档实机完整打了两局（大勺＋稳守流剩 5 血、庖丁＋快刀流剩 21 血，
          都通关九尾狐），桌面档另验标题与战斗，逐项验证第十二轮的六处改动，
          外加死按钮、断点、存档、数值、结算：
          初测 15 项通过 12 项（80%），不通过 3 项修复后复测 15/15；
          未测数项如实标注，不冒认。
        </p>
        <ul className="list-none space-y-1.5">
          <li>✓ <b>血条补回红色</b>：第一场石猴 26/26、自己 40/40，敌我两条都是红色满条，截图一眼分得清满血；桌面档战斗同验。</li>
          <li>✗→✓ <b>敌人意图句写明格挡够不够挡</b>：初测不通过。有格挡时是对的（5 点格挡对掷石 6 写「还差 1 点才挡得住」、叠到 10 点写「这一下打不穿」、Boss 连击 18 对 11 格挡写还差 7），但两种情况不写——复现一：第 2 回合格挡清零，意图句只说「它打算对你造成 6 点伤害」，没说没格挡；复现二：打山菌精，孢子 4 点，打出颠勺有 5 点格挡，意图句仍只说少抽 1 张，不说打不穿。已修：无格挡写「这一下会实打实打掉 X 点生命」，油爪/孢子/毒咬这类带伤意图也补格挡句。复测石猴无格挡写打掉 6 点、山菌精孢子无格挡写打掉 4 点、有 5 点格挡写打不穿。</li>
          <li>✓ <b>选中的攻击牌再点一次自己就打出去</b>：斩选中后再点一次斩，石猴 26→20、本回合伤害面板 6、体力 3→2；两局多场战斗都这么出牌，没再点过异兽。</li>
          <li>✓ <b>刀工没攻击牌时先提醒别白给</b>：精英白猿王战先打掉爆炒和快刀，手里只剩两张刀工，点刀工被拦下——「等一下：这回合手里没有打得出的攻击牌，『刀工』打出去就白给了。真要打，再点一次。」附带发现提醒的「再点一次」确认跨回合不复位（手牌跨回合保留，确认也跟着留），已改成新回合清掉；复测局没再抽到刀工，这一条未实机复测，见下。</li>
          <li>✓ <b>篝火菜卡整张可点</b>：点菜卡正中央（卡面 175×106，不是右上角「做这道」小红钮）就做成了精卫羽汤，第二处篝火点卡面做狍鸮爪煲，两局多次都成。</li>
          <li>✓ <b>托梦醒来直接赶路</b>：梦里做完菜点「醒来，继续赶路」，直接进山顶放话剧情、再到山顶地图，中间没有「继续赶路」结果页，两局都是。</li>
          <li>✓ <b>死按钮扫查</b>：音效开关、图鉴、手札与返回、好评兑换展开/兑换/不够报错、选卷、备行头、剧情跳过、地图节点、牌组一览与返回、玩法覆盖层、弃局两点确认、动画加速、战斗出牌与吃菜、奖励挑选、商店购买与离开、篝火与托梦做菜、奇遇选项、结算回标题，逐个点过均有反应，无控制台报错。</li>
          <li>✗→✓ <b>断点</b>：手机档两局全程打通无横向溢出；桌面档 1440×900 标题无裁切、战斗一屏看全。初测不通过一处：桌面战斗左侧竖排敌人名签压在生命数字和血条上。已把名签下移，复测截图名签落在立绘左侧空白处，不再压血条。</li>
          <li>✓ <b>存档读写</b>：第一局通关后历史通关 0→1、进山 1→2、图鉴 1→3/22、好评 0→1、第二卷解锁；第二局通关后通关 2、进山 3、图鉴 4/22，回标题都还在。</li>
          <li>✓ <b>数值异常抽查</b>：斩打 6、带庖丁斩 8/片 6/快刀 5×2；精英旋龟撞 7 加敌攻 +2 实打 9、5 点格挡还差 4；Boss 二阶段连击 6×3=18，格挡 11 还差 7、21 打不穿；商店两张刀工各 35 贝币，贝币 91→21，逐项对上无异常。</li>
          <li>✓ <b>结算与奖励到账</b>：普通奖励 16/24/17 贝币、精英 38/39、Boss +60（两局结算贝币 84→144、50→110）；结算回合数 20/8、用菜 3/3、击败 3/4、剩余生命 5/21，与实打逐项对上。</li>
          <li>✗→✓ <b>出牌文案与新操作一致</b>：初测不通过。手札「怎么玩」「规矩」两处和新手引导还写着「攻击牌先点选手牌、再点异兽出招」，跟第十二轮改的复点出牌对不上。已改成「点一下选中、再点一次它就打出去（也可以点异兽出招）」，复测打开手札两处都是新文案；引导文案同步改了，但第一局引导本轮没再触发，未实机看。</li>
          <li>✓ <b>剧情跳过一次到位</b>：开局楔子点「跳过剧情」直接进地图，没有再顶出山脚剧情（第十一轮修复的回归）。</li>
          <li>✓ <b>好评兑换与加成带入</b>：兑换「开局多 20 贝币」好评 1→0、按钮变「生效中」，下一局进山贝币 50（30+20）；好评不够时点兑换明说差几个，不装死。</li>
          <li>✓ <b>弃局出口</b>：地图上点一次弃局变「真弃？再点」，进战斗后确认已复位；桌面档真弃两点回标题，历史战绩不变、不记胜负。</li>
        </ul>
        <p>
          <b>未测</b>（不写通过）：败局结算本轮没倒下；第二卷整局没打；
          蘸料的提醒没抽到（只测了刀工），刀工提醒跨回合复位修复后没再抽到刀工复测；
          托梦不做菜直接醒、篝火菜格满了点菜卡，本轮没碰上；
          奇遇池其余事件、商店买完立刻连点离开（第七轮遗留）本轮未连点复测；
          毕方第二只火鸦、奖励三张/两张按禁区未动也未测。
          玩法数值与后端这轮一个没动，只动前端表现。
        </p>
      </section>
    </div>
  );
}

// ================= 地图 =================
const NODE_ICON: Record<string, React.ReactNode> = {
  start: <MapPin className="h-6 w-6" />,
  battle: <Swords className="h-6 w-6" />,
  event: <Sparkles className="h-6 w-6" />,
  campfire: <Flame className="h-6 w-6" />,
  shop: <Store className="h-6 w-6" />,
  elite: <Swords className="h-6 w-6" />,
  dream: <Moon className="h-6 w-6" />,
  boss: <Sparkles className="h-6 w-6" />,
};

function MapScreen({
  run,
  nodes,
  onEnterBattle,
  onEnterEvent,
  onEnterCampfire,
  onEnterShop,
  onEnterDream,
}: {
  run: RunState;
  nodes: typeof MAP_NODES;
  onEnterBattle: (nodeIndex: number) => void;
  onEnterEvent: (nodeIndex: number) => void;
  onEnterCampfire: (nodeIndex: number) => void;
  onEnterShop: (nodeIndex: number) => void;
  onEnterDream: (nodeIndex: number) => void;
}) {
  const cur = run.nodeIndex;
  const ordered = [...nodes].reverse();
  const v2 = run.volume === 2;
  const deckStyleName = DECK_STYLES.find((d) => d.id === run.deckStyle)?.name ?? "";
  const [openStatusId, setOpenStatusId] = useState<string | null>(null);
  // 进地图先把「你在这里」滚到眼前：路线自下而上排，当前站多半在屏外，不该让玩家每站下滑找按钮
  const curNodeRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    curNodeRef.current?.scrollIntoView({ block: "nearest" });
  }, [cur]);
  const bossName = v2 ? "毕方" : "九尾狐";
  // 13 条状态横幅收成一行 chips；3 条 Boss 减血合并成一条。状态都从 run 派生，消耗后 chip 立即消失。
  const bossCut =
    (run.flags.bossWeakened ? 10 : 0) + (run.flags.bossIntel ? 5 : 0) + (run.flags.stoneLore ? 5 : 0);
  const bossCutSources: string[] = [];
  if (run.flags.bossWeakened) bossCutSources.push("樵夫的情报 -10");
  if (run.flags.bossIntel) bossCutSources.push("茶摊听来的消息 -5");
  if (run.flags.stoneLore) bossCutSources.push("石头讲的古 -5");
  interface StatusChip {
    id: string;
    label: string;
    detail: string;
    icon: React.ReactNode;
    bad?: boolean;
  }
  const statuses: StatusChip[] = [];
  if (bossCut > 0)
    statuses.push({
      id: "bossCut",
      label: `Boss 少 ${bossCut} 血`,
      detail: `Boss 开局共少 ${bossCut} 点生命（${bossName}）：${bossCutSources.join("、")}。`,
      icon: <Swords className="h-4 w-4" />,
    });
  if (run.flags.charcoal)
    statuses.push({
      id: "charcoal",
      label: "好炭",
      detail: "背篓里有卖炭翁的好炭：下次篝火做菜，额外得 1 个随机食材。",
      icon: <Flame className="h-4 w-4" />,
    });
  if (run.dishBoost > 0)
    statuses.push({
      id: "dishBoost",
      label: `菜效 +${run.dishBoost}`,
      detail: `旧菜谱在怀：本局所有菜的效果数值 +${run.dishBoost}。`,
      icon: <BookOpen className="h-4 w-4" />,
    });
  if (run.jingweiThanks)
    statuses.push({
      id: "jingweiThanks",
      label: "精卫谢礼",
      detail: "精卫的谢礼：本局用精卫羽做的菜（精卫羽汤、精卫羽酒、九尾宴），效果 +2。",
      icon: <Sparkles className="h-4 w-4" />,
    });
  if (run.flags.enemyAtkBonusNext)
    statuses.push({
      id: "enemyAtkBonusNext",
      label: "敌攻 +2",
      detail: "精卫还记着恨：下一场战斗，敌人攻击 +2。",
      icon: <Swords className="h-4 w-4" />,
      bad: true,
    });
  if (run.flags.enemyAtkCutNext)
    statuses.push({
      id: "enemyAtkCutNext",
      label: "敌攻 -2",
      detail: "老猎人的弱点图在手：下一场战斗，敌人攻击 -2。",
      icon: <Swords className="h-4 w-4" />,
    });
  if (run.flags.trapNext)
    statuses.push({
      id: "trapNext",
      label: "兽夹 -8 血",
      detail: "兽夹已下好：下一场战斗开局，敌人先少 8 点生命。",
      icon: <MapPin className="h-4 w-4" />,
    });
  if (run.flags.springWater)
    statuses.push({
      id: "springWater",
      label: "山泉水",
      detail: "水壶里装着山泉水：下次篝火做的那道菜，效果 +2。",
      icon: <CookingPot className="h-4 w-4" />,
    });
  if (run.flags.teaLeaves)
    statuses.push({
      id: "teaLeaves",
      label: "老茶叶",
      detail: "背篓里有老茶叶：下次篝火歇脚，多回 6 点生命。",
      icon: <Sparkles className="h-4 w-4" />,
    });
  if (run.flags.foxMask)
    statuses.push({
      id: "foxMask",
      label: "狐狸面具",
      detail: "包里有张狐狸面具：Boss 战里，第一次魅惑对你无效。",
      icon: <Sparkles className="h-4 w-4" />,
    });
  if (run.flags.shopDiscountNext)
    statuses.push({
      id: "shopDiscountNext",
      label: "商店 9 折",
      detail: "鬓边别着采花女的花：下个商店给你打 9 折。",
      icon: <Store className="h-4 w-4" />,
    });
  const openStatus = statuses.find((st) => st.id === openStatusId) ?? null;
  return (
    <div className="anim-rise mx-auto max-w-2xl px-4 pb-8 pt-3 sm:px-5">
      <p className="text-[14px] text-[#66583f]">自下而上登山，朱砂圈处就是你现在的位置。</p>
      {statuses.length > 0 && (
        <div className="sticky top-[86px] z-20 -mx-1 mt-3 rounded-2xl bg-[#f4ecd9]/95 px-1 py-1 backdrop-blur">
          <div className="flex gap-2 overflow-x-auto pb-1" aria-label="当前状态，可横向滑动">
            {statuses.map((st) => (
              <button
                key={st.id}
                type="button"
                aria-expanded={openStatusId === st.id}
                aria-label={`查看状态详情：${st.label}`}
                onClick={() => {
                  sfx.click();
                  setOpenStatusId((curId) => (curId === st.id ? null : st.id));
                }}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[14px] font-bold ${
                  st.bad
                    ? "border-[#c8432b]/50 bg-[#f7e3dc] text-[#c8432b]"
                    : "border-[#5b7a6e]/40 bg-[#f3ead6] text-[#5b7a6e]"
                } ${openStatusId === st.id ? "ring-2 ring-[#c98f1f]" : ""}`}
              >
                {st.icon}
                {st.label}
              </button>
            ))}
          </div>
          {openStatus && (
            <div
              role="dialog"
              aria-label={`状态详情：${openStatus.label}`}
              className="anim-rise absolute inset-x-0 top-full z-20 mt-1 rounded-2xl border-2 border-[#ddd0b4] bg-[#fbf6ea] px-4 py-3 shadow-[0_14px_30px_rgba(46,42,38,0.25)]"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-hand text-[19px] font-bold">{openStatus.label}</span>
                <button
                  type="button"
                  aria-label="关闭状态详情"
                  onClick={() => setOpenStatusId(null)}
                  className="inline-flex min-h-[36px] shrink-0 items-center rounded-full bg-[#f3ead6] px-3 text-[14px] font-bold text-[#66583f]"
                >
                  关闭 ✕
                </button>
              </div>
              <p className="mt-1 text-[15px] leading-relaxed">{openStatus.detail}</p>
            </div>
          )}
        </div>
      )}
      {/* 水墨大地图：远山剪影＋淡日打底，左侧竖排大书法山名＋随身行头列表，路线在图上走（学《鬼谷八荒》的地图排版） */}
      <div className="gold-frame relative mt-3 overflow-hidden rounded-[28px] border-2 border-[#d8c69a] shadow-[0_18px_36px_rgba(84,66,38,0.18)] [background:linear-gradient(175deg,#fdf6e3_0%,#f7efdb_55%,#f1e4c6_100%)]">
        <div aria-hidden className="absolute right-10 top-7 h-16 w-16 rounded-full bg-[#e8c877]/40" />
        <svg aria-hidden viewBox="0 0 600 220" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-52 w-full">
          <path d="M0 148 L90 82 L160 130 L250 58 L330 126 L420 72 L500 122 L600 68 L600 220 L0 220 Z" fill="rgba(91,122,110,0.15)" />
          <path d="M0 176 L110 116 L210 160 L320 102 L430 156 L520 118 L600 154 L600 220 L0 220 Z" fill="rgba(91,122,110,0.21)" />
          <path d="M0 200 L140 156 L280 190 L420 150 L600 186 L600 220 L0 220 Z" fill="rgba(46,42,38,0.09)" />
        </svg>
        <div className="relative flex gap-3 px-3 py-4 sm:gap-5 sm:px-5">
          <div className="flex w-11 shrink-0 flex-col items-center sm:w-24">
            <div className="v-text font-hand text-[38px] font-black leading-tight text-[#2e2a26] sm:text-[54px]">{v2 ? "雁荡山" : "青丘山"}</div>
            <div className="v-text font-hand mt-3 text-[14px] font-bold tracking-[0.4em] text-[#96690f]">登山路</div>
            <div className="mt-5 hidden w-full border-t border-[#ddd0b4] pt-3 text-center sm:block">
              <div className="text-[11px] font-bold tracking-[0.25em] text-[#877653]">厨 具</div>
              <div className="font-hand mt-0.5 text-[17px] font-bold leading-tight">
                {RELICS[run.relic].name} · {RELICS[run.relic].item}
              </div>
              <div className="mt-3 text-[11px] font-bold tracking-[0.25em] text-[#877653]">牌 组</div>
              <div className="font-hand mt-0.5 text-[17px] font-bold leading-tight">{deckStyleName}</div>
              <div className="mt-1 text-[12px] text-[#66583f]">共 {run.deck.length} 张</div>
              <div className="mt-3 text-[11px] font-bold tracking-[0.25em] text-[#877653]">进 度</div>
              <div className="mt-0.5 text-[13px] font-semibold text-[#66583f]">
                已登 {cur} / {nodes.length - 1} 站
              </div>
            </div>
          </div>
          <div className="relative min-w-0 flex-1">
            <div
              className="absolute bottom-6 left-[22px] top-6 w-[3px] rounded"
              aria-hidden
              style={{ backgroundImage: "repeating-linear-gradient(to bottom, rgba(194,64,42,0.45) 0 7px, rgba(194,64,42,0) 7px 14px)" }}
            />
            <div className="flex flex-col gap-2.5">
          {ordered.map((node) => {
            const done = node.index < cur;
            const isCur = node.index === cur;
            return (
              <div key={node.index} ref={isCur ? curNodeRef : undefined} className="relative flex items-start gap-3">
                <div
                  className={`z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 shadow-[0_6px_14px_rgba(84,66,38,0.2),inset_0_1px_0_rgba(255,255,255,0.4)] ${
                    node.kind === "boss"
                      ? "border-[#e8c877] text-[#fff8ec] [background:linear-gradient(160deg,#d95f43,#a93420)]"
                      : isCur
                        ? "border-[#c2402a] bg-[#fffaf0] text-[#c2402a] ring-4 ring-[#c2402a]/20"
                        : done
                          ? "border-[#e8c877]/70 text-[#fff8ec] [background:linear-gradient(160deg,#5d8572,#3f6152)]"
                          : "border-[#ddd0b4] bg-[#f3ead6] text-[#877653]"
                  }`}
                >
                  {NODE_ICON[node.kind]}
                </div>
                <div className={`flex-1 rounded-2xl border px-4 py-2.5 ${isCur ? "panel !border-[#c2402a] shadow-[0_12px_24px_rgba(176,58,36,0.18)]" : done ? "border-[#e2d3b3] bg-[#fffaf0]/55 opacity-75" : "border-[#e2d3b3] bg-[#fffaf0]/70"}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-hand shrink-0 whitespace-nowrap text-[20px] font-bold">{node.label}</span>
                    <span className="break-keep text-right text-[12px] leading-snug text-[#66583f]">{done ? "已走过" : isCur ? "你在这里" : node.sub}</span>
                  </div>
                  {isCur && node.index === 1 && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterBattle(1);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877]/70 px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#3d574c,0_8px_16px_rgba(62,94,80,0.28)] [background:linear-gradient(170deg,#5d8572,#3f6152)]"
                      >
                        {v2 ? "⚔ 进灵峰打异兽" : "⚔ 进溪涧打异兽"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterEvent(1);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877] px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#96690f,0_8px_16px_rgba(150,105,15,0.28)] [background:linear-gradient(170deg,#dda93a,#b57f16)]"
                      >
                        ✦ 进林子碰奇遇
                      </button>
                    </div>
                  )}
                  {isCur && node.index === 5 && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterShop(5);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877]/70 px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#3d574c,0_8px_16px_rgba(62,94,80,0.28)] [background:linear-gradient(170deg,#5d8572,#3f6152)]"
                      >
                        ⚖ 去山货摊逛逛
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterEvent(5);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877] px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#96690f,0_8px_16px_rgba(150,105,15,0.28)] [background:linear-gradient(170deg,#dda93a,#b57f16)]"
                      >
                        ✦ 走小路碰奇遇
                      </button>
                    </div>
                  )}
                  {isCur && node.index === 2 && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterBattle(2);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877]/70 px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#3d574c,0_8px_16px_rgba(62,94,80,0.28)] [background:linear-gradient(170deg,#5d8572,#3f6152)]"
                      >
                        ⚔ 迎战异兽
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterEvent(2);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877] px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#96690f,0_8px_16px_rgba(150,105,15,0.28)] [background:linear-gradient(170deg,#dda93a,#b57f16)]"
                      >
                        ✦ 钻林子碰奇遇
                      </button>
                    </div>
                  )}
                  {isCur && node.index === 4 && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterBattle(4);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877]/70 px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#3d574c,0_8px_16px_rgba(62,94,80,0.28)] [background:linear-gradient(170deg,#5d8572,#3f6152)]"
                      >
                        ⚔ 迎战异兽
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterShop(4);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877] px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#96690f,0_8px_16px_rgba(150,105,15,0.28)] [background:linear-gradient(170deg,#dda93a,#b57f16)]"
                      >
                        ⚖ 去山货摊逛逛
                      </button>
                    </div>
                  )}
                  {isCur && node.index === 6 && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterCampfire(6);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877]/70 px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#3d574c,0_8px_16px_rgba(62,94,80,0.28)] [background:linear-gradient(170deg,#5d8572,#3f6152)]"
                      >
                        生火扎营
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEnterEvent(6);
                        }}
                        className="min-h-[52px] rounded-xl border border-[#e8c877] px-2 text-[15px] leading-tight font-bold text-[#fff8ec] shadow-[0_4px_0_#96690f,0_8px_16px_rgba(150,105,15,0.28)] [background:linear-gradient(170deg,#dda93a,#b57f16)]"
                      >
                        ✦ 望月台下碰奇遇
                      </button>
                    </div>
                  )}
                  {isCur && node.kind === "battle" && node.index !== 1 && node.index !== 2 && node.index !== 4 && (
                    <div className="mt-3">
                      <BigButton color="cinnabar" onClick={() => onEnterBattle(node.index)} ariaLabel={`进入战斗：${node.label}`}>
                        迎战异兽
                      </BigButton>
                    </div>
                  )}
                  {isCur && node.kind === "campfire" && node.index !== 6 && (
                    <div className="mt-3">
                      <BigButton onClick={() => onEnterCampfire(node.index)} ariaLabel={`在${node.label}扎营`}>
                        生火扎营
                      </BigButton>
                    </div>
                  )}
                  {isCur && node.kind === "dream" && (
                    <div className="mt-3">
                      <BigButton onClick={() => onEnterDream(node.index)} ariaLabel="在山神庙前入梦">
                        在庙前小憩，入梦
                      </BigButton>
                    </div>
                  )}
                  {isCur && node.kind === "elite" && (
                    <div className="mt-3">
                      <BigButton color="cinnabar" onClick={() => onEnterBattle(node.index)} ariaLabel="挑战精英异兽">
                        挑战精英异兽
                      </BigButton>
                    </div>
                  )}
                  {isCur && node.kind === "boss" && (
                    <div className="mt-3">
                      <BigButton
                        color="cinnabar"
                        onClick={() => onEnterBattle(node.index)}
                        ariaLabel={v2 ? "登顶挑战毕方赤羽" : "登顶挑战九尾狐白面"}
                      >
                        {v2 ? "登顶！挑战毕方·赤羽" : "登顶！挑战九尾狐·白面"}
                      </BigButton>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ================= 奇遇 =================
/** 「无事发生」类选项的替代：临走得一点小意思，二选一（5 贝币 / 回 3 点生命） */
function ConsolationChoice({ onCoins, onHeal }: { onCoins: () => void; onHeal: () => void }) {
  const btn =
    "w-full rounded-2xl border-2 border-[#c98f1f] bg-[#fdf6e0] px-4 py-3 text-left shadow-[0_3px_0_#cbbd9c] transition active:translate-y-0.5";
  return (
    <div className="anim-rise mt-4">
      <p className="text-[15px] font-semibold text-[#66583f]">临走还有一点小意思，挑一样收下：</p>
      <div className="mt-2 flex flex-col gap-3">
        <button type="button" className={btn} onClick={onCoins}>
          <span className="text-[17px] font-bold">得 5 贝币</span>
          <span className="block text-[14px] text-[#66583f]">小钱也是钱，买食材刚好</span>
        </button>
        <button type="button" className={btn} onClick={onHeal}>
          <span className="text-[17px] font-bold">回 3 点生命</span>
          <span className="block text-[14px] text-[#66583f]">歇口气，伤处没那么疼了</span>
        </button>
      </div>
    </div>
  );
}

function EventScreen({
  run,
  eventId,
  apply,
  onDone,
  onEliteBattle,
}: {
  run: RunState;
  eventId: EventId;
  apply: (fn: (r: RunState) => RunState) => void;
  onDone: () => void;
  onEliteBattle: () => void;
}) {
  const [outcome, setOutcome] = useState<string | null>(null);
  // 奇遇文案里的 Boss 名按 run.volume 取：第一卷九尾狐，第二卷毕方
  const [passPick, setPassPick] = useState(false); // 选了「不掺和」类选项，转入小收益二选一
  const [mistBattle, setMistBattle] = useState(false); // 迷雾：撞上精英怪，转入战斗
  const [dice, setDice] = useState<{ player: number; god: number } | null>(null);
  const [cryStep, setCryStep] = useState(false); // 山间哭声：是否已走近
  const [rps, setRps] = useState<{ me: number; ghost: number; log: string[]; done: boolean }>({
    me: 0,
    ghost: 0,
    log: [],
    done: false,
  });

  const choiceBtn =
    "w-full rounded-2xl border-2 border-[#5b7a6e] bg-[#fbf6ea] px-4 py-3 text-left shadow-[0_3px_0_#cbbd9c] transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none";

  let body: React.ReactNode = null;

  if (eventId === "jingwei") {
    const hasYukuai = run.dishes.includes("yukuai");
    body = (
      <>
        <img src={imgJingwei} alt="受伤的精卫" className="mx-auto w-52 rounded-[24px] border-2 border-[#ddd0b4]" />
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 受伤的精卫</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          草丛里扑棱着一只小鸟，花纹斑斓、红喙白腹——是精卫。她的翅膀被树枝划伤了，正眼泪汪汪地看着你……和你腰间的药布。
        </p>
        {!outcome ? (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({
                  ...r,
                  hp: Math.max(1, r.hp - 5),
                  ingredients: { ...r.ingredients, jingweiyu: r.ingredients.jingweiyu + 2 },
                  jingweiThanks: true,
                }));
                setOutcome("你撕下药布替她包扎好。精卫抖抖翅膀，从尾巴上啄下两根最漂亮的羽毛塞给你，叽叽喳喳地道谢：「往后你拿我的羽毛做菜，都算我请的——管够！」（生命 -5，精卫羽 ×2；精卫的谢礼：本局用精卫羽做的菜效果 +2）");
              }}
            >
              <span className="text-[17px] font-bold">帮她包扎</span>
              <span className="block text-[14px] text-[#66583f]">费些药布和力气：生命 -5，得精卫羽 ×2；她道谢：本局精卫羽做的菜效果 +2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({
                  ...r,
                  ingredients: { ...r.ingredients, jingweiyu: r.ingredients.jingweiyu + 1 },
                  flags: { ...r.flags, enemyAtkBonusNext: true },
                }));
                setOutcome("你手快，拔了她一根羽毛就走。精卫气得直跳脚——这梁子结下了。（精卫羽 ×1；她记恨：下一场战斗敌人攻击 +2）");
              }}
            >
              <span className="text-[17px] font-bold">拔她一根羽就走</span>
              <span className="block text-[14px] text-[#66583f]">得精卫羽 ×1，但她记恨：下个战斗敌人攻击 +2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={!hasYukuai}
              onClick={() => {
                sfx.eat();
                apply((r) => ({
                  ...r,
                  dishes: r.dishes.filter((d, i) => !(d === "yukuai" && i === r.dishes.indexOf("yukuai"))),
                  dishBonus: r.dishBonus.filter((_, i) => i !== r.dishes.indexOf("yukuai")),
                  ingredients: { ...r.ingredients, jiuweirong: r.ingredients.jiuweirong + 1 },
                }));
                setOutcome("精卫把鱼脍吃得一干二净，眼睛都亮了。她飞上枝头，衔下一根不知从哪儿收着的白色绒毛送你——是九尾绒！（消耗文鳐鱼脍，得九尾绒 ×1）");
              }}
            >
              <span className="text-[17px] font-bold">请她吃文鳐鱼脍</span>
              <span className="block text-[14px] text-[#66583f]">
                {hasYukuai ? "消耗一道文鳐鱼脍，她会回赠九尾绒" : "需要先带着一道文鳐鱼脍（现在没有）"}
              </span>
            </button>
          </div>
        ) : (
          <OutcomeBox text={outcome} onDone={onDone} />
        )}
      </>
    );
  }

  if (eventId === "dice") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🎲
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 山神的赌局</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          路边石龛里坐着位白胡子山神，正拿两颗骰子打发时间。他抬眼笑你：「厨子，掷骰子比大小，敢不敢？
          你点数大，赢 40 贝币；我大，你输 20。平局重掷，不偏不倚，五五开。」
        </p>
        {!outcome && !passPick ? (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.dice();
                const r = diceDuel();
                setDice(r);
                if (r.win) {
                  apply((run0) => ({ ...run0, coins: run0.coins + 40 }));
                  sfx.coin();
                  setOutcome(`骰子骨碌碌停下——你 ${r.player} 点，山神 ${r.god} 点。山神抚须大笑，数出 40 贝币拍在你手里。（+40 贝币）`);
                } else {
                  apply((run0) => ({ ...run0, coins: Math.max(0, run0.coins - 20) }));
                  setOutcome(`骰子骨碌碌停下——你 ${r.player} 点，山神 ${r.god} 点。山神眯眼收钱：「愿赌服输，厨子。」（-20 贝币）`);
                }
              }}
            >
              <span className="text-[17px] font-bold">跟他赌一把</span>
              <span className="block text-[14px] text-[#66583f]">掷骰子比大小：赢 +40 贝币，输 -20 贝币（胜率 50%）</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不赌，赶路要紧</span>
              <span className="block text-[14px] text-[#66583f]">不受激将——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        ) : !outcome && passPick ? (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你拱拱手：「小本生意，赌不起。」山神也不恼，笑呵呵塞给你 5 贝币当茶水钱。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你拱拱手告辞。山神指了指石龛旁的山泉，你捧了几口，凉丝丝的，精神一振。（回 3 点生命）");
            }}
          />
        ) : (
          <>
            {dice && (
              <div className="mt-4 flex items-center justify-center gap-4 text-center">
                <div className="rounded-2xl bg-[#f3ead6] px-5 py-3">
                  <div className="text-[13px] text-[#66583f]">你</div>
                  <div className="font-hand text-4xl font-bold">{dice.player}</div>
                </div>
                <div className="font-hand text-2xl text-[#66583f]">比</div>
                <div className="rounded-2xl bg-[#f3ead6] px-5 py-3">
                  <div className="text-[13px] text-[#66583f]">山神</div>
                  <div className="font-hand text-4xl font-bold">{dice.god}</div>
                </div>
              </div>
            )}
            <OutcomeBox text={outcome!} onDone={onDone} />
          </>
        )}
      </>
    );
  }

  if (eventId === "woodcutter") {
    const hasZhirou = run.dishes.includes("zhirou");
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🪓
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 迷路的樵夫</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          一个樵夫背着捆柴在岔口团团转，见了你像见了救星：「后生，我砍完柴找不着下山的路了！」
        </p>
        {!outcome ? (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.coin();
                apply((r) => ({ ...r, coins: r.coins + 15 }));
                setOutcome("你给他指了下山的路。樵夫千恩万谢，硬塞给你 15 贝币当谢礼。（+15 贝币）");
              }}
            >
              <span className="text-[17px] font-bold">给他指路</span>
              <span className="block text-[14px] text-[#66583f]">得 15 贝币谢礼</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={!hasZhirou}
              onClick={() => {
                sfx.eat();
                apply((r) => ({
                  ...r,
                  dishes: r.dishes.filter((d, i) => !(d === "zhirou" && i === r.dishes.indexOf("zhirou"))),
                  dishBonus: r.dishBonus.filter((_, i) => i !== r.dishes.indexOf("zhirou")),
                  flags: { ...r.flags, bossWeakened: true },
                }));
                setOutcome(
                  run.volume === 2
                    ? "炙肉一下肚，樵夫的话匣子就开了：「绝顶那只独脚鸟？它那只独脚旧伤未愈，怕疼！你照那儿招呼，开局就能占便宜。」（消耗蛊雕炙肉；Boss 战开局，毕方少 10 点生命）"
                    : "炙肉一下肚，樵夫的话匣子就开了：「山顶那狐狸？她左后腿旧伤未愈，怕疼！你照那儿招呼，开局就能占便宜。」（消耗蛊雕炙肉；Boss 战开局，九尾狐少 10 点生命）",
                );
              }}
            >
              <span className="text-[17px] font-bold">请他吃蛊雕炙肉</span>
              <span className="block text-[14px] text-[#66583f]">
                {hasZhirou ? "消耗一道蛊雕炙肉，换 Boss 的弱点情报" : "需要先带着一道蛊雕炙肉（现在没有）"}
              </span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, flags: { ...r.flags, hasFirewood: true, shopPriceUpNext: true } }));
                setOutcome("你抽走他半捆柴转身就走。樵夫在背后跳脚大骂，山里的摊贩都是他亲戚——这事儿怕是要传开了。（得木柴：下个篝火多回 5 点生命；但下个商店涨价 20%）");
              }}
            >
              <span className="text-[17px] font-bold">抢他的柴</span>
              <span className="block text-[14px] text-[#66583f]">得木柴（篝火多回 5 生命），但下个商店涨价 20%</span>
            </button>
          </div>
        ) : (
          <OutcomeBox text={outcome} onDone={onDone} />
        )}
      </>
    );
  }

  if (eventId === "tudi") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🏯
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 土地庙的供品</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          半山腰有座小小的土地庙，香炉里三炷香，供桌上摆着果子糕点——都是山民供的。土地公的泥像笑眯眯地看着你。
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 10}
              onClick={() => {
                sfx.coin();
                const a = randomIngredient();
                let b = randomIngredient();
                while (b === a) b = randomIngredient(); // 两样回礼必须是不同的食材
                apply((r) => ({
                  ...r,
                  coins: r.coins - 10,
                  ingredients: {
                    ...r.ingredients,
                    [a]: r.ingredients[a] + 1,
                    [b]: r.ingredients[b] + 1,
                  },
                }));
                setOutcome(`你恭恭敬敬奉上 10 贝币，磕了个头。香灰无风自动，供桌下滚出两样山珍——${INGREDIENTS[a].name}和${INGREDIENTS[b].name}，像是土地公的回礼。（-10 贝币，随机食材 ×2）`);
              }}
            >
              <span className="text-[17px] font-bold">供奉 10 贝币</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 10 ? "贝币不够（现在不足 10）" : "得随机食材 ×2"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({
                  ...r,
                  coins: r.coins + 15,
                  flags: { ...r.flags, enemyAtkBonusNext: true },
                }));
                setOutcome("你左右看看没人，把供品一扫而空，糕点里还包着 15 贝币。只是……背后总觉得有双眼睛盯着。山里的异兽，鼻子都灵。（+15 贝币；下个战斗敌人攻击 +2）");
              }}
            >
              <span className="text-[17px] font-bold">偷吃供品</span>
              <span className="block text-[14px] text-[#66583f]">得 15 贝币，但下个战斗敌人攻击 +2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">磕头就走</span>
              <span className="block text-[14px] text-[#66583f]">什么都不拿——土地公许会给点回礼：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你规规矩矩磕了个头，起身要走——供桌角骨碌碌滚下 5 贝币，像是土地公的回礼。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你规规矩矩磕了个头。起身时一阵山风拂过，疲乏散了些。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "charcoal") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🛒
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 卖炭翁</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          山道上，一位卖炭翁推着满满一车炭上坡，车轮陷在泥里，老汉急得直擦汗。他抬头看你：「后生，搭把手？」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 15}
              onClick={() => {
                sfx.coin();
                apply((r) => ({ ...r, coins: r.coins - 15, flags: { ...r.flags, charcoal: true } }));
                setOutcome("你买下一捆上好的果木炭。卖炭翁千恩万谢：「这炭火旺烟少，做菜最香！」下次在篝火边做菜，火力足，还能多燎出一份食材。（-15 贝币）");
              }}
            >
              <span className="text-[17px] font-bold">买他的炭（15 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 15 ? "贝币不够（现在不足 15）" : "下次篝火做菜时，额外得 1 个随机食材"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, hp: Math.max(1, r.hp - 3), coins: r.coins + 20 }));
                setOutcome("你撸起袖子帮他把车推上坡，累出一身汗，手臂也酸了。老汉过意不去，硬塞给你 20 贝币。（生命 -3，+20 贝币）");
              }}
            >
              <span className="text-[17px] font-bold">帮他推车</span>
              <span className="block text-[14px] text-[#66583f]">生命 -3，得 20 贝币</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不理他</span>
              <span className="block text-[14px] text-[#66583f]">赶自己的路——路上也许有点小收获：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你快步走了过去。没走多远，脚边踢到一个小布包——5 贝币，不知是谁掉的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你装作没看见，快步走了过去。在山道边歇了口气，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "ape") {
    const hasDish = run.dishes.length > 0;
    body = (
      <>
        <img src={imgBaiyuan} alt="献果的白猿" className="mx-auto w-52 rounded-[24px] border-2 border-[#ddd0b4]" />
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 白猿献果</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          一只白猿从树上荡下来，拦在你面前，双手捧着一颗红彤彤的野果，吱吱叫着往你怀里塞——它好像闻到了你锅里的香味。
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.eat();
                const ing = randomIngredient();
                apply((r) => ({
                  ...r,
                  hp: Math.min(r.maxHp, r.hp + 5),
                  ingredients: { ...r.ingredients, [ing]: r.ingredients[ing] + 1 },
                }));
                setOutcome(`你接过果子咬了一口，甘甜解乏。白猿又从树洞里摸出一份${INGREDIENTS[ing].name}送你，这才满意地荡走。（回 5 生命，得${INGREDIENTS[ing].name} ×1）`);
              }}
            >
              <span className="text-[17px] font-bold">收下果子</span>
              <span className="block text-[14px] text-[#66583f]">得随机食材 ×1，回 5 点生命</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={!hasDish}
              onClick={() => {
                sfx.eat();
                const dishId = run.dishes[0]!;
                const card = drawRewardCards(1)[0]!;
                apply((r) => ({
                  ...r,
                  dishes: r.dishes.slice(1),
                  dishBonus: r.dishBonus.slice(1),
                  deck: [...r.deck, card],
                }));
                setOutcome(`你把${DISHES[dishId].name}分给白猿。它吃得抓耳挠腮，转身从树洞里掏出一张油乎乎的纸片塞给你——竟是一招「${CARDS[card].name}」的运刀图！（消耗${DISHES[dishId].name}，新牌「${CARDS[card].name}」加入牌组）`);
              }}
            >
              <span className="text-[17px] font-bold">教它做菜</span>
              <span className="block text-[14px] text-[#66583f]">
                {hasDish ? `消耗一道${DISHES[run.dishes[0]!].name}，它送你一张随机新牌` : "需要先带着任意一道菜（现在没有）"}
              </span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">拒绝</span>
              <span className="block text-[14px] text-[#66583f]">不贪嘴——白猿也许会塞点别的：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你摆摆手没要果子。白猿急得直摆手，又从树洞里摸出 5 贝币硬塞给你，这才荡回树上。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你摆摆手没要果子，却在树荫下坐了一会儿。凉快得很，伤处也不那么疼了。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "tea") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🍵
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 山间茶摊</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          转过山弯，一间草棚茶摊飘着茶香。老板是个耳背的老头，见了你直招手：「歇歇脚吧，山顶那位，可不好伺候。」
        </p>
        {!outcome ? (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 10}
              onClick={() => {
                sfx.eat();
                apply((r) => ({ ...r, coins: r.coins - 10, hp: Math.min(r.maxHp, r.hp + 8) }));
                setOutcome("一碗粗茶下肚，浑身都暖过来了，伤口也不那么疼了。（-10 贝币，回 8 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">喝茶（10 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 10 ? "贝币不够（现在不足 10）" : "回 8 点生命"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, flags: { ...r.flags, bossIntel: true } }));
                setOutcome(
                  run.volume === 2
                    ? "老板讲起古来：「赤羽年轻时跟人打赌输了，落下个毛病——开打前总要先抖抖火羽，那会儿下手最虚！」这情报，值钱。（Boss 战开局，毕方少 5 点生命）"
                    : "老板讲起古来：「白面年轻时跟人打赌输了，落下个毛病——开打前总要先伸个懒腰，那会儿下手最虚！」这情报，值钱。（Boss 战开局，九尾狐少 5 点生命）",
                );
              }}
            >
              <span className="text-[17px] font-bold">听老板讲古</span>
              <span className="block text-[14px] text-[#66583f]">得 Boss 情报：Boss 战开局 Boss 少 5 点生命</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.eat();
                apply((r) => ({
                  ...r,
                  hp: Math.min(r.maxHp, r.hp + 8),
                  flags: { ...r.flags, shopPriceUpNext: true },
                }));
                setOutcome("老板大方地记了账。可这山里的摊贩都是亲戚——你赊账的事，怕是已经传到山货摊去了。（免费回 8 点生命；下个商店涨价 20%）");
              }}
            >
              <span className="text-[17px] font-bold">赊账喝茶</span>
              <span className="block text-[14px] text-[#66583f]">免费回 8 点生命，但下个商店涨价 20%</span>
            </button>
          </div>
        ) : (
          <OutcomeBox text={outcome} onDone={onDone} />
        )}
      </>
    );
  }

  if (eventId === "cry") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🌿
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 山间哭声</h2>
        {!outcome && !passPick && !cryStep && (
          <>
            <p className="mt-2 text-[16px] leading-relaxed">
              路边的灌木丛里，传来一阵细细的哭声，呜呜咽咽的，不像是人。过去看看，还是绕开？
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <button
                type="button"
                className={choiceBtn}
                onClick={() => {
                  sfx.select();
                  setCryStep(true);
                }}
              >
                <span className="text-[17px] font-bold">过去看看</span>
                <span className="block text-[14px] text-[#66583f]">哭声里说不定有故事</span>
              </button>
              <button
                type="button"
                className={choiceBtn}
                onClick={() => {
                  sfx.select();
                  setPassPick(true);
                }}
              >
                <span className="text-[17px] font-bold">绕路走</span>
                <span className="block text-[14px] text-[#66583f]">不看热闹——路上也许有点小收获：5 贝币，或回 3 点生命</span>
              </button>
            </div>
          </>
        )}
        {!outcome && !passPick && cryStep && (
          <>
            <p className="mt-2 text-[16px] leading-relaxed">
              拨开灌木——是一只腿上带伤的小妖，毛茸茸的一团，怀里还紧紧抱着一撮白色绒毛。它看见你，哭得更凶了。
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <button
                type="button"
                className={choiceBtn}
                onClick={() => {
                  sfx.select();
                  apply((r) => ({
                    ...r,
                    hp: Math.max(1, r.hp - 5),
                    ingredients: { ...r.ingredients, jiuweirong: r.ingredients.jiuweirong + 1 },
                  }));
                  setOutcome("你撕下衣角给它包好伤口，又分了它半块干粮。小妖止住哭，把怀里的绒毛塞给你——是九尾绒！原来是它从山顶捡的。（生命 -5，得九尾绒 ×1）");
                }}
              >
                <span className="text-[17px] font-bold">帮它疗伤</span>
                <span className="block text-[14px] text-[#66583f]">生命 -5，得九尾绒 ×1</span>
              </button>
              <button
                type="button"
                className={choiceBtn}
                onClick={() => {
                  sfx.eat();
                  apply((r) => ({
                    ...r,
                    ingredients: { ...r.ingredients, shanjun: r.ingredients.shanjun + 1 },
                  }));
                  setOutcome("你分了它半块干粮。小妖狼吞虎咽吃完，领你到一棵老树下——树根边长着一丛肥嫩的山菌，它指了指，又指指你，意思是：都归你了。（得山菌 ×1）");
                }}
              >
                <span className="text-[17px] font-bold">分它半块干粮</span>
                <span className="block text-[14px] text-[#66583f]">它会领你去采一丛山菌：得山菌 ×1</span>
              </button>
            </div>
          </>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你转身赶路。没走多远，草丛边滚出 5 贝币，不知是哪只小妖掉的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你转身赶路，在溪边洗了把脸。凉水一激，精神好了些。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "ghost") {
    const playRps = (hand: RpsHand) => {
      if (rps.done) return;
      const g = rpsRandom();
      const res = rpsJudge(hand, g);
      sfx.dice();
      let me = rps.me;
      let gh = rps.ghost;
      let line = `你出${RPS_LABEL[hand]}，赌鬼出${RPS_LABEL[g]}——`;
      if (res === "win") {
        me += 1;
        line += "你赢了这一局！";
        sfx.select();
      } else if (res === "lose") {
        gh += 1;
        line += "赌鬼赢了这一局。";
        sfx.hurt();
      } else {
        line += "平局，不算，重来。";
      }
      const doneNow = me >= 2 || gh >= 2;
      setRps({ me, ghost: gh, log: [...rps.log, line], done: doneNow });
      if (doneNow) {
        if (me >= 2) {
          apply((r) => ({ ...r, coins: r.coins + 30 }));
          sfx.coin();
          setOutcome("三局两胜，你赢了！赌鬼愿赌服输，数出 30 贝币拍在石板上，飘然而去。（+30 贝币）");
        } else {
          apply((r) => ({ ...r, coins: Math.max(0, r.coins - 15) }));
          setOutcome("赌鬼连赢两局，桀桀一笑，勾走了你 15 贝币：「手气这东西，轮不到你。」（-15 贝币）");
        }
      }
    };
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          👻
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 赌鬼</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          凉亭里飘着个半透明的赌鬼，生前输光了家产，死后还惦记着赌。他冲你招手：「猜拳，三局两胜。
          你赢，30 贝币归你；你输，留下 15 贝币买路。」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4">
            <div className="flex items-center justify-center gap-4 text-center">
              <div className="rounded-2xl bg-[#f3ead6] px-5 py-3">
                <div className="text-[13px] text-[#66583f]">你赢</div>
                <div className="font-hand text-4xl font-bold">{rps.me}</div>
              </div>
              <div className="font-hand text-2xl text-[#66583f]">比</div>
              <div className="rounded-2xl bg-[#f3ead6] px-5 py-3">
                <div className="text-[13px] text-[#66583f]">赌鬼赢</div>
                <div className="font-hand text-4xl font-bold">{rps.ghost}</div>
              </div>
            </div>
            {rps.log.length > 0 && (
              <div className="mt-3 space-y-1 rounded-2xl border border-[#ddd0b4] bg-[#fbf6ea]/80 px-3 py-2 text-[14px] text-[#66583f]">
                {rps.log.map((l, i) => (
                  <p key={i} className={i === rps.log.length - 1 ? "font-semibold text-[#2e2a26]" : ""}>{l}</p>
                ))}
              </div>
            )}
            <p className="mt-3 text-center text-[15px] font-semibold">出拳吧——先赢两局者胜：</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(["rock", "scissors", "paper"] as RpsHand[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => playRps(h)}
                  aria-label={`出${RPS_LABEL[h]}`}
                  className="min-h-[56px] rounded-2xl border-2 border-[#5b7a6e] bg-[#fbf6ea] px-2 text-[17px] font-bold shadow-[0_3px_0_#cbbd9c] transition active:translate-y-0.5"
                >
                  {RPS_LABEL[h]}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`${choiceBtn} mt-3`}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不赌</span>
              <span className="block text-[14px] text-[#66583f]">不上头——赌鬼也许会给点买路钱：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你摆摆手：「跟鬼赌钱，晦气。」赌鬼耸耸肩，弹给你 5 贝币：「拿去，买炷香吧。」（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你摆摆手不赌。凉亭里阴凉，你坐着歇了会儿，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "oldbook") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          📖
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 破庙里的旧菜谱</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          山道旁一座破庙，神像都倒了，供桌底下压着一本线装旧书——是一本不知谁留下的菜谱，
          纸页脆黄，字却写得极认真。
        </p>
        {!outcome ? (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, dishBoost: r.dishBoost + 2 }));
                setOutcome("你就着天光把菜谱读完。老厨子的心法朴素得很：「火要旺，心要稳，下手要重三分。」你做的菜，好像一下子有了章法。（本局所有菜效果 +2：回血/格挡/攻击数值各 +2）");
              }}
            >
              <span className="text-[17px] font-bold">坐下来读它</span>
              <span className="block text-[14px] text-[#66583f]">本局所有菜效果 +2（回血/格挡/攻击数值各 +2）</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, flags: { ...r.flags, hasFirewood: true } }));
                setOutcome("书页脆，烧起来倒旺。你把菜谱撕了卷成引火的柴，塞进背篓——下次篝火，能多暖和一阵。（得木柴：下次篝火多回 5 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">撕了当柴</span>
              <span className="block text-[14px] text-[#66583f]">得木柴：下次篝火多回 5 点生命</span>
            </button>
          </div>
        ) : (
          <OutcomeBox text={outcome} onDone={onDone} />
        )}
      </>
    );
  }

  if (eventId === "herb") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🧺
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 采药人</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          崖壁边蹲着个背药篓的老汉，盯着半崖上一丛肥嫩的山菌直搓手：「那丛菌子是好东西，
          可我这把老骨头爬不动了。后生，你腿脚利索，帮我采下来，咱俩分。」
        </p>
        {!outcome ? (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({
                  ...r,
                  hp: Math.max(1, r.hp - 4),
                  ingredients: { ...r.ingredients, shanjun: r.ingredients.shanjun + 2 },
                }));
                setOutcome("你攀着藤蔓爬上半崖，手臂被荆棘划了几道口子，总算把那丛山菌整整齐齐采了下来。老汉说话算话，分了你一大半。（生命 -4，得山菌 ×2）");
              }}
            >
              <span className="text-[17px] font-bold">帮他攀崖采药</span>
              <span className="block text-[14px] text-[#66583f]">生命 -4，换山菌 ×2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 15}
              onClick={() => {
                sfx.eat();
                apply((r) => ({ ...r, coins: r.coins - 15, hp: Math.min(r.maxHp, r.hp + 10) }));
                setOutcome("老汉从药篓里摸出一包晒干的止血草，你嚼了两根，又敷了些在伤处——血止住了，精神也回来了。（-15 贝币，回 10 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">买一包止血草（15 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 15 ? "贝币不够（现在不足 15）" : "回 10 点生命"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                const ing = randomIngredient();
                apply((r) => ({
                  ...r,
                  ingredients: { ...r.ingredients, [ing]: r.ingredients[ing] + 1 },
                }));
                setOutcome(`老汉见你好学，拉着你认了半天草木，临走还从药篓里匀给你一份${INGREDIENTS[ing].name}：「拿着，山里混饭吃，多认一样就多一条路。」（得${INGREDIENTS[ing].name} ×1）`);
              }}
            >
              <span className="text-[17px] font-bold">讨教认草的本事</span>
              <span className="block text-[14px] text-[#66583f]">得随机食材 ×1</span>
            </button>
          </div>
        ) : (
          <OutcomeBox text={outcome} onDone={onDone} />
        )}
      </>
    );
  }

  if (eventId === "stele") {
    const ownedIng = INGREDIENT_ORDER.find((i) => run.ingredients[i] > 0);
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🪨
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 山间石碑</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          山道旁半埋着一块青石碑，藤蔓爬了大半，碑上隐约刻着字，落款是个没听说过的名字——
          像是很多很多年前，另一个背锅上山的人留下的。
        </p>
        {!outcome ? (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, dishBoost: r.dishBoost + 1 }));
                setOutcome("你拨开藤蔓，把碑文一字一句读完——是前人留下的使刀口诀：「刀要顺着纹理走，火要跟着食材走。」短短两行，你做的菜却像忽然通了窍。（本局所有菜效果 +1）");
              }}
            >
              <span className="text-[17px] font-bold">擦净石碑，细读碑文</span>
              <span className="block text-[14px] text-[#66583f]">本局所有菜效果 +1（回血/格挡/攻击数值各 +1）</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.coin();
                apply((r) => ({
                  ...r,
                  coins: r.coins + 20,
                  flags: { ...r.flags, enemyAtkBonusNext: true },
                }));
                setOutcome("你把碑文拓下来，卷好塞进背篓——山下收旧字画的铺子能出 20 贝币。只是拓纸揭开时，林子里有什么东西睁开了眼。（+20 贝币；下个战斗敌人攻击 +2）");
              }}
            >
              <span className="text-[17px] font-bold">拓下碑文带走</span>
              <span className="block text-[14px] text-[#66583f]">得 20 贝币，但惊动山灵：下个战斗敌人攻击 +2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={!ownedIng}
              onClick={() => {
                if (!ownedIng) return;
                sfx.eat();
                apply((r) => ({
                  ...r,
                  hp: Math.min(r.maxHp, r.hp + 8),
                  ingredients: { ...r.ingredients, [ownedIng]: r.ingredients[ownedIng] - 1 },
                }));
                setOutcome(`你把一份${INGREDIENTS[ownedIng].name}恭恭敬敬摆在碑前。山风穿过林子，像有人叹了口气——你身上的疲乏，竟散了大半。（消耗${INGREDIENTS[ownedIng].name} ×1，回 8 点生命）`);
              }}
            >
              <span className="text-[17px] font-bold">在碑前供奉一份食材</span>
              <span className="block text-[14px] text-[#66583f]">
                {ownedIng ? `消耗一份${INGREDIENTS[ownedIng].name}，回 8 点生命` : "背篓里没有食材可供奉"}
              </span>
            </button>
          </div>
        ) : (
          <OutcomeBox text={outcome} onDone={onDone} />
        )}
      </>
    );
  }

  if (eventId === "mist") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🌫️
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 迷雾</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          前面的山道没入一片浓雾，白茫茫的，伸手不见五指。雾里隐隐有兽吼，也飘着山珍的香气——
          穿过去是近路，绕开走则要多费半天脚程。
        </p>
        {!outcome && !passPick && !mistBattle && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                if (Math.random() < 0.5) {
                  setMistBattle(true);
                } else {
                  const a = randomIngredient();
                  const b = randomIngredient();
                  apply((r) => ({
                    ...r,
                    ingredients: {
                      ...r.ingredients,
                      [a]: r.ingredients[a] + 1,
                      [b]: r.ingredients[b] + 1,
                    },
                  }));
                  setOutcome(`你摸着石壁穿雾而过，雾里竟藏着一小片山珍地——${INGREDIENTS[a].name}和${INGREDIENTS[b].name}各采了一份，衣裳都没湿。（得随机食材 ×2）`);
                }
              }}
            >
              <span className="text-[17px] font-bold">穿过迷雾</span>
              <span className="block text-[14px] text-[#66583f]">赌一把：50% 撞上精英怪，50% 得随机食材 ×2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">绕路走</span>
              <span className="block text-[14px] text-[#66583f]">不冒险——绕路上也许有点小收获：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你绕开浓雾走大路。路边草丛里闪着光——是 5 贝币，不知谁掉的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你绕开浓雾走大路，在向阳的坡上歇了口气，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {mistBattle && (
          <div className="anim-rise mt-4">
            <p className="rounded-2xl border border-[#c8432b]/50 bg-[#f7e3dc] px-4 py-3 text-[16px] leading-relaxed">
              雾里一声低吼——一头精英异兽从浓雾里撞了出来！锅都来不及放下，它已经扑到眼前了。
            </p>
            <div className="mt-4">
              <BigButton color="cinnabar" onClick={onEliteBattle} ariaLabel="迎战雾中精英异兽">
                抄起菜刀，迎战！
              </BigButton>
            </div>
          </div>
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "hunter") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🏹
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 老猎人</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          树桩上坐着个老猎人，弓横在膝上，脚边码着兽夹。他打量你一眼：「背锅的？这山里的畜生，
          我打了一辈子。它们的软肋在哪儿，我门儿清。」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, flags: { ...r.flags, enemyAtkCutNext: true } }));
                setOutcome("老猎人掰着手指头给你讲：哪只兽扑食前先沉肩、哪只兽的软肉藏在下颌——下一场战斗，你躲起招来心里有数。（下个战斗敌人攻击 -2）");
              }}
            >
              <span className="text-[17px] font-bold">听他讲异兽弱点</span>
              <span className="block text-[14px] text-[#66583f]">下个战斗，敌人攻击 -2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 20}
              onClick={() => {
                sfx.coin();
                apply((r) => ({ ...r, coins: r.coins - 20, flags: { ...r.flags, trapNext: true } }));
                setOutcome("你买下一副精钢兽夹，沉甸甸的。老猎人教你下夹的诀窍：「搁在兽道上，头一口就让它吃个亏。」（-20 贝币；下个战斗开局，敌人少 8 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">买副兽夹（20 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 20 ? "贝币不够（现在不足 20）" : "下个战斗开局，敌人先少 8 点生命"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不理他</span>
              <span className="block text-[14px] text-[#66583f]">赶自己的路——路上也许有点小收获：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你点点头走过去。老猎人在背后喊：「前头兽道边有我丢的钱袋——得，归你了！」树根下果然躺着 5 贝币。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你点点头走过去，在前头的亭子里歇了歇脚，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "spring") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          💧
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 山泉</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          石缝里淌出一泓山泉，清得能看见底下的鹅卵石，捧起来凉丝丝的，还带着一点甜。
          山里人说，这泉水养人，也养菜。
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.eat();
                apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 8) }));
                setOutcome("你捧着泉水喝了个饱，凉气从喉咙一路沁到心里，伤处都轻快了。（回 8 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">喝一口</span>
              <span className="block text-[14px] text-[#66583f]">回 8 点生命</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, flags: { ...r.flags, springWater: true } }));
                setOutcome("你把水壶灌满。这水养菜——下次在篝火边做菜时用它，那道菜的滋味能再上一个台阶。（下次篝火做的那道菜，效果 +2）");
              }}
            >
              <span className="text-[17px] font-bold">装一壶山泉水</span>
              <span className="block text-[14px] text-[#66583f]">下次篝火做菜时，那道菜效果 +2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">洗把脸就走</span>
              <span className="block text-[14px] text-[#66583f]">提提神——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你掬水洗了把脸。泉眼边的石缝里卡着 5 贝币，大概是前人许愿留下的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你掬水洗了把脸，又就着泉水啃了块干粮，精神回来了些。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "statue") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🗿
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 倒下的石像</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          山道旁倒着一尊石像，半张脸埋在土里，笑呵呵的，也不知是哪路山神。
          像前有个豁了口的功德箱，里头的香火钱闪着光。
        </p>
        {!outcome && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.coin();
                apply((r) => ({ ...r, coins: r.coins + 10 }));
                setOutcome("你使出吃奶的劲把石像扶正，又擦净了它脸上的土。石像笑呵呵的，功德箱里骨碌碌滚出 10 贝币香火钱，像是在谢你。（+10 贝币）");
              }}
            >
              <span className="text-[17px] font-bold">扶起来</span>
              <span className="block text-[14px] text-[#66583f]">得 10 贝币香火钱</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                const ing = randomIngredient();
                apply((r) => ({
                  ...r,
                  ingredients: { ...r.ingredients, [ing]: r.ingredients[ing] + 1 },
                }));
                setOutcome(`你对着石像拜了三拜。起身时，像座底下压着一份${INGREDIENTS[ing].name}，不知是哪个山民供的，又被山风吹落了下来。（得${INGREDIENTS[ing].name} ×1）`);
              }}
            >
              <span className="text-[17px] font-bold">拜一拜</span>
              <span className="block text-[14px] text-[#66583f]">得随机食材 ×1</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.coin();
                apply((r) => ({
                  ...r,
                  coins: r.coins + 15,
                  flags: { ...r.flags, enemyAtkBonusNext: true },
                }));
                setOutcome("你一脚把石像彻底踹翻，功德箱摔开，15 贝币撒了一地。只是……林子里好像有什么东西睁开了眼。（+15 贝币；下个战斗敌人攻击 +2）");
              }}
            >
              <span className="text-[17px] font-bold">推倒它</span>
              <span className="block text-[14px] text-[#66583f]">得 15 贝币，但惊动山灵：下个战斗敌人攻击 +2</span>
            </button>
          </div>
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "fox") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🦊
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 小狐狸</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          一只小狐狸蹲在路中间，毛色火红，尾巴蓬松，眼睛直勾勾地盯着你的背篓——
          准确地说，盯着背篓里那股肉香。
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              disabled={run.ingredients.gudiao < 1}
              onClick={() => {
                sfx.eat();
                apply((r) => ({
                  ...r,
                  ingredients: {
                    ...r.ingredients,
                    gudiao: r.ingredients.gudiao - 1,
                    jiuweirong: r.ingredients.jiuweirong + 1,
                  },
                }));
                setOutcome("小狐狸把蛊雕肉叼走，狼吞虎咽吃完，舔舔嘴，钻进草丛——又叼出一团白色绒毛放在你脚边，是九尾绒！像是回礼。（消耗蛊雕肉 ×1，得九尾绒 ×1）");
              }}
            >
              <span className="text-[17px] font-bold">喂它一块蛊雕肉</span>
              <span className="block text-[14px] text-[#66583f]">
                {run.ingredients.gudiao < 1 ? "需要一份蛊雕肉（现在没有）" : "消耗蛊雕肉 ×1，它回赠九尾绒 ×1"}
              </span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.coin();
                apply((r) => ({ ...r, coins: r.coins + 20 }));
                setOutcome("你蹲下来陪它玩了半天，挠下巴、抛松果。小狐狸玩高兴了，领你钻进一处树洞——洞里藏着 20 贝币，不知是哪个登山客的私房钱。（+20 贝币）");
              }}
            >
              <span className="text-[17px] font-bold">跟它玩</span>
              <span className="block text-[14px] text-[#66583f]">它高兴了，会带你找到 20 贝币</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">赶走它</span>
              <span className="block text-[14px] text-[#66583f]">不逗留——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你挥手把它赶开。它跑出几步又回头，嘴里掉下 5 贝币——原来它刚才叼着玩的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你挥手把它赶开，在树荫下坐了片刻，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "flowergirl") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          💐
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 采花女</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          花坡上，一个采花女挎着满满一篮野花，哼着山歌。她见你满身尘土，笑着递来一束：
          「登山的人，戴束花，山里的摊主见了都和气三分。」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 10}
              onClick={() => {
                sfx.eat();
                apply((r) => ({
                  ...r,
                  coins: r.coins - 10,
                  hp: Math.min(r.maxHp, r.hp + 5),
                  flags: { ...r.flags, shopDiscountNext: true },
                }));
                setOutcome("你把花别在鬓边，花香一熏，疲乏散了不少。她笑说山货摊的狸猫精是她表哥，见了这花，准给你让一成价。（-10 贝币，回 5 点生命；下个商店打 9 折）");
              }}
            >
              <span className="text-[17px] font-bold">买一束花（10 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 10 ? "贝币不够（现在不足 10）" : "回 5 点生命，下个商店打 9 折"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({
                  ...r,
                  hp: Math.max(1, r.hp - 3),
                  ingredients: { ...r.ingredients, pantao: r.ingredients.pantao + 1 },
                }));
                setOutcome("你帮她在陡坡上采了半天花，手指被花刺扎了好几下。临别她从篮底摸出一颗蟠桃塞给你：「自家树上结的，甜着呢。」（生命 -3，得蟠桃 ×1）");
              }}
            >
              <span className="text-[17px] font-bold">帮她采花</span>
              <span className="block text-[14px] text-[#66583f]">生命 -3，得蟠桃 ×1</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不理她</span>
              <span className="block text-[14px] text-[#66583f]">赶自己的路——路上也许有点小收获：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你摆摆手赶路。花坡下滚落 5 贝币，大概是哪个采花人掉的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你摆摆手赶路，在花坡边坐了片刻，花香里缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "fortune") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🎋
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 山神庙的签</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          一座小小的山神庙，门楣上挂着签筒。庙祝是个打盹的老婆婆，头也不抬：
          「抽签看运，供奉看心，年轻人，自己挑。」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.dice();
                if (Math.random() < 0.5) {
                  apply((r) => ({ ...r, coins: r.coins + 20 }));
                  sfx.coin();
                  setOutcome("签筒哗哗响，跳出一支上上签：『云开见月，灶火通明』。老婆婆睁开眼，从供桌下摸出 20 贝币：『签钱，庙里赏的。』（+20 贝币）");
                } else {
                  apply((r) => ({ ...r, coins: Math.max(0, r.coins - 10) }));
                  setOutcome("签掉出来——下签：『雾里看花，钱财散尽』。老婆婆叹口气，指指功德箱：『解签，10 贝币。』你认了。（-10 贝币）");
                }
              }}
            >
              <span className="text-[17px] font-bold">抽一支签</span>
              <span className="block text-[14px] text-[#66583f]">看运气：上签得 20 贝币，下签扣 10 贝币</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 10}
              onClick={() => {
                sfx.coin();
                const a = randomIngredient();
                const b = randomIngredient();
                apply((r) => ({
                  ...r,
                  coins: r.coins - 10,
                  ingredients: {
                    ...r.ingredients,
                    [a]: r.ingredients[a] + 1,
                    [b]: r.ingredients[b] + 1,
                  },
                }));
                setOutcome(`你奉上 10 贝币，认认真真磕了头。老婆婆从供桌后头端出${INGREDIENTS[a].name}和${INGREDIENTS[b].name}：『山神回的礼，拿着上山吧。』（-10 贝币，得随机食材 ×2）`);
              }}
            >
              <span className="text-[17px] font-bold">供奉 10 贝币</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 10 ? "贝币不够（现在不足 10）" : "得随机食材 ×2"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不抽</span>
              <span className="block text-[14px] text-[#66583f]">命里有时终须有——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你摇摇头走出庙门。门槛边躺着 5 贝币，大概是哪个香客掉的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你摇摇头，在庙前的石阶上坐了会儿，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "traveler") {
    const junqingIdx = run.dishes.indexOf("junqing");
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🧳
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 受伤的旅人</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          山道旁坐着个行脚商打扮的旅人，脚踝肿得老高，行李散了一地。
          他看见你背着锅，眼睛一亮：「厨子师傅，你那儿……有没有口热汤药？」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              disabled={junqingIdx < 0}
              onClick={() => {
                sfx.eat();
                apply((r) => {
                  const idx = r.dishes.indexOf("junqing");
                  return {
                    ...r,
                    dishes: r.dishes.filter((_, i) => i !== idx),
                    dishBonus: r.dishBonus.filter((_, i) => i !== idx),
                    coins: r.coins + 25,
                  };
                });
                setOutcome("旅人把山菌清汤喝得见底，额头见了汗，脚踝竟消了些肿。他从行李里数出 25 贝币硬塞给你：『救命的汤，值这个价。』（消耗山菌清汤，得 25 贝币谢礼）");
              }}
            >
              <span className="text-[17px] font-bold">给他一碗山菌清汤</span>
              <span className="block text-[14px] text-[#66583f]">
                {junqingIdx < 0 ? "需要先带着一道山菌清汤（现在没有）" : "消耗一道山菌清汤，得 25 贝币谢礼"}
              </span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                const card = drawRewardCards(1)[0]!;
                apply((r) => ({
                  ...r,
                  hp: Math.max(1, r.hp - 5),
                  deck: [...r.deck, card],
                }));
                setOutcome(`你背起他的行李，一路扶他下到山坳的驿站，累得腰都直不起来。他从怀里摸出一张运刀图谢你——是「${CARDS[card].name}」。（生命 -5，新牌「${CARDS[card].name}」加入牌组）`);
              }}
            >
              <span className="text-[17px] font-bold">扶他下山</span>
              <span className="block text-[14px] text-[#66583f]">生命 -5，得一张随机新牌</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不管他</span>
              <span className="block text-[14px] text-[#66583f]">各人有各人的路——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你摇摇头走过去。他散落的行李边滚着 5 贝币——你没回头，顺手捡了。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你摇摇头走过去，在前头的溪边歇了口气，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "talkstone") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🪨
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 会说话的石头</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          你刚在路边的大青石上坐下歇脚，身下忽然传来闷闷的声音：「哎哟，坐归坐，
          别压着我的嘴——我在这山上看了三百年热闹，肚子里全是故事。」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, flags: { ...r.flags, stoneLore: true } }));
                setOutcome(
                  run.volume === 2
                    ? "石头讲起绝顶那只独脚鸟的旧事：它小时候被猎夹伤过独脚，从此最怕人往它脚下扑——开打时先声夺人，能占它 5 点生命的便宜。（Boss 战开局，毕方少 5 点生命）"
                    : "石头讲起山顶那只狐狸的旧事：她小时候被猎夹伤过左后腿，从此最怕人往她左后扑——开打时先声夺人，能占她 5 点生命的便宜。（Boss 战开局，九尾狐少 5 点生命）",
                );
              }}
            >
              <span className="text-[17px] font-bold">听它讲古</span>
              <span className="block text-[14px] text-[#66583f]">得 Boss 的旧事：Boss 战开局 Boss 少 5 点生命</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.coin();
                apply((r) => ({
                  ...r,
                  coins: r.coins + 15,
                  flags: { ...r.flags, enemyAtkBonusNext: true },
                }));
                setOutcome("你把石头搬下山道——镇上收奇石的能出 15 贝币。石头一路骂骂咧咧，林子里的异兽全听见了动静。（+15 贝币；下个战斗敌人攻击 +2）");
              }}
            >
              <span className="text-[17px] font-bold">搬走它</span>
              <span className="block text-[14px] text-[#66583f]">得 15 贝币，但惊动山灵：下个战斗敌人攻击 +2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不理它</span>
              <span className="block text-[14px] text-[#66583f]">石头怪渗人的——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你起身拍拍土。石头在背后嘟囔：『没礼貌……钱，石头缝里有 5 贝币，拿走拿走。』还真有。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你起身拍拍土，在石头上到底歇够了，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "nightmarket") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🏮
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 夜市小摊</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          天擦黑，山道旁支起个小摊，红灯笼晃着。摊主是只老狸猫，摊上摆着糖葫芦、
          面具和各色小玩意儿，冲你直招手：「赶夜路的，来看看？」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 8}
              onClick={() => {
                sfx.eat();
                apply((r) => ({
                  ...r,
                  coins: r.coins - 8,
                  hp: Math.min(r.maxHp, r.hp + 6),
                }));
                setOutcome("糖葫芦酸酸甜甜，一串下肚，赶夜路的疲乏散了大半。（-8 贝币，回 6 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">买串糖葫芦（8 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 8 ? "贝币不够（现在不足 8）" : "回 6 点生命"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 15}
              onClick={() => {
                sfx.coin();
                apply((r) => ({
                  ...r,
                  coins: r.coins - 15,
                  flags: { ...r.flags, foxMask: true },
                }));
                setOutcome("你买下一张狐狸面具，画得活灵活现。老狸猫压低声音：『山顶那位的魅惑，认脸不认人——戴着这个，她头一回准看花眼。』（-15 贝币；Boss 战第一次魅惑无效）");
              }}
            >
              <span className="text-[17px] font-bold">买张狐狸面具（15 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 15 ? "贝币不够（现在不足 15）" : "Boss 战里，第一次魅惑对你无效"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">逛逛就走</span>
              <span className="block text-[14px] text-[#66583f]">不花钱——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你逛了一圈什么都没买。老狸猫也不恼，塞给你 5 贝币：『拿着，下回来照顾生意。』（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你逛了一圈，在灯笼底下烤了烤手，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "teatree") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🌳
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 老茶树</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          山道旁一棵老茶树，树干粗得要两人合抱，嫩芽在风里轻轻晃。
          树下有石桌石凳，还有前人留下的一把粗陶壶。
        </p>
        {!outcome && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, flags: { ...r.flags, teaLeaves: true } }));
                setOutcome("你摘了一捧最嫩的茶芽，摊在布上晾着。这茶醒神——下次在篝火边歇脚时泡上一壶，能多缓过来 6 点生命。（下次篝火歇脚，多回 6 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">摘茶叶</span>
              <span className="block text-[14px] text-[#66583f]">下次篝火歇脚，多回 6 点生命</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.eat();
                apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 10) }));
                setOutcome("你就着山泉水烧了一壶茶，在树下慢慢喝完。茶香里，伤口的疼都淡了。（回 10 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">坐下喝茶</span>
              <span className="block text-[14px] text-[#66583f]">回 10 点生命</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.coin();
                apply((r) => ({ ...r, coins: r.coins + 15 }));
                setOutcome("你抡起菜刀砍下几根粗枝——老茶树的柴，镇上茶馆抢着要，值 15 贝币。只是树晃了晃，像是叹了口气。（+15 贝币）");
              }}
            >
              <span className="text-[17px] font-bold">砍了当柴</span>
              <span className="block text-[14px] text-[#66583f]">得 15 贝币</span>
            </button>
          </div>
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "sunrise") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🌅
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 云海日出</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          你登上一处突出的崖台，正赶上日出——云海翻金，远山如洗，
          整座青丘山都浸在暖光里。这样的景致，错过可惜，停留也误脚程。
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.eat();
                apply((r) => ({
                  ...r,
                  hp: Math.min(r.maxHp, r.hp + 5),
                  coins: r.coins + 5,
                }));
                setOutcome("你站在崖台上看完了整场日出，心里亮堂堂的。崖缝里还卡着 5 贝币，大概是前一个看日出的人留下的。（回 5 点生命，+5 贝币）");
              }}
            >
              <span className="text-[17px] font-bold">看日出</span>
              <span className="block text-[14px] text-[#66583f]">回 5 点生命，得 5 贝币</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                const atkPool = REWARD_POOL.filter((c) => CARDS[c].kind === "attack");
                const card = atkPool[Math.floor(Math.random() * atkPool.length)]!;
                apply((r) => ({ ...r, deck: [...r.deck, card] }));
                setOutcome(`借着晨光，你在崖台上把菜刀法从头到尾练了一遍，越练越顺手——新悟出一招「${CARDS[card].name}」。（新牌「${CARDS[card].name}」加入牌组）`);
              }}
            >
              <span className="text-[17px] font-bold">练剑</span>
              <span className="block text-[14px] text-[#66583f]">得一张随机攻击牌</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">赶路</span>
              <span className="block text-[14px] text-[#66583f]">景再好也得赶路——路上得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你瞥了一眼日出，转身赶路。崖台边的石缝里卡着 5 贝币，顺手捡了。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你瞥了一眼日出，转身赶路。晨光照在身上，暖洋洋的，脚步都轻了。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "losthunter") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🧭
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 迷路的猎户</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          林子里钻出个年轻猎户，背着弓、扛着猎物，满头大汗：「大哥，我追一头赤狐追迷了路，
          这山里的道怎么都长一个样……你认得下山的路吗？」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({
                  ...r,
                  flags: { ...r.flags, enemyAtkCutNext: true },
                  ingredients: { ...r.ingredients, yandangsun: r.ingredients.yandangsun + 1 },
                }));
                setOutcome("你给他指了路，又跟他换了山里的见闻——哪片林子有兽道、哪种兽扑人前先沉肩，他都门儿清。临别他从筐里摸出一根雁荡笋塞给你。（得雁荡笋 ×1；下个战斗敌人攻击 -2）");
              }}
            >
              <span className="text-[17px] font-bold">给他指路，顺便讨教</span>
              <span className="block text-[14px] text-[#66583f]">得雁荡笋 ×1；下个战斗，敌人攻击 -2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 10}
              onClick={() => {
                sfx.coin();
                apply((r) => ({
                  ...r,
                  coins: r.coins - 10,
                  flags: { ...r.flags, trapNext: true },
                }));
                setOutcome("你花 10 贝币买下他腰间的兽夹。他千恩万谢，教你把夹子下在兽道上：「头一口，就让它吃个大亏。」（-10 贝币；下个战斗开局，敌人少 8 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">买下他的兽夹（10 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 10 ? "贝币不够（现在不足 10）" : "下个战斗开局，敌人先少 8 点生命"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不掺和</span>
              <span className="block text-[14px] text-[#66583f]">各走各的路——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你摇摇头走开了。猎户在背后喊：「前头树杈上挂着个钱袋，不知谁的——得，归你了！」还真有 5 贝币。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你摇摇头走开了，在山道边歇了口气，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "waterfall") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🏞️
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 山间瀑布</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          转过山坳，一道瀑布从崖上垂下来，水花飞溅，潭水清得发蓝。
          瀑布边的湿石缝里，长着一丛水灵灵的雁荡笋，潭心还旋着几片不知从哪儿漂来的山珍。
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.eat();
                apply((r) => ({
                  ...r,
                  hp: Math.min(r.maxHp, r.hp + 6),
                  ingredients: { ...r.ingredients, yandangsun: r.ingredients.yandangsun + 1 },
                }));
                setOutcome("你在潭边洗了把脸，又掬了几口山泉水，凉气沁到心里。起身时顺手掰下两根石缝里的雁荡笋——脆嫩得很，先收一根，另一根就地啃了。（回 6 点生命，得雁荡笋 ×1）");
              }}
            >
              <span className="text-[17px] font-bold">在潭边歇脚，采笋</span>
              <span className="block text-[14px] text-[#66583f]">回 6 点生命，得雁荡笋 ×1</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                const ing = randomIngredient();
                apply((r) => ({
                  ...r,
                  hp: Math.max(1, r.hp - 4),
                  ingredients: { ...r.ingredients, [ing]: r.ingredients[ing] + 1 },
                }));
                setOutcome(`你挽起裤腿下到潭心，水凉得激灵，脚底一滑，膝盖磕在石头上——总算把那份${INGREDIENTS[ing].name}捞了上来。（生命 -4，得${INGREDIENTS[ing].name} ×1）`);
              }}
            >
              <span className="text-[17px] font-bold">下潭捞山珍</span>
              <span className="block text-[14px] text-[#66583f]">生命 -4，换随机食材 ×1</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不掺和，绕瀑而过</span>
              <span className="block text-[14px] text-[#66583f]">水声太吵，赶路要紧——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你绕开瀑布。潭边冲上来一个小布包，里头 5 贝币，大概是哪个游山人掉的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你绕开瀑布，在水雾里站了片刻，清凉解乏。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "woodaxe") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🪓
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 老樵夫的斧子</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          路边一个老樵夫正对着一段老树根较劲——他的斧子劈进去卡住了，拔得满头大汗。
          见你过来，他喘着气：「后生，借把子力气？这斧子跟了我三十年，不能撂这儿。」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({
                  ...r,
                  hp: Math.max(1, r.hp - 3),
                  coins: r.coins + 10,
                  flags: { ...r.flags, hasFirewood: true },
                }));
                setOutcome("你踩住树根，跟他一二三使劲——斧子「咔」地拔了出来，你闪了个趔趄，胳膊也酸了。老樵夫过意不去，塞给你 10 贝币，又指了指劈好的那堆柴：「都是你的。」（生命 -3，+10 贝币；得木柴：下次篝火多回 5 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">帮他拔斧子</span>
              <span className="block text-[14px] text-[#66583f]">生命 -3，得 10 贝币和一捆木柴（下次篝火多回 5 点生命）</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, dishBoost: r.dishBoost + 1 }));
                setOutcome("你蹲下来，照着纹理给他讲：斧子卡住不能硬拔，得顺着裂口撬。老樵夫听得直拍大腿，临走把劈柴辨纹的口诀一股脑教给了你——你做的菜，也沾了这份巧劲。（本局所有菜效果 +1）");
              }}
            >
              <span className="text-[17px] font-bold">教他顺纹劈柴</span>
              <span className="block text-[14px] text-[#66583f]">换他的劈柴口诀：本局所有菜效果 +1</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不掺和</span>
              <span className="block text-[14px] text-[#66583f]">赶自己的路——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你点点头走过去。老樵夫在背后喊：「柴堆底下压着 5 贝币，风吹来的——归你了！」（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你点点头走过去，在前头的树荫下歇了口气，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "singstone") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🎵
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 会唱歌的石头</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          山道旁一块圆滚滚的大石头，风一过，石孔里就呜呜地响，像有人在哼歌。
          你凑近一听——调子还挺好听，哼的是支老掉牙的山歌。
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.eat();
                apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 8) }));
                setOutcome("你靠着石头坐下，听它把一支山歌哼完。歌声里像有山风和泉水，听完浑身的酸乏都散了。（回 8 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">坐下来听它唱完</span>
              <span className="block text-[14px] text-[#66583f]">回 8 点生命</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.coin();
                apply((r) => ({
                  ...r,
                  coins: r.coins + 15,
                  flags: { ...r.flags, enemyAtkBonusNext: true },
                }));
                setOutcome("你把石头敲得叮当响，想听听它还会不会别的调子——石头恼了，不唱了。镇上收奇石的倒愿意出 15 贝币，只是你这一敲，林子里的异兽全听见了动静。（+15 贝币；下个战斗敌人攻击 +2）");
              }}
            >
              <span className="text-[17px] font-bold">敲敲它，看能不能卖钱</span>
              <span className="block text-[14px] text-[#66583f]">得 15 贝币，但惊动山灵：下个战斗敌人攻击 +2</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不掺和</span>
              <span className="block text-[14px] text-[#66583f]">石头唱石头的，我走我的——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你起身赶路。石头的歌声追了你一程，歌声里好像裹着 5 贝币落在你脚边——大概是哪个听歌的人赏的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你起身赶路。到底在石头边歇够了，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "lantern") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          🏮
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 夜市灯会</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          天刚擦黑，山道旁的空地上竟办起了灯会——一排排灯笼晃着，小摊连着小摊，
          糖葫芦、热汤面、山货杂耍，热闹得不像在深山里。摊主们招呼你：「赶路的，歇歇脚！」
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 12}
              onClick={() => {
                sfx.eat();
                apply((r) => ({
                  ...r,
                  coins: r.coins - 12,
                  hp: Math.min(r.maxHp, r.hp + 10),
                }));
                setOutcome("一碗热汤面下肚，又烫又鲜，赶夜路的寒气全驱散了。摊主还多送了你一串烤菌子。（-12 贝币，回 10 点生命）");
              }}
            >
              <span className="text-[17px] font-bold">吃碗热汤面（12 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 12 ? "贝币不够（现在不足 12）" : "回 10 点生命"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              disabled={run.coins < 15}
              onClick={() => {
                sfx.coin();
                apply((r) => ({
                  ...r,
                  coins: r.coins - 15,
                  ingredients: { ...r.ingredients, yandangsun: r.ingredients.yandangsun + 2 },
                }));
                setOutcome("山货摊上新挖的雁荡笋水灵灵的，你一口气买了两根。摊主乐呵呵地又往你筐里塞了片笋叶：「拿去垫筐，路上脆生。」（-15 贝币，得雁荡笋 ×2）");
              }}
            >
              <span className="text-[17px] font-bold">买两根雁荡笋（15 贝币）</span>
              <span className="block text-[14px] text-[#66583f]">{run.coins < 15 ? "贝币不够（现在不足 15）" : "得雁荡笋 ×2（笋片炒肉、笋汤、雁荡全席都用得上）"}</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">逛逛就走</span>
              <span className="block text-[14px] text-[#66583f]">不花钱——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你逛了一圈什么都没买。卖灯笼的老板娘塞给你 5 贝币：「拿着，下回来照顾生意。」（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你逛了一圈，在灯火里烤了烤手，缓过劲来。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  if (eventId === "stargaze") {
    body = (
      <>
        <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-[24px] border-2 border-[#ddd0b4] bg-[#f3ead6] text-8xl" aria-hidden>
          ✨
        </div>
        <h2 className="font-hand mt-4 text-3xl font-bold">奇遇 · 云海观星</h2>
        <p className="mt-2 text-[16px] leading-relaxed">
          夜里赶路，云忽然散了——满天星斗压下来，脚下是翻涌的云海，
          银河像一条发光的河，从这座山头淌到那座山头。这样的夜，停下来也不算亏。
        </p>
        {!outcome && !passPick && (
          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                apply((r) => ({ ...r, dishBoost: r.dishBoost + 1 }));
                setOutcome("你躺在崖石上看星星，看着看着，心里那点做菜的窍门竟一节节通了——星为火候、云为汤色，万物都是一个理。（本局所有菜效果 +1）");
              }}
            >
              <span className="text-[17px] font-bold">观星悟道</span>
              <span className="block text-[14px] text-[#66583f]">本局所有菜效果 +1（回血/格挡/攻击数值各 +1）</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.eat();
                const ing = randomIngredient();
                apply((r) => ({
                  ...r,
                  hp: Math.min(r.maxHp, r.hp + 5),
                  ingredients: { ...r.ingredients, [ing]: r.ingredients[ing] + 1 },
                }));
                setOutcome(`你在云海边睡了个囫囵觉，醒来时天蒙蒙亮，枕边不知何时多了一份${INGREDIENTS[ing].name}——像是夜里哪位山客留下的。（回 5 点生命，得${INGREDIENTS[ing].name} ×1）`);
              }}
            >
              <span className="text-[17px] font-bold">在云海边睡一觉</span>
              <span className="block text-[14px] text-[#66583f]">回 5 点生命，得随机食材 ×1</span>
            </button>
            <button
              type="button"
              className={choiceBtn}
              onClick={() => {
                sfx.select();
                setPassPick(true);
              }}
            >
              <span className="text-[17px] font-bold">不掺和，趁夜赶路</span>
              <span className="block text-[14px] text-[#66583f]">星再亮也得赶路——临走得点小意思：5 贝币，或回 3 点生命</span>
            </button>
          </div>
        )}
        {!outcome && passPick && (
          <ConsolationChoice
            onCoins={() => {
              sfx.coin();
              apply((r) => ({ ...r, coins: r.coins + 5 }));
              setOutcome("你趁着星光赶路。崖台边的石缝里卡着 5 贝币，大概是前一个观星人留下的。（+5 贝币）");
            }}
            onHeal={() => {
              sfx.eat();
              apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 3) }));
              setOutcome("你趁着星光赶路。夜风清凉，脚步都轻了些。（回 3 点生命）");
            }}
          />
        )}
        {outcome && <OutcomeBox text={outcome} onDone={onDone} />}
      </>
    );
  }

  return <div className="anim-rise mx-auto max-w-xl px-5 pb-12 pt-5">{body}</div>;
}

function OutcomeBox({ text, onDone }: { text: string; onDone: () => void }) {
  return (
    <div className="contents">
      <p className="anim-rise mt-4 rounded-2xl border border-[#ddd0b4] bg-[#f3ead6] px-4 py-3 text-[16px] leading-relaxed">{text}</p>
      <div className="sticky bottom-3 z-20 mt-3 rounded-3xl bg-[#f4ecd9]/90 p-1.5 shadow-[0_10px_24px_rgba(46,42,38,0.25)] backdrop-blur">
        <BigButton onClick={onDone} ariaLabel="继续赶路">
          继续赶路
        </BigButton>
      </div>
    </div>
  );
}

// ================= 篝火（二合一：先歇脚回血，再支锅做菜） =================
function CampfireScreen({
  run,
  apply,
  onDone,
}: {
  run: RunState;
  apply: (fn: (r: RunState) => RunState) => void;
  onDone: () => void;
}) {
  const [view, setView] = useState<"cook" | "done">("cook");
  const [doneText, setDoneText] = useState("");
  const [showMissing, setShowMissing] = useState(false); // 还缺食材的菜默认折叠
  // 进篝火先歇脚，只结算一次：满血时歇脚不回血，改为得 1 个随机食材；没满血则回血（木柴 +5、老茶叶 +6 一并算入）
  const [rest] = useState<{ kind: "heal"; amount: number; actual: number } | { kind: "ingredient"; ing: IngredientId }>(() => {
    if (run.hp >= run.maxHp) return { kind: "ingredient", ing: randomIngredient() };
    const amount = TUNING.campfireHeal + (run.flags.hasFirewood ? 5 : 0) + (run.flags.teaLeaves ? 6 : 0);
    return { kind: "heal", amount, actual: Math.min(amount, run.maxHp - run.hp) };
  });
  const healedRef = useRef(false);
  useEffect(() => {
    if (healedRef.current) return;
    healedRef.current = true;
    sfx.eat();
    if (rest.kind === "ingredient") {
      const ing = rest.ing;
      apply((r) => ({
        ...r,
        ingredients: { ...r.ingredients, [ing]: r.ingredients[ing] + 1 },
        flags: { ...r.flags, hasFirewood: false, teaLeaves: false },
      }));
    } else {
      const amount = rest.amount;
      apply((r) => ({
        ...r,
        hp: Math.min(r.maxHp, r.hp + amount),
        flags: { ...r.flags, hasFirewood: false, teaLeaves: false },
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const unlockMut = useMutation({
    mutationFn: async (dish: DishId) => api.unlockDish({ dish }),
  });

  const cook = (id: DishId) => {
    const dish = DISHES[id];
    const cost = dishCost(run.ingredients, dish);
    if (!cost) return;
    sfx.eat();
    unlockMut.mutate(id);
    const charcoalIng = run.flags.charcoal ? randomIngredient() : null;
    const springBonus = run.flags.springWater ? 2 : 0; // 山泉水只养下一道菜，做出即消耗
    apply((r) => {
      const ingredients = { ...r.ingredients };
      for (const [ing, n] of Object.entries(cost) as [IngredientId, number][]) {
        ingredients[ing] = ingredients[ing] - n;
      }
      if (charcoalIng) ingredients[charcoalIng] = ingredients[charcoalIng] + 1;
      return {
        ...r,
        dishes: [...r.dishes, id],
        dishBonus: [...r.dishBonus, springBonus],
        ingredients,
        flags: { ...r.flags, charcoal: false, springWater: false },
      };
    });
    setDoneText(
      `锅铲翻飞，香气四溢——${dish.name}做好了，已经收进你的菜格。（${dishEffectText(dish, dishBoostFor(run, dish) + springBonus)}）这道菜已经记进标题画面的「图鉴」里了。` +
        (charcoalIng ? `好炭火力足，锅底还燎出一份${INGREDIENTS[charcoalIng].name}，一并收好！` : ""),
    );
    setView("done");
  };

  // 能做的菜在上、还缺食材的折叠在下；紧凑行排版，390×844 一屏看全能做的菜
  const cookableIds = DISH_ORDER.filter((id) => dishCost(run.ingredients, DISHES[id]) !== null);
  const missingIds = DISH_ORDER.filter((id) => dishCost(run.ingredients, DISHES[id]) === null);
  const dishFull = run.dishes.length >= MAX_DISHES;
  const needsHaveText = (id: DishId): string => {
    const dish = DISHES[id];
    if (dish.anyCount) {
      const kinds = INGREDIENT_ORDER.filter((i) => run.ingredients[i] > 0).length;
      return `需 任意 ${dish.anyCount} 种不同食材各 ×1 · 有 ${kinds} 种食材`;
    }
    return (Object.entries(dish.needs) as [IngredientId, number][])
      .map(([ing, n]) => `需 ${INGREDIENTS[ing].name} ×${n} · 有 ${run.ingredients[ing]}`)
      .join("；");
  };
  const renderDishRow = (id: DishId) => {
    const dish = DISHES[id];
    const cost = dishCost(run.ingredients, dish);
    const can = cost !== null && !dishFull;
    return (
      <div
        key={id}
        className={`flex items-center gap-3 rounded-2xl border px-3 py-2 ${
          cost !== null ? "border-[#5b7a6e]/50 bg-[#fbf6ea]" : "border-[#ddd0b4] bg-[#fbf6ea]/70"
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-hand text-[20px] font-bold leading-tight">{dish.name}</span>
            <span className="text-[13px] text-[#877653]">{needsHaveText(id)}</span>
          </div>
          <p className="text-[14px] leading-snug text-[#5b7a6e]">
            效果：{dishEffectText(dish, dishBoostFor(run, dish) + (run.flags.springWater ? 2 : 0))}
          </p>
        </div>
        <button
          type="button"
          disabled={!can}
          onClick={() => cook(id)}
          aria-label={
            dishFull
              ? `菜格满了，做不了${dish.name}`
              : cost === null
                ? `${dish.name}食材不够`
                : `做一道${dish.name}`
          }
          className="min-h-[48px] w-[76px] shrink-0 rounded-xl bg-[#c8432b] px-2 text-[15px] font-bold leading-tight text-[#fff8ec] shadow-[0_3px_0_#8f2d1c] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
        >
          {dishFull ? "菜格满了" : cost === null ? "食材不够" : "做这道"}
        </button>
      </div>
    );
  };

  const renderDishCard = (id: DishId) => {
    const dish = DISHES[id];
    // 整张菜卡都能点：以前只有右上角一小块红按钮能点，手指戳在卡面上没反应，很别扭
    return (
      <button
        key={id}
        type="button"
        disabled={dishFull}
        onClick={() => cook(id)}
        aria-label={dishFull ? `菜格满了，做不了${dish.name}` : `做一道${dish.name}`}
        className="flex flex-col rounded-2xl border border-[#5b7a6e]/50 bg-[#fbf6ea] px-2.5 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="flex w-full items-center gap-1.5">
          <span className="font-hand min-w-0 flex-1 text-[18px] font-bold leading-tight">{dish.name}</span>
          <span className="flex min-h-[36px] shrink-0 items-center rounded-lg bg-[#c8432b] px-2 text-[13px] font-bold text-[#fff8ec] shadow-[0_2px_0_#8f2d1c]">
            {dishFull ? "菜格满" : "做这道"}
          </span>
        </span>
        <span className="mt-0.5 text-[11px] leading-tight text-[#877653]">{needsHaveText(id)}</span>
        <span className="mt-0.5 text-[12.5px] leading-snug text-[#5b7a6e]">
          效果：{dishEffectText(dish, dishBoostFor(run, dish) + (run.flags.springWater ? 2 : 0))}
        </span>
      </button>
    );
  };

  return (
    <div className="anim-rise mx-auto max-w-xl px-4 pb-28 pt-3 sm:px-5">
      <div className="flex items-center gap-2.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#ddd0b4] bg-[#f3ead6] text-2xl" aria-hidden>
          🔥
        </div>
        <h2 className="font-hand text-[26px] font-bold">篝火休整</h2>
      </div>
      <p className="anim-rise mt-2 rounded-2xl border border-[#5b7a6e]/40 bg-[#eef3ea] px-3 py-1.5 text-[14px] leading-relaxed">
        {rest.kind === "heal" ? (
          <>
            火生起来了，你先靠着火堆歇了一觉——<b>生命 +{rest.actual}</b>
            {rest.actual < rest.amount ? `（歇脚本可回 ${rest.amount}，血条先满了）` : ""}（现在 {run.hp}/{run.maxHp}）。
          </>
        ) : (
          <>
            火生起来了，你身上一点伤都没有，歇脚也回不了血——干脆在火堆边转了转，
            捡到一份<b>{INGREDIENTS[rest.ing].name}</b>，收进背篓（满血歇脚：得随机食材 ×1）。
          </>
        )}
        锅也支上了：顺手做道菜吧，做不做都行，不用二选一——但这堆火只能做一道，挑好了再下锅。
        {run.flags.charcoal && "（有好炭：做菜额外得 1 个随机食材）"}
        {run.flags.springWater && "（壶里有山泉水：这次做的菜效果 +2）"}
      </p>

      {view === "cook" && (
        <div className="anim-rise mt-3 flex flex-col gap-2">
          <h3 className="font-hand text-[17px] font-bold text-[#5b7a6e]">
            能做的菜（{cookableIds.length} 道 · 只能选一道）
          </h3>
          {cookableIds.length === 0 ? (
            <p className="rounded-2xl border border-[#ddd0b4] bg-[#fbf6ea] px-3 py-2 text-[15px] text-[#66583f]">
              背篓里的食材暂时凑不出一道菜——展开下面看看还缺什么。
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">{cookableIds.map(renderDishCard)}</div>
          )}
          {dishFull && (
            <p className="text-[14px] font-semibold text-[#c8432b]">菜格满了（最多 {MAX_DISHES} 道），先吃掉一道再做。</p>
          )}
          <button
            type="button"
            aria-expanded={showMissing}
            aria-label={showMissing ? "收起还缺食材的菜" : "展开还缺食材的菜"}
            onClick={() => {
              sfx.click();
              setShowMissing((v) => !v);
            }}
            className="mt-1 flex min-h-[48px] w-full items-center justify-between rounded-2xl border-2 border-dashed border-[#cbbd9c] bg-[#f3ead6] px-4 text-[16px] font-bold text-[#66583f]"
          >
            <span>还缺食材（{missingIds.length} 道）</span>
            <span aria-hidden>{showMissing ? "收起 ▴" : "展开 ▾"}</span>
          </button>
          {showMissing && missingIds.map(renderDishRow)}
          <div className="sticky bottom-3 z-20 rounded-3xl bg-[#f4ecd9]/90 p-1.5 shadow-[0_10px_24px_rgba(46,42,38,0.25)] backdrop-blur">
          <BigButton color="paper" onClick={onDone} ariaLabel="不做菜，直接赶路">
            不做菜了，直接赶路
          </BigButton>
          </div>
        </div>
      )}

      {view === "done" && <OutcomeBox text={doneText} onDone={onDone} />}
    </div>
  );
}

// ================= 山神托梦（精英战后、Boss 前：Boss 机制全交代＋送食材＋就地做菜 1 道） =================
function DreamScreen({
  run,
  boss,
  apply,
  onDone,
}: {
  run: RunState;
  boss: EnemyId;
  apply: (fn: (r: RunState) => RunState) => void;
  onDone: () => void;
}) {
  const isBifang = boss === "bifang";
  const [gift] = useState<IngredientId>(() => randomIngredient());
  const [cookedName, setCookedName] = useState<string | null>(null);
  const unlockMut = useMutation({
    mutationFn: async (dish: DishId) => api.unlockDish({ dish }),
  });
  // 山神赠品进梦就入背篓：梦里这口灶能直接用它做菜（提醒「先做菜」才可执行），醒来不再重复给
  const giftRef = useRef(false);
  useEffect(() => {
    if (giftRef.current) return;
    giftRef.current = true;
    apply((r) => ({
      ...r,
      ingredients: { ...r.ingredients, [gift]: r.ingredients[gift] + 1 },
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cook = (id: DishId) => {
    if (cookedName) return;
    const dish = DISHES[id];
    const cost = dishCost(run.ingredients, dish);
    if (!cost) return;
    sfx.eat();
    unlockMut.mutate(id);
    apply((r) => {
      const ingredients = { ...r.ingredients };
      for (const [ing, n] of Object.entries(cost) as [IngredientId, number][]) {
        ingredients[ing] = ingredients[ing] - n;
      }
      return { ...r, dishes: [...r.dishes, id], dishBonus: [...r.dishBonus, 0], ingredients };
    });
    setCookedName(dish.name);
  };
  const cookable = DISH_ORDER.map((id) => DISHES[id]).filter((d) => dishCost(run.ingredients, d) !== null);
  const dishFull = run.dishes.length >= MAX_DISHES;

  return (
    <div className="anim-rise mx-auto max-w-xl px-5 pb-8 pt-3">
      <div className="flex items-center justify-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#5b7a6e]/50 bg-[#33413b] text-2xl" aria-hidden>
          🌙
        </div>
        <h2 className="font-hand text-[28px] font-bold">山神托梦</h2>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {isBifang ? (
          <>
            <div className="anim-rise rounded-2xl border border-[#ddd0b4] bg-[#fbf6ea] px-3.5 py-2 shadow-sm">
              <div className="font-hand text-[16px] font-bold text-[#5b7a6e]">山神</div>
              <p className="text-[15px] leading-relaxed">
                「厨子，醒着时不好说的话，梦里讲。绝顶那只独脚鸟的底细，老夫今晚全交代给你——
                它的<b>火羽连击</b>一扇就是 <b>2 次、每次 6 点</b>，分段打在你身上，格挡得分段挡；
                间或还有一记<b>赤羽重啄 9 点</b>，看见它低头，先把格挡攒上。」
              </p>
            </div>
            <div className="anim-rise rounded-2xl border border-[#ddd0b4] bg-[#fbf6ea] px-3.5 py-2 shadow-sm">
              <div className="font-hand text-[16px] font-bold text-[#5b7a6e]">山神</div>
              <p className="text-[15px] leading-relaxed">
                「最要提防的是它的帮手：它<b>每掉 15 点生命，就唤来一只火鸦</b>（生命 8，啄你 3 点）——
                一共能唤两只，火鸦不除，它每回合都多啄你一口，先清小的还是先打大的，你自己掂量。
                还有，它<b>生命低于 30</b> 就进二阶段，<b>攻击 +2</b>（连击变每次 8 点、重啄 11 点）——进二阶段前，先把格挡攒厚。」
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="anim-rise rounded-2xl border border-[#ddd0b4] bg-[#fbf6ea] px-3.5 py-2 shadow-sm">
              <div className="font-hand text-[16px] font-bold text-[#5b7a6e]">山神</div>
              <p className="text-[15px] leading-relaxed">
                「厨子，醒着时不好说的话，梦里讲。山顶那丫头的底细，老夫今晚全交代给你——
                她的<b>魅惑</b>专废你手里一张牌，废掉的那张这一回合就别想打了；
                她的<b>九尾连击</b>一扑就是 <b>3 次、每次 4 点</b>，分段打在你身上，格挡得分段挡。」
              </p>
            </div>
            <div className="anim-rise rounded-2xl border border-[#ddd0b4] bg-[#fbf6ea] px-3.5 py-2 shadow-sm">
              <div className="font-hand text-[16px] font-bold text-[#5b7a6e]">山神</div>
              <p className="text-[15px] leading-relaxed">
                「最阴的是后半程：她<b>生命低于 30</b> 就进二阶段，<b>攻击 +2</b>，还<b>立即追加一次九尾连击</b>——
                进二阶段前，先把格挡攒厚。还有，她<b>每掉 20 点生命，就回 6 点血，只回一次</b>，别被她磨没了耐心。」
              </p>
            </div>
          </>
        )}
        <div className="anim-rise rounded-2xl border border-[#ddd0b4] bg-[#fbf6ea] px-3.5 py-2 shadow-sm">
          <div className="font-hand text-[16px] font-bold text-[#5b7a6e]">山神</div>
          <p className="text-[15px] leading-relaxed">
            「最后一句顶要紧：<b>吃饱了再上山顶</b>。她最瞧不上空着肚子、空着手闯山的人。
            梦里这口灶借你用——背篓里有食材，就在这儿做一道菜再走。这点山货你也拿着，醒来就在你背篓里。」
          </p>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border-2 border-[#c98f1f]/60 bg-[#fdf6e0] px-4 py-3">
        <div className="font-hand text-[20px] font-bold">梦里支灶 · 就地做菜（限 1 道）</div>
        {cookedName ? (
          <p className="mt-1 text-[15px] leading-relaxed">
            灶火一晃，{cookedName}做好了，收进菜格。梦里这口灶，一局只借你一次。
          </p>
        ) : dishFull ? (
          <p className="mt-1 text-[15px] leading-relaxed text-[#66583f]">
            你的菜格已经满了（{MAX_DISHES} 道），梦里这口灶就不用了。
          </p>
        ) : cookable.length === 0 ? (
          <p className="mt-1 text-[15px] leading-relaxed text-[#66583f]">
            背篓里的食材暂时凑不出一道菜——梦里这口灶，只能干看着了。
          </p>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2">
            {cookable.map((dish) => (
              <button
                key={dish.id}
                type="button"
                onClick={() => cook(dish.id)}
                aria-label={`在梦里做一道${dish.name}：${dishEffectText(dish, dishBoostFor(run, dish))}`}
                className="rounded-xl bg-[#c8432b] px-2.5 py-2 text-left text-[15px] font-bold leading-tight text-[#fff8ec] shadow-[0_3px_0_#8f2d1c]"
              >
                做{dish.name}
                <span className="block text-[12px] font-normal leading-snug opacity-90">
                  需 {dishNeedsText(dish)} ·{" "}
                  {dish.anyCount
                    ? `有 ${INGREDIENT_ORDER.filter((i) => run.ingredients[i] > 0).length} 种食材`
                    : (Object.entries(dish.needs) as [IngredientId, number][])
                        .map(([ing]) => `${INGREDIENTS[ing].name}有 ${run.ingredients[ing]} 份`)
                        .join("、")}{" "}
                  · {dishEffectText(dish, dishBoostFor(run, dish))}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 醒来就直接赶路：以前点完「醒来」还要再点一次「继续赶路」，中间那段话把 Boss 底细又重复了一遍 */}
      <div className="mt-5 rounded-3xl bg-[#f4ecd9]/90 p-1.5 shadow-[0_10px_24px_rgba(46,42,38,0.25)]">
        <BigButton
          color="cinnabar"
          onClick={() => {
            sfx.coin();
            onDone();
          }}
          ariaLabel={`醒来继续赶路，山神送的${INGREDIENTS[gift].name}已在背篓里`}
        >
          醒来，继续赶路（山神送的{INGREDIENTS[gift].name}已在背篓里）{!cookedName && !dishFull && cookable.length > 0 ? "——想做菜先做，醒了就没灶了" : ""}
        </BigButton>
      </div>
    </div>
  );
}

// ================= 商店 =================
function ShopScreen({
  run,
  priceMul,
  apply,
  onDone,
}: {
  run: RunState;
  priceMul: number;
  apply: (fn: (r: RunState) => RunState) => void;
  onDone: () => void;
}) {
  const [stock] = useState<ShopItem[]>(() => shopStock(priceMul));
  const [bought, setBought] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "card" | "ingredient">("all"); // 货架十四件，滑半天——先分个类

  const buy = (item: ShopItem) => {
    if (bought.includes(item.key)) return;
    if (run.coins < item.price) {
      setNotice(`贝币不够！「${item.name}」要 ${item.price} 贝币，你只有 ${run.coins}。`);
      sfx.hurt();
      return;
    }
    sfx.coin();
    setBought((b) => [...b, item.key]);
    setNotice(`买下了「${item.name}」！`);
    apply((r) => {
      const next = { ...r, coins: r.coins - item.price };
      if (item.kind === "card" && item.cardId) next.deck = [...r.deck, item.cardId];
      if (item.kind === "ingredient" && item.ingredientId) {
        next.ingredients = { ...r.ingredients, [item.ingredientId]: r.ingredients[item.ingredientId] + 1 };
      }
      return next;
    });
  };

  return (
    <div className="anim-rise mx-auto max-w-xl px-5 pb-28 pt-3">
      <div className="flex items-center justify-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#ddd0b4] bg-[#f3ead6] text-2xl" aria-hidden>
          🏮
        </div>
        <h2 className="font-hand text-[28px] font-bold">山货摊</h2>
      </div>
      <p className="mt-1 text-center text-[15px] text-[#66583f]">
        摊主是个笑眯眯的狸猫精：「好牌好食材，看看咯。」你有 {run.coins} 贝币。
        {priceMul > 1 && <span className="font-bold text-[#c8432b]">（欠着人情账，摊主把价抬了 20%）</span>}
        {priceMul < 1 && <span className="font-bold text-[#5b7a6e]">（摊主认出了你鬓边的花，给你打了 9 折）</span>}
      </p>
      <div className="mt-3 flex min-h-[44px] items-center justify-center" aria-live="polite">
        {notice && (
          <p className="anim-rise w-full rounded-xl bg-[#f3ead6] px-3 py-2 text-center text-[15px] font-semibold text-[#5b7a6e]">{notice}</p>
        )}
      </div>
      <div className="mt-3 flex gap-2" role="group" aria-label="商店货架筛选">
        {(
          [
            ["all", "全部"],
            ["card", "只看牌"],
            ["ingredient", "只看食材"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            aria-label={`商店筛选：${label}`}
            onClick={() => {
              sfx.click();
              setFilter(id);
            }}
            className={`min-h-[40px] flex-1 rounded-full text-[15px] font-bold ${
              filter === id ? "bg-[#5b7a6e] text-[#fff8ec]" : "bg-[#f3ead6] text-[#66583f]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {stock
          .filter((item) => filter === "all" || item.kind === filter)
          .map((item) => {
          const sold = bought.includes(item.key);
          const afford = run.coins >= item.price;
          const owned =
            item.kind === "ingredient" && item.ingredientId
              ? `你有 ${run.ingredients[item.ingredientId]} 份`
              : item.kind === "card" && item.cardId
                ? `牌组里已有 ${run.deck.filter((c) => c === item.cardId).length} 张`
                : "";
          return (
            <div key={item.key} className="flex items-center gap-3 rounded-2xl border border-[#ddd0b4] bg-[#fbf6ea] px-3.5 py-2">
              <div className="min-w-0 flex-1">
                <div className="font-hand text-[18px] font-bold leading-tight">
                  {item.name}
                  {owned && <span className="ml-2 text-[13px] font-normal text-[#877653]">{owned}</span>}
                </div>
                <div className="text-[13px] leading-snug text-[#66583f]">
                  {item.desc}
                  {item.kind === "card" && item.cardId && cardActualText(run, CARDS[item.cardId]) && (
                    <span className="ml-2 whitespace-nowrap font-bold text-[#c8432b]">{cardActualText(run, CARDS[item.cardId])}</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={sold}
                onClick={() => buy(item)}
                aria-label={sold ? `${item.name}已买走` : afford ? `购买${item.name}，${item.price}贝币` : `${item.name}要${item.price}贝币，还差${item.price - run.coins}贝币`}
                className={`min-h-[44px] shrink-0 rounded-xl px-3 text-[15px] font-bold ${
                  sold
                    ? "cursor-not-allowed bg-[#e7dcc2] text-[#877653]"
                    : afford
                      ? "bg-[#c98f1f] text-[#fff8ec] shadow-[0_3px_0_#96690f]"
                      : "bg-[#f3ead6] text-[#c8432b] shadow-[0_3px_0_#cbbd9c]"
                }`}
              >
                {sold ? "已买走" : afford ? `${item.price} 贝币` : `还差 ${item.price - run.coins} 贝币`}
              </button>
            </div>
          );
        })}
      </div>
      <div className="sticky bottom-3 z-20 mt-5 rounded-3xl bg-[#f4ecd9]/90 p-1.5 shadow-[0_10px_24px_rgba(46,42,38,0.25)] backdrop-blur">
        <BigButton onClick={onDone} ariaLabel="离开商店继续赶路">
          离开山货摊，继续赶路
        </BigButton>
      </div>
    </div>
  );
}

// ================= 战斗 =================
interface BattleCard {
  uid: number;
  cardId: CardId;
  disabled: boolean;
}
interface FloatText {
  key: number;
  text: string;
  cls: string;
  side: "enemy" | "player"; // 谁掉血/回血，飘字就飘在谁那边，不再全挤在异兽头顶
}
interface BattleState {
  enemyHp: number;
  enemyMaxHp: number;
  enemyBlock: number;
  intent: Intent;
  intentState: string;
  hand: BattleCard[];
  drawPile: CardId[];
  discardPile: CardId[];
  energy: number;
  block: number;
  oil: boolean;
  oilPending: boolean;
  atkBuff: number;
  energyBonusNext: number;
  drawBonusNext: number; // 下回合额外抽牌（狍鸮爪煲）
  drawCutNext: number; // 下回合抽牌削减（山菌精孢子）
  handCutNext: number; // 下回合手牌上限削减（山魈吼叫）
  pendingBlock: number; // 下回合开始时获得的格挡（勾芡）
  weaken: number; // 敌人攻击削减量（撒盐/腌）
  weakenTurns: number; // 削弱剩余回合
  poisonTurns: number; // 玩家中毒剩余回合（青蛇）：回合开始掉 3 点生命
  attacksThisTurn: number; // 本回合已打出的攻击牌数（大火收汁判定）
  phase2: boolean; // Boss 二阶段
  discardMode: boolean; // 爆炒/试菜打出后，等待弃一张手牌
  discardLabel: string; // 当前弃牌模式由哪张牌引起（爆炒/试菜）
  turn: number;
  phase: "player" | "enemy" | "won" | "lost";
  selectedUid: number | null;
  bossHealed: boolean;
  minionHp: number; // 毕方召唤的火鸦生命（0 = 场上没有火鸦）
  summonCount: number; // 毕方已召唤火鸦次数（每掉 15 点生命召唤一只，最多 2 只）
  log: string[];
  reward: BattleReward | null;
}

// 动画加速开没开要记着：以前每进一场战斗就变回正常速度，老玩家每场都得再点一次
let savedFastFx = false;
const INTENT_STYLE: Record<Intent["kind"], { icon: string; cls: string }> = {
  attack: { icon: "⚔", cls: "bg-[#c8432b] text-[#fff8ec]" },
  multi: { icon: "⚔⚔", cls: "bg-[#c8432b] text-[#fff8ec]" },
  charge: { icon: "💢", cls: "bg-[#c98f1f] text-[#fff8ec]" },
  debuff: { icon: "🛢", cls: "bg-[#8a6d3b] text-[#fff8ec]" },
  charm: { icon: "💗", cls: "bg-[#a04a8a] text-[#fff8ec]" },
  steal: { icon: "🙈", cls: "bg-[#8a6d3b] text-[#fff8ec]" },
  roar: { icon: "📣", cls: "bg-[#8a6d3b] text-[#fff8ec]" },
  heal: { icon: "🌿", cls: "bg-[#5b7a6e] text-[#fff8ec]" },
};

/** 卡面顶部的类别色带（攻击朱红／格挡青绿／抽牌金／技能墨）与费用档色标，纯视觉编码，不动数值。 */
const KIND_META: Record<string, { label: string; cls: string }> = {
  attack: { label: "攻 击", cls: "bg-[#c8432b]" },
  block: { label: "格 挡", cls: "bg-[#5b7a6e]" },
  draw: { label: "抽 牌", cls: "bg-[#c98f1f]" },
  skill: { label: "技 能", cls: "bg-[#4a4238]" },
};

/**
 * 敌人意图的大白话版（学《杀戮尖塔》的意图文字框）：把「九尾连击 4×3」这种算法式写法
 * 翻成一句话写清总数，玩家不用自己算。adj 是意图伤害的实时修正（敌人攻击加成＋二阶段＋2－撒盐削弱），
 * 与意图徽标上「实打」的算法完全一致，纯文案换算，不动任何数值。
 */
function intentSentence(intent: Intent, adj: number, block: number): string {
  const eff = Math.max(0, (intent.damage ?? 0) + adj);
  // 格挡够不够挡这一下直接说清：够了就别再傻叠格挡牌，不够还差几点也写明，不用自己心算
  const guard = (total: number) =>
    total <= 0
      ? ""
      : block >= total
        ? `你现在 ${block} 点格挡，这一下打不穿。`
        : block > 0
          ? `你现在 ${block} 点格挡，还差 ${total - block} 点才挡得住。`
          : `你现在没有格挡，这一下会实打实打掉 ${total} 点生命。`;
  switch (intent.kind) {
    case "attack":
      return `它打算对你造成 ${eff} 点伤害。${guard(eff)}`;
    case "multi": {
      const h = intent.hits ?? 1;
      return `它打算连打 ${h} 下，每下 ${eff} 点，一共 ${eff * h} 点伤害。${guard(eff * h)}`;
    }
    case "charge": {
      const m = intent.label.match(/(\d+)\s*$/);
      return m
        ? `它这回合先蓄力，不打你——下一击要打 ${m[1]} 点，趁现在叠格挡。`
        : "它这回合先蓄力，不打你——下一击会更疼，趁现在叠格挡。";
    }
    case "debuff":
      if (intent.poison) return `它打算咬你 ${eff} 点，还让你中毒：接下来两个回合一开始，各掉 3 点生命。${guard(eff)}`;
      if (intent.drawCut) return `它打算打你 ${eff} 点，还要让你下回合少抽 ${intent.drawCut} 张牌。${guard(eff)}`;
      return `它打算抓你 ${eff} 点，油爪糊手：你下一回合每张牌都多费 1 点体力。${guard(eff)}`;
    case "steal":
      return `它不打你，打算从你兜里偷走 ${intent.steal ?? 0} 贝币。`;
    case "roar":
      return `它不打你，打算吼你一嗓子：你下回合少拿 ${intent.handCut ?? 1} 张牌。`;
    case "heal":
      return `它不打你，打算舔舔伤口，回 ${intent.healSelf ?? 0} 点生命。`;
    case "charm":
      return "它不打你，打算使魅惑，废掉你一张手牌。";
  }
}

/** 戏台背景的尘埃粒：位置/速度/透明度在挂载时定死一局，极慢飘落，不抢卡牌（纯装饰层）。 */
const STAGE_MOTES: { left: string; size: number; dur: number; delay: number; dx: number; o: number }[] = Array.from(
  { length: 14 },
  (_, i) => ({
    left: `${(i * 67 + 11) % 96}%`,
    size: 2 + ((i * 13) % 3),
    dur: 11 + ((i * 7) % 9),
    delay: -((i * 3.7) % 14),
    dx: (i % 2 === 0 ? 1 : -1) * (8 + ((i * 11) % 18)),
    o: 0.25 + ((i * 17) % 30) / 100,
  }),
);

function BattleScreen({
  run,
  enemyId,
  boss,
  atkBonus,
  trapCut,
  apply,
  onVictory,
  onDefeat,
}: {
  run: RunState;
  enemyId: EnemyId;
  boss: boolean;
  atkBonus: number;
  trapCut: number;
  apply: (fn: (r: RunState) => RunState) => void;
  onVictory: (reward: BattleReward) => void;
  onDefeat: () => void;
}) {
  const def = ENEMIES[enemyId];
  const isBossFight = boss || def.kind === "boss";
  const uidRef = useRef(1);
  const timers = useRef<number[]>([]);
  const finishedRef = useRef(false);
  const [enemyFx, setEnemyFx] = useState(0);
  const [playerFx, setPlayerFx] = useState(0);
  const [floats, setFloats] = useState<FloatText[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [bossIntro, setBossIntro] = useState(isBossFight); // Boss 登场演出
  const [goldKey, setGoldKey] = useState(0); // 吃九尾宴的全屏金光
  // —— 手感演出轮新增：飞牌三段、本回合伤害累计、回合横幅、动画加速 ——
  const enemyBtnRef = useRef<HTMLButtonElement | null>(null);
  const enemyImgRef = useRef<HTMLImageElement | null>(null);
  const minionBtnRef = useRef<HTMLButtonElement | null>(null);
  const [fly, setFly] = useState<{ key: number; cardId: CardId; x: number; y: number; dx: number; dy: number } | null>(null);
  const pendingRef = useRef<(() => void) | null>(null); // 飞牌落地后要执行的真正结算
  const flyTimerRef = useRef<number | null>(null);
  const [hitFlash, setHitFlash] = useState(0); // 落点命中闪光的触发键
  const [turnDmg, setTurnDmg] = useState(0); // 本回合已打出的总伤害（角落小面板实时累计）
  const [banner, setBanner] = useState<{ key: number; text: string } | null>(null); // 回合切换金字横幅
  const [fastFx, setFastFx] = useState(savedFastFx); // 动画加速开关（学《弈仙牌》的「跳过动画」），跨战斗记住
  const [confirmEnd, setConfirmEnd] = useState(false); // 手里还有能打的牌时，结束回合先拦一下，防手滑白送一回合
  const [warnedBuffUid, setWarnedBuffUid] = useState<number | null>(null); // 刀工/蘸料手里没攻击牌时先拦一下，防白给
  const fastRef = useRef(savedFastFx);
  const banneredRef = useRef(false);

  // 每场战斗的第 1 回合也计入本局回合数（只计一次）
  const countedFirstTurnRef = useRef(false);
  useEffect(() => {
    if (countedFirstTurnRef.current) return;
    countedFirstTurnRef.current = true;
    apply((r) => ({ ...r, turnsPlayed: r.turnsPlayed + 1 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 受击抖动走 WAAPI 叠加在待机漂浮上，不再用 key 重挂 <img>——重挂会让立绘重新解码、闪成黑块。
  useEffect(() => {
    if (enemyFx === 0) return;
    enemyImgRef.current?.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-5px)" },
        { transform: "translateX(4px)" },
        { transform: "translateX(-3px)" },
        { transform: "translateX(2px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 320, easing: "ease", composite: "add" },
    );
  }, [enemyFx]);

  useEffect(() => {
    if (!isBossFight) return;
    sfx.boss();
    const t = window.setTimeout(() => setBossIntro(false), 2800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enemyId]);

  const [b, setB] = useState<BattleState>(() => {
    const deck = shuffle(run.deck);
    const hand = deck.slice(0, HAND_SIZE).map((c) => ({ uid: uidRef.current++, cardId: c, disabled: false }));
    const [intent, st] = nextIntent(enemyId, enemyId === "jiuweihu" || enemyId === "bifang" ? "0" : "");
    const bossCut = run.flags.bossWeakened ? 10 : 0;
    const intelCut = run.flags.bossIntel ? 5 : 0;
    const stoneCut = run.flags.stoneLore ? 5 : 0;
    const startHp =
      def.kind === "boss"
        ? Math.max(1, def.maxHp - bossCut - intelCut - stoneCut - trapCut)
        : Math.max(1, def.maxHp - trapCut);
    return {
      enemyHp: startHp,
      enemyMaxHp: def.maxHp,
      enemyBlock: def.startBlock,
      intent,
      intentState: st,
      hand,
      drawPile: deck.slice(HAND_SIZE),
      discardPile: [],
      energy: BASE_ENERGY,
      block: run.relic === "dashao" ? 5 : 0, // 铁锅「大勺」：每场战斗开始得 5 点格挡
      oil: false,
      oilPending: false,
      atkBuff: 0,
      energyBonusNext: 0,
      drawBonusNext: 0,
      drawCutNext: 0,
      handCutNext: 0,
      pendingBlock: 0,
      weaken: 0,
      weakenTurns: 0,
      poisonTurns: 0,
      attacksThisTurn: 0,
      phase2: false,
      discardMode: false,
      discardLabel: "爆炒",
      turn: 1,
      phase: "player",
      selectedUid: null,
      bossHealed: false,
      minionHp: 0,
      summonCount: 0,
      log:
        trapCut > 0
          ? [def.intro, `兽夹咔哒一声先咬住了它——${def.name}开局少了 ${trapCut} 点生命！`]
          : [def.intro],
      reward: null,
    };
  });

  const bRef = useRef(b);
  bRef.current = b;
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      if (flyTimerRef.current) window.clearTimeout(flyTimerRef.current);
    },
    [],
  );
  /** 延时调度：开了动画加速后，所有演出延时压到 100ms 以内（结算数值与顺序不变） */
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, fastRef.current ? Math.min(ms, 100) : ms));
  };
  const pushFloat = (text: string, cls: string, side: "enemy" | "player" = "enemy") => {
    const key = Date.now() + Math.random();
    setFloats((f) => [...f.slice(-4), { key, text, cls, side }]);
    window.setTimeout(() => setFloats((f) => f.filter((x) => x.key !== key)), 1300);
  };
  /** 回合横幅：居中金字闪现约 1.15 秒（加速时 0.5 秒），不挡操作 */
  const showBanner = (text: string) => {
    const key = Date.now() + Math.random();
    setBanner({ key, text });
    window.setTimeout(() => setBanner((cur) => (cur && cur.key === key ? null : cur)), fastRef.current ? 550 : 1250);
  };
  // 第一回合横幅：普通战斗开局即弹；Boss 战等登场演出放完再弹
  useEffect(() => {
    if (!bossIntro && !banneredRef.current) {
      banneredRef.current = true;
      showBanner("第 1 回合 · 你的回合");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bossIntro]);
  /** 出牌三段·起飞：量出手牌与目标的位置，卡沿弧线飞过去，落地瞬间才执行 onLand 里的真正结算 */
  const startFly = (card: BattleCard, target: "enemy" | "minion", onLand: () => void) => {
    const cardEl = document.querySelector(`[data-hand-uid="${card.uid}"]`);
    const targetEl = target === "enemy" ? enemyBtnRef.current : minionBtnRef.current;
    if (!cardEl || !targetEl) {
      onLand();
      return;
    }
    const c = cardEl.getBoundingClientRect();
    const t = targetEl.getBoundingClientRect();
    const x = c.left + c.width / 2;
    const y = c.top + c.height / 2;
    setFly({
      key: Date.now() + Math.random(),
      cardId: card.cardId,
      x,
      y,
      dx: t.left + t.width / 2 - x,
      dy: t.top + t.height / 2 - y,
    });
    pendingRef.current = () => {
      setFly(null);
      setHitFlash((k) => k + 1); // 落点先亮一下，随后结算里的伤害大字飘出
      onLand();
    };
    flyTimerRef.current = window.setTimeout(() => {
      const p = pendingRef.current;
      pendingRef.current = null;
      if (p) p();
    }, fastRef.current ? 70 : 380);
  };
  /** 「跳过动画」：飞牌立刻落地结算 */
  const skipFly = () => {
    if (flyTimerRef.current) window.clearTimeout(flyTimerRef.current);
    const p = pendingRef.current;
    pendingRef.current = null;
    if (p) p();
  };
  const toggleFast = () => {
    const nf = !fastFx;
    savedFastFx = nf;
    fastRef.current = nf;
    setFastFx(nf);
    sfx.click();
  };
  const say = (line: string) => setB((p) => ({ ...p, log: [...p.log.slice(-4), line] }));

  const drawInto = (hand: BattleCard[], drawPile: CardId[], discardPile: CardId[], n: number) => {
    let h = [...hand];
    let dp = [...drawPile];
    let dc = [...discardPile];
    for (let i = 0; i < n; i++) {
      if (dp.length === 0) {
        if (dc.length === 0) break;
        dp = shuffle(dc);
        dc = [];
      }
      const c = dp[0]!;
      dp = dp.slice(1);
      h = [...h, { uid: uidRef.current++, cardId: c, disabled: false }];
    }
    return { hand: h, drawPile: dp, discardPile: dc };
  };

  /** 玩家对敌人造成伤害：perHit 为每段伤害（已含攻击加成），hits 为段数 */
  const damageEnemy = (perHit: number, hits = 1) => {
    const st = bRef.current;
    if (st.phase === "won" || st.phase === "lost") return;
    let block = st.enemyBlock;
    let hp = st.enemyHp;
    let totalRest = 0;
    for (let i = 0; i < hits; i++) {
      const absorbed = Math.min(block, perHit);
      block -= absorbed;
      const rest = perHit - absorbed;
      totalRest += rest;
      hp -= rest;
    }
    const absorbedTotal = st.enemyBlock - block;
    let healed = st.bossHealed;
    let phase2 = st.phase2;
    let minionHp = st.minionHp;
    let summonCount = st.summonCount;
    const logs: string[] = [];
    if (absorbedTotal > 0) logs.push(`${def.name}的格挡挡下了 ${absorbedTotal} 点伤害。`);
    if (enemyId === "jiuweihu" && !healed && hp > 0 && hp <= st.enemyMaxHp - 20) {
      hp += 6;
      healed = true;
      logs.push("白面舔了舔爪子，伤势回了 6 点！（只回这一次）");
    }
    // 毕方召唤：生命每掉 15 点（跌破 30、15 两条线）唤一只火鸦助战（生命 8、啄 3），最多 2 只
    if (enemyId === "bifang" && hp > 0) {
      while (summonCount < 2 && hp <= st.enemyMaxHp - 15 * (summonCount + 1)) {
        summonCount += 1;
        if (minionHp <= 0) minionHp = 8;
        logs.push("赤羽一声长鸣——一只火鸦从火枫林里扑了出来助战！（火鸦生命 8，啄 3 点；先打它还是先打毕方，你定）");
      }
    }
    // Boss 二阶段：生命低于 30 时攻击 +2；九尾狐还立即追加一次九尾连击
    let triggerPhase2 = false;
    if (enemyId === "jiuweihu" && !phase2 && hp > 0 && hp < 30) {
      phase2 = true;
      triggerPhase2 = true;
      logs.push("白面双眼赤红，九条尾巴根根竖起——二阶段！她的攻击 +2，并立即扑了上来！");
    }
    if (enemyId === "bifang" && !phase2 && hp > 0 && hp < 30) {
      phase2 = true;
      logs.push("赤羽双眼燃起火光，羽毛根根倒竖——二阶段！它的攻击 +2！");
    }
    sfx.hit();
    setEnemyFx((k) => k + 1);
    if (totalRest > 0) setTurnDmg((d) => d + totalRest); // 本回合伤害实时累计（只计真正打掉的生命）
    pushFloat(
      totalRest > 0 ? (hits > 1 ? `-${totalRest}（${hits}段）` : `-${totalRest}`) : "被格挡",
      totalRest > 0 ? "text-[#ff5a3c]" : "text-[#7cc4ff]",
    );
    const dead = hp <= 0;
    if (dead) {
      const coins =
        def.kind === "boss"
          ? TUNING.bossCoins
          : def.kind === "elite"
            ? randInt(TUNING.eliteCoins[0], TUNING.eliteCoins[1])
            : randInt(TUNING.battleCoins[0], TUNING.battleCoins[1]);
      const reward: BattleReward = {
        coins,
        dropPool: DROP_POOLS[enemyId],
        dropCount: def.dropCount,
        elite: def.kind === "elite",
      };
      setB((p) => ({ ...p, enemyHp: 0, enemyBlock: block, bossHealed: healed, phase2, minionHp, summonCount, phase: "won", reward, log: [...p.log.slice(-4), ...logs] }));
      sfx.win();
      later(() => {
        if (!finishedRef.current) {
          finishedRef.current = true;
          onVictory(reward);
        }
      }, 1500);
    } else {
      setB((p) => ({ ...p, enemyHp: hp, enemyBlock: block, bossHealed: healed, phase2, minionHp, summonCount, log: [...p.log.slice(-4), ...logs] }));
      if (triggerPhase2) {
        // 立即进行一次九尾连击（4 点 ×3 段，二阶段攻击 +2 已计入）
        for (let i = 0; i < 3; i++) later(() => hurtPlayer(4 + 2 + atkBonus), 500 + i * 330);
      }
    }
  };

  const costOf = (card: BattleCard) => CARDS[card.cardId].cost + (bRef.current.oil ? 1 : 0);

  const playCard = (card: BattleCard) => {
    const st = bRef.current;
    if (st.phase !== "player") return;
    setConfirmEnd(false);
    if (pendingRef.current) return; // 有一张牌还在飞，先等它落地
    // 爆炒的弃牌模式：点任意一张手牌，就是弃掉它
    if (st.discardMode) {
      sfx.play();
      setNotice(null);
      setB((p) => ({
        ...p,
        hand: p.hand.filter((h) => h.uid !== card.uid),
        discardPile: [...p.discardPile, card.cardId],
        discardMode: false,
        selectedUid: null,
        log: [...p.log.slice(-4), `${p.discardLabel}的代价：弃掉了「${CARDS[card.cardId].name}」。`],
      }));
      return;
    }
    if (card.disabled) {
      setNotice("这张牌被魅惑废了，本回合打不出。");
      sfx.hurt();
      return;
    }
    const defCard = CARDS[card.cardId];
    const cost = costOf(card);
    if (defCard.kind === "attack") {
      if (st.selectedUid === card.uid) {
        // 选中的攻击牌再点一次自己，直接打主目标——不用每次都把手指挪到异兽身上点第二下
        // （想打火鸦还是点火鸦；想换牌点别的牌就行，选中不挡打格挡/抽牌）
        tapEnemy();
        return;
      }
      if (st.energy < cost) {
        setNotice(`体力不够：「${defCard.name}」要 ${cost} 点体力。`);
        return;
      }
      sfx.select();
      setNotice(null);
      setB((p) => ({ ...p, selectedUid: card.uid }));
      // 小屏上选了牌却看不见怪最别扭：怪不在画面里才轻轻滚过去，在画面里绝不乱跳
      requestAnimationFrame(() => {
        const el = enemyBtnRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.bottom < 70 || r.top > window.innerHeight - 90) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
      return;
    }
    if (st.energy < cost) {
      setNotice(`体力不够：「${defCard.name}」要 ${cost} 点体力。`);
      return;
    }
    // 刀工/蘸料是给攻击牌加劲的：这回合手里一张攻击牌都没有（或都打不出），打出去就是白给，先拦一下
    if (
      defCard.atkBuff &&
      warnedBuffUid !== card.uid &&
      !st.hand.some(
        (h) => h.uid !== card.uid && !h.disabled && CARDS[h.cardId].kind === "attack" && costOf(h) <= st.energy - cost,
      )
    ) {
      setWarnedBuffUid(card.uid);
      setNotice(`等一下：这回合手里没有打得出的攻击牌，「${defCard.name}」打出去就白给了。真要打，再点一次。`);
      sfx.click();
      return;
    }
    setWarnedBuffUid(null);
    sfx.play();
    setNotice(null);
    setB((p) => {
      let next: BattleState = {
        ...p,
        energy: p.energy - cost,
        hand: p.hand.filter((h) => h.uid !== card.uid),
        discardPile: [...p.discardPile, card.cardId],
        selectedUid: p.selectedUid === card.uid ? null : p.selectedUid,
      };
      if (defCard.kind === "block") next = { ...next, block: next.block + defCard.value };
      if (defCard.block) next = { ...next, block: next.block + defCard.block };
      if (defCard.blockNextTurn) next = { ...next, pendingBlock: next.pendingBlock + defCard.blockNextTurn };
      if (defCard.kind === "draw") next = { ...next, ...drawInto(next.hand, next.drawPile, next.discardPile, defCard.value) };
      if (defCard.draw) next = { ...next, ...drawInto(next.hand, next.drawPile, next.discardPile, defCard.draw) };
      if (defCard.energyNext) next = { ...next, energyBonusNext: next.energyBonusNext + defCard.energyNext };
      if (defCard.atkBuff) next = { ...next, atkBuff: next.atkBuff + defCard.atkBuff };
      if (defCard.weakenTurns) {
        next = {
          ...next,
          weaken: defCard.value,
          weakenTurns: defCard.weakenTurns,
          log: [...next.log.slice(-4), `${defCard.name}见效：${def.name}的攻击 -${defCard.value}，持续 ${defCard.weakenTurns} 回合。`],
        };
      }
      if (defCard.drawThenDiscard && next.hand.length > 0) {
        next = { ...next, discardMode: true, discardLabel: defCard.name };
      }
      return next;
    });
    if (defCard.kind === "block") sfx.block();
    if (defCard.heal) {
      apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + defCard.heal!) }));
      pushFloat(`+${defCard.heal} 生命`, "text-[#2e7d4f]", "player");
    }
    if (defCard.drawThenDiscard) setNotice("试菜的规矩：再点任意一张手牌，把它弃掉。");
  };

  /** 打火鸦（毕方召唤的帮手）：没有格挡，伤害直接扣它的生命 */
  const damageMinion = (perHit: number, hits = 1) => {
    const st = bRef.current;
    if (st.phase === "won" || st.phase === "lost" || st.minionHp <= 0) return;
    const total = perHit * hits;
    const hp = st.minionHp - total;
    sfx.hit();
    setEnemyFx((k) => k + 1);
    setTurnDmg((d) => d + total);
    pushFloat(`火鸦 -${total}`, "text-[#ff5a3c]");
    if (hp <= 0) {
      setB((p) => ({ ...p, minionHp: 0, log: [...p.log.slice(-4), "火鸦被打落了，羽毛纷飞——毕方少了个帮手。"] }));
    } else {
      setB((p) => ({ ...p, minionHp: hp }));
    }
  };

  /** 攻击牌结算（目标 = 主敌或火鸦）：扣体力、入手/弃牌堆、牌的附加效果都在这里 */
  const resolveAttack = (
    card: BattleCard,
    defCard: (typeof CARDS)[CardId],
    cost: number,
    perHit: number,
    target: "enemy" | "minion",
  ) => {
    const st = bRef.current;
    const targetBelowHalf =
      target === "enemy" ? st.enemyHp < st.enemyMaxHp / 2 : st.minionHp <= 4;
    const healOnHalf = defCard.healIfEnemyBelowHalf && targetBelowHalf ? defCard.healIfEnemyBelowHalf : 0;
    const targetName = target === "enemy" ? def.name : "火鸦";
    sfx.play();
    setNotice(null);
    if (target === "enemy") damageEnemy(perHit, defCard.hits ?? 1);
    else damageMinion(perHit, defCard.hits ?? 1);
    const needDiscard = !!defCard.discardCost;
    setB((p) => {
      let next: BattleState = {
        ...p,
        energy: p.energy - cost,
        hand: p.hand.filter((h) => h.uid !== card.uid),
        discardPile: [...p.discardPile, card.cardId],
        selectedUid: null,
        attacksThisTurn: p.attacksThisTurn + 1,
      };
      if (defCard.block) next = { ...next, block: next.block + defCard.block };
      if (defCard.draw) next = { ...next, ...drawInto(next.hand, next.drawPile, next.discardPile, defCard.draw) };
      if (defCard.drawNextTurn) next = { ...next, drawBonusNext: next.drawBonusNext + defCard.drawNextTurn };
      if (needDiscard && next.hand.length > 0) next = { ...next, discardMode: true, discardLabel: defCard.name };
      return next;
    });
    if (defCard.heal) {
      apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + defCard.heal!) }));
      pushFloat(`+${defCard.heal} 生命`, "text-[#2e7d4f]", "player");
    }
    if (healOnHalf > 0) {
      apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + healOnHalf) }));
      pushFloat(`+${healOnHalf} 生命`, "text-[#2e7d4f]", "player");
      say(`清蒸的火候正好：趁${targetName}伤重，你也缓回来 ${healOnHalf} 点生命。`);
    }
    if (needDiscard) setNotice("爆炒出手！再点任意一张手牌，把它弃掉。");
  };

  /** 选中攻击牌后点主敌：算每段伤害（含刀工/菜加成与菜刀「庖丁」+2），再走统一结算 */
  const computePerHit = (card: BattleCard, target: "enemy" | "minion") => {
    const st = bRef.current;
    const defCard = CARDS[card.cardId];
    const atkAll = st.atkBuff + (runRef.current.relic === "paoding" ? 2 : 0); // 菜刀「庖丁」：所有攻击 +2
    let perHit = defCard.value + atkAll;
    const belowHalf = target === "enemy" ? st.enemyHp < st.enemyMaxHp / 2 : st.minionHp <= 4;
    const targetName = target === "enemy" ? def.name : "火鸦";
    if (defCard.executeBelowHalf && belowHalf) {
      perHit = defCard.executeBelowHalf + atkAll;
      say(`收汁见效：${targetName}已伤过半，这一刀格外狠！`);
    }
    if (defCard.dishBonusDamage && runRef.current.dishes.length > 0) {
      perHit = defCard.dishBonusDamage + atkAll;
      say(`煎见效：有菜垫底，这一锅火候格外足！`);
    }
    if (defCard.strongerIfAttacked && st.attacksThisTurn > 0) {
      perHit = defCard.strongerIfAttacked + atkAll;
      say(`大火收汁见效：前面的火候都攒在这一锅里了！`);
    }
    return perHit;
  };

  const tapEnemy = () => {
    const st = bRef.current;
    if (st.phase !== "player") return;
    if (st.selectedUid == null) {
      const canAttack = st.hand.some((h) => !h.disabled && CARDS[h.cardId].kind === "attack" && costOf(h) <= st.energy);
      setNotice(canAttack ? `先点一张攻击牌选中，再点${def.name}、或者再点一次那张牌出招。` : "这回合没有打得出的攻击牌——先打别的牌，或者结束回合。");
      sfx.click();
      return;
    }
    if (pendingRef.current) return; // 上一张牌还在飞
    const card = st.hand.find((h) => h.uid === st.selectedUid);
    if (!card) return;
    const defCard = CARDS[card.cardId];
    const cost = costOf(card);
    if (st.energy < cost) {
      setNotice("体力不够了。");
      return;
    }
    const perHit = computePerHit(card, "enemy");
    startFly(card, "enemy", () => resolveAttack(card, defCard, cost, perHit, "enemy"));
  };

  const tapMinion = () => {
    const st = bRef.current;
    if (st.phase !== "player" || st.minionHp <= 0) return;
    if (st.selectedUid == null) {
      const canAttack = st.hand.some((h) => !h.disabled && CARDS[h.cardId].kind === "attack" && costOf(h) <= st.energy);
      setNotice(canAttack ? "先点一张攻击牌选中，再点火鸦出招。" : "这回合没有打得出的攻击牌——先打别的牌，或者结束回合。");
      sfx.click();
      return;
    }
    if (pendingRef.current) return; // 上一张牌还在飞
    const card = st.hand.find((h) => h.uid === st.selectedUid);
    if (!card) return;
    const defCard = CARDS[card.cardId];
    const cost = costOf(card);
    if (st.energy < cost) {
      setNotice("体力不够了。");
      return;
    }
    const perHit = computePerHit(card, "minion");
    startFly(card, "minion", () => resolveAttack(card, defCard, cost, perHit, "minion"));
  };

  const eatDish = (idx: number) => {
    const st = bRef.current;
    if (st.phase !== "player") return;
    if (pendingRef.current) return; // 有牌在飞，先等它落地
    const dishId = runRef.current.dishes[idx];
    if (!dishId) return;
    sfx.eat();
    if (dishId === "jiuweiyan") {
      setGoldKey((k) => k + 1); // 九尾宴：全屏金光
      sfx.gold();
    }
    apply((r) => ({
      ...r,
      dishes: r.dishes.filter((_, i) => i !== idx),
      dishBonus: r.dishBonus.filter((_, i) => i !== idx),
      dishesEaten: r.dishesEaten + 1,
    }));
    const dish = DISHES[dishId];
    const featherBonus = runRef.current.jingweiThanks && (dish.needs.jingweiyu ?? 0) > 0 ? 2 : 0;
    const ownBonus = runRef.current.dishBonus[idx] ?? 0; // 山泉水养过的那道菜，额外 +2
    const boost = runRef.current.dishBoost + featherBonus + ownBonus;
    const fx = dish.fx;
    const heal = fx.heal ? fx.heal + boost : 0;
    const actualHeal = Math.min(heal, Math.max(0, runRef.current.maxHp - runRef.current.hp));
    const blk = fx.block ? fx.block + boost : 0;
    const atk = fx.atk ? fx.atk + boost : 0;
    pushFloat(`🍲 ${dish.name}`, "text-[#96690f]", "player");
    if (heal > 0) apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + heal) }));
    setB((p) => {
      let next: BattleState = { ...p, block: p.block + blk, atkBuff: p.atkBuff + atk };
      if (fx.energyNext) next = { ...next, energyBonusNext: next.energyBonusNext + fx.energyNext };
      if (fx.drawNext) next = { ...next, drawBonusNext: next.drawBonusNext + fx.drawNext };
      if (fx.draw) next = { ...next, ...drawInto(next.hand, next.drawPile, next.discardPile, fx.draw) };
      const parts: string[] = [];
      if (heal) parts.push(actualHeal > 0 ? `回 ${actualHeal} 点生命` : "生命已满，回血没用上");
      if (blk) parts.push(`得 ${blk} 点格挡`);
      if (atk) parts.push(`本回合攻击 +${atk}`);
      if (fx.draw) parts.push(`抽 ${fx.draw} 张牌`);
      if (fx.drawNext) parts.push(`下回合多抽 ${fx.drawNext} 张牌`);
      if (fx.energyNext) parts.push(`下回合 +${fx.energyNext} 体力`);
      next = { ...next, log: [...next.log.slice(-4), `吃了${dish.name}：${parts.join("，")}。`] };
      return next;
    });
    if (blk > 0) sfx.block();
  };

  const hurtPlayer = (raw: number) => {
    const st = bRef.current;
    if (st.phase === "won" || st.phase === "lost") return; // 战斗已分胜负，迟到的追加攻击不再扣血
    const absorbed = Math.min(st.block, raw);
    const rest = raw - absorbed;
    // 同步回写格挡引用：动画加速时多段连击的延时会压到同一刻结算，
    // 若每段都读渲染前的旧格挡，格挡会被重复计算、该漏的伤害漏不出来（第五轮测试员实测）
    bRef.current = { ...st, block: st.block - absorbed };
    setB((p) => ({ ...p, block: p.block - absorbed }));
    setPlayerFx((k) => k + 1);
    if (rest > 0) {
      sfx.hurt();
      pushFloat(`你 -${rest}`, "text-[#c8432b]", "player");
      apply((r) => ({ ...r, hp: Math.max(0, r.hp - rest) }));
      // 被打倒（多见于 Boss 二阶段追加连击）时立即判负，不等下个回合
      later(() => {
        if (runRef.current.hp <= 0 && bRef.current.phase !== "won" && bRef.current.phase !== "lost") lose();
      }, 80);
    } else {
      sfx.block();
      pushFloat("格挡住了", "text-[#3a7ca5]", "player");
    }
  };

  const lose = () => {
    setB((p) => ({ ...p, phase: "lost" }));
    sfx.lose();
    later(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onDefeat();
      }
    }, 1500);
  };

  const startPlayerTurn = () => {
    setNotice(null); // 上一回合的提醒别带进新回合
    setWarnedBuffUid(null); // 刀工/蘸料的「再点一次才打」确认只算本回合，手牌跨回合保留也不能把确认带过去
    // 砂锅「文火」：每回合开始回 2 点生命（满血时不溢出，也不刷日志）
    if (runRef.current.relic === "wenhuo" && runRef.current.hp > 0 && runRef.current.hp < runRef.current.maxHp) {
      apply((r) => ({ ...r, hp: Math.min(r.maxHp, r.hp + 2) }));
      pushFloat("+2 生命（文火）", "text-[#2e7d4f]", "player");
      say("砂锅里的汤还温着——你回了 2 点生命。");
    }
    // 中毒在回合开始时发作（青蛇的毒：掉 3 点生命），毒死同样判负
    if (bRef.current.poisonTurns > 0) {
      const hpAfterPoison = runRef.current.hp - 3;
      apply((r) => ({ ...r, hp: Math.max(0, r.hp - 3) }));
      pushFloat("中毒 -3", "text-[#c8432b]", "player");
      say("毒发作了：回合一开始，你就掉了 3 点生命。");
      if (hpAfterPoison <= 0) {
        lose();
        return;
      }
    }
    if (runRef.current.hp <= 0) {
      lose();
      return;
    }
    // 本局回合数在每个玩家回合开始时 +1（每场最后一回合也算，结算数字才对得上）
    apply((r) => ({ ...r, turnsPlayed: r.turnsPlayed + 1 }));
    // 新回合：金字横幅报回合，本回合伤害计数清零
    showBanner(`第 ${bRef.current.turn + 1} 回合 · 你的回合`);
    setTurnDmg(0);
    const st = bRef.current;
    const [intent, ns] = nextIntent(enemyId, st.intentState);
    setB((p) => {
      // 注意：魅惑废掉的牌要废满「接下来这一整个玩家回合」，不能在回合开始时清掉；
      // 废牌标记在 endTurn 时才清除（见 endTurn）。
      const target = HAND_SIZE - p.handCutNext;
      const want = Math.max(0, target - p.hand.length) + p.drawBonusNext - p.drawCutNext;
      const filled = drawInto(p.hand, p.drawPile, p.discardPile, Math.max(0, want));
      return {
        ...p,
        ...filled,
        phase: "player",
        turn: p.turn + 1,
        energy: BASE_ENERGY + p.energyBonusNext,
        energyBonusNext: 0,
        drawBonusNext: 0,
        drawCutNext: 0,
        handCutNext: 0,
        block: p.pendingBlock,
        pendingBlock: 0,
        atkBuff: 0,
        attacksThisTurn: 0,
        poisonTurns: Math.max(0, p.poisonTurns - 1),
        oil: p.oilPending,
        oilPending: false,
        intent,
        intentState: ns,
        selectedUid: null,
      };
    });
  };

  const enemyAct = () => {
    const st = bRef.current;
    const intent = st.intent;
    const phaseBonus = st.phase2 ? 2 : 0;
    const weak = st.weakenTurns > 0 ? st.weaken : 0;
    const effDmg = (base: number) => Math.max(0, base + atkBonus + phaseBonus - weak);
    // 敌人行动收尾：撒盐的削弱计一回合；毕方的火鸦还在场时再啄一口，然后回到玩家回合
    const finish = (delay: number) => {
      setB((p) => {
        const wt = Math.max(0, p.weakenTurns - 1);
        return { ...p, weakenTurns: wt, weaken: wt > 0 ? p.weaken : 0 };
      });
      if (bRef.current.minionHp > 0 && bRef.current.phase !== "won" && bRef.current.phase !== "lost") {
        later(() => {
          if (bRef.current.minionHp > 0 && bRef.current.phase !== "won" && bRef.current.phase !== "lost") {
            say("毕方唤来的火鸦扑上来啄了你一口！");
            hurtPlayer(3);
          }
        }, delay);
        later(startPlayerTurn, delay + 650);
      } else {
        later(startPlayerTurn, delay);
      }
    };
    if (intent.kind === "attack") {
      hurtPlayer(effDmg(intent.damage ?? 0));
      finish(700);
    } else if (intent.kind === "debuff") {
      if ((intent.damage ?? 0) > 0) hurtPlayer(effDmg(intent.damage ?? 0));
      setB((p) => {
        let next: BattleState = { ...p };
        const logs: string[] = [];
        if (enemyId === "baoxiao") {
          next = { ...next, oilPending: true };
          logs.push("狍鸮的油爪糊了你一手——下一回合手牌费用 +1！");
        }
        if (intent.drawCut) {
          next = { ...next, drawCutNext: next.drawCutNext + intent.drawCut };
          logs.push(
            enemyId === "shixiangui"
              ? `石像鬼的凝视扫过——你的手脚像灌了铅，下回合少抽 ${intent.drawCut} 张牌！`
              : `孢子钻进鼻子——下回合少抽 ${intent.drawCut} 张牌！`,
          );
        }
        if (intent.poison) {
          next = { ...next, poisonTurns: 2 };
          logs.push("毒牙划破皮肤——你中了毒！接下来两个回合开始时，各掉 3 点生命。");
        }
        return logs.length > 0 ? { ...next, log: [...next.log.slice(-4), ...logs] } : next;
      });
      finish(700);
    } else if (intent.kind === "heal") {
      const amount = intent.healSelf ?? 0;
      setB((p) => ({
        ...p,
        enemyHp: Math.min(p.enemyMaxHp, p.enemyHp + amount),
        log: [...p.log.slice(-4), `${def.name}低下头舔了舔伤口，回了 ${amount} 点生命。`],
      }));
      pushFloat(`+${amount}`, "text-[#69d68f]");
      finish(700);
    } else if (intent.kind === "roar") {
      const cut = intent.handCut ?? 1;
      setB((p) => ({
        ...p,
        handCutNext: p.handCutNext + cut,
        log: [...p.log.slice(-4), `${def.name}一声吼叫，震得你手发麻——下回合手牌 -${cut}！`],
      }));
      pushFloat("吼叫！", "text-[#ffd76a]");
      finish(700);
    } else if (intent.kind === "steal") {
      const taken = Math.min(intent.steal ?? 0, runRef.current.coins);
      if (taken > 0) {
        apply((r) => ({ ...r, coins: Math.max(0, r.coins - taken) }));
        sfx.coin();
        pushFloat(`-${taken} 贝币`, "text-[#96690f]", "player");
      }
      say(
        taken > 0
          ? `${def.name}手一伸，摸走了你 ${taken} 贝币！`
          : `${def.name}想偷你的贝币，可你的钱袋比脸还干净。`,
      );
      finish(700);
    } else if (intent.kind === "multi") {
      const hits = intent.hits ?? 3;
      const per = effDmg(intent.damage ?? 4);
      for (let i = 0; i < hits; i++) later(() => hurtPlayer(per), i * 330);
      later(() => finish(550), hits * 330);
    } else if (intent.kind === "charm") {
      // 狐狸面具：Boss 战第一次魅惑无效，用掉即消耗
      if (runRef.current.flags.foxMask) {
        apply((r) => ({ ...r, flags: { ...r.flags, foxMask: false } }));
        pushFloat("面具挡下了！", "text-[#a04a8a]", "player");
        say("白面使了魅惑——你脸上的狐狸面具替你花了她的眼，魅惑落了空！（面具已用掉）");
        finish(700);
        return;
      }
      const now = bRef.current;
      if (now.hand.length > 0) {
        const target = now.hand[Math.floor(Math.random() * now.hand.length)]!;
        setB((p) => ({
          ...p,
          hand: p.hand.map((h) => (h.uid === target.uid ? { ...h, disabled: true } : h)),
          selectedUid: p.selectedUid === target.uid ? null : p.selectedUid,
          log: [...p.log.slice(-4), `白面使了魅惑：你的「${CARDS[target.cardId].name}」这一回合被废了！`],
        }));
        pushFloat("魅惑！", "text-[#a04a8a]", "player");
      } else {
        say("白面使了魅惑，可你手里正好没牌。");
      }
      finish(700);
    } else {
      say(
        intent.label.startsWith("跃起蓄势")
          ? `${def.name}跃到半空蓄势——下一口咬得更疼！`
          : `${def.name}正在蓄力，下一击不好惹……`,
      );
      finish(700);
    }
  };

  // 手牌或体力一变，结束回合的二次确认作废，下次点要重新确认
  useEffect(() => {
    setConfirmEnd(false);
  }, [b.hand, b.energy]);

  const endTurn = () => {
    const st = bRef.current;
    if (st.phase !== "player") return;
    if (pendingRef.current) return; // 有牌在飞，先等它落地再结束回合
    if (st.discardMode) {
      setNotice(`先点一张手牌弃掉它——这是${st.discardLabel}的代价。`);
      sfx.hurt();
      return;
    }
    // 手里还有打得出的牌就别一键白送回合：第一次点只提醒，再点一次才真结束
    const playableLeft = st.hand.some((h) => !h.disabled && costOf(h) <= st.energy);
    if (playableLeft && !confirmEnd) {
      setConfirmEnd(true);
      setNotice("手里还有牌能打——真要结束回合，再点一次。");
      sfx.click();
      return;
    }
    setConfirmEnd(false);
    sfx.click();
    showBanner(`${def.name}的回合`);
    setNotice(null);
    // 回合结束：油腻与魅惑废牌都只持续本回合，在这里一并清除
    setB((p) => ({
      ...p,
      phase: "enemy",
      selectedUid: null,
      oil: false,
      hand: p.hand.map((h) => (h.disabled ? { ...h, disabled: false } : h)),
    }));
    later(enemyAct, 750);
  };

  const intentStyle = INTENT_STYLE[b.intent.kind];
  const intentAdj = atkBonus + (b.phase2 ? 2 : 0) - (b.weakenTurns > 0 ? b.weaken : 0);
  const selectedCard = b.selectedUid != null ? b.hand.find((h) => h.uid === b.selectedUid) : undefined;
  // 提示得说实话：体力不够、攻击牌被魅惑废掉时，不再喊人去点一张根本打不出的牌
  const playableCards = b.hand.filter((h) => !h.disabled && CARDS[h.cardId].cost + (b.oil ? 1 : 0) <= b.energy);
  const hasPlayableAttack = playableCards.some((h) => CARDS[h.cardId].kind === "attack");
  const hasAnyAttack = b.hand.some((h) => CARDS[h.cardId].kind === "attack");
  const battleHint =
    b.phase !== "player"
      ? b.phase === "enemy"
        ? `${def.name}行动中……`
        : b.phase === "won"
          ? "打赢了！"
          : "你倒下了……"
      : b.discardMode
        ? `${b.discardLabel}的代价：点一张手牌，把它弃掉`
        : selectedCard
          ? b.minionHp > 0
            ? `已选中「${CARDS[selectedCard.cardId].name}」——点${def.name}、火鸦，或者再点一次这张牌打${def.name}！`
            : `已选中「${CARDS[selectedCard.cardId].name}」——再点一次这张牌，或者点${def.name}出招！`
          : hasPlayableAttack
            ? "点一张攻击牌选中，再点一次它就打出去"
            : playableCards.length > 0
              ? hasAnyAttack
                ? "攻击牌这回合打不出——先打格挡或抽牌，或者结束回合"
                : "手里没攻击牌——打格挡或抽牌腾位置，下回合补牌"
              : b.hand.length > 0
                ? "这回合没牌打得出了——结束回合吧"
                : "手牌打光了——结束回合吧";

  return (
    <div className="anim-rise mx-auto max-w-xl px-3 pb-4 pt-1.5">
      {/* 动画控制：加速开关常驻；有牌在飞时多一个「跳过动画」（学《弈仙牌》帧顶部的跳过钮） */}
      <div className="mb-0.5 flex items-center justify-end gap-2">
        {fly && (
          <button
            type="button"
            onClick={skipFly}
            aria-label="跳过出牌动画，立即结算"
            className="min-h-[30px] rounded-full border border-[#c98f1f] bg-[#fdf3d8] px-2.5 text-[12px] font-bold text-[#96690f] shadow"
          >
            <span className="inline-flex items-center gap-1">跳过动画 <FastForward className="h-3.5 w-3.5" /></span>
          </button>
        )}
        <button
          type="button"
          onClick={toggleFast}
          aria-pressed={fastFx}
          aria-label={fastFx ? "动画加速已开，点按恢复正常速度" : "动画加速已关，点按开启加速"}
          className={`min-h-[30px] rounded-full border px-2.5 text-[12px] font-bold shadow ${
            fastFx ? "border-[#c8432b] bg-[#c8432b] text-[#fff8ec]" : "border-[#ddd0b4] bg-[#fbf6ea] text-[#66583f]"
          }`}
        >
          {fastFx ? "动画：加速中" : "动画：正常"}
        </button>
      </div>
      {/* 敌方区：暗色戏台——墨底＋一束金光打在立绘上，立绘放大，竖排名签压角（学《暖雪》的明暗对比） */}
      <div
        className="gold-frame relative overflow-hidden rounded-[24px] border-[3px] border-[#2e2a26] px-3 pb-1.5 pt-1.5 shadow-[0_18px_36px_rgba(43,38,32,0.38)]"
        style={{
          background:
            "radial-gradient(ellipse 75% 55% at 50% 24%, rgba(232,200,119,0.38), rgba(232,200,119,0) 60%), radial-gradient(ellipse 60% 45% at 86% 92%, rgba(78,114,99,0.45), rgba(78,114,99,0) 65%), radial-gradient(ellipse 45% 35% at 8% 88%, rgba(194,64,42,0.16), rgba(194,64,42,0) 70%), linear-gradient(175deg, #26302a 0%, #1d241e 55%, #171d18 100%)",
        }}
      >
        <div aria-hidden className="v-text pointer-events-none absolute left-2.5 top-32 z-10 hidden font-hand text-[19px] font-bold tracking-[0.3em] text-[#e8c877]/85 sm:block">
          {def.name}
        </div>
        {/* 戏台空气层：极慢飘落的尘埃＋两团横移的薄雾，慢到不抢卡牌（学《月圆之夜》的雪、《暖雪》的雾） */}
        <div aria-hidden className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
          <div
            className="anim-mist absolute -left-10 bottom-2 h-16 w-3/4 rounded-full"
            style={{ background: "radial-gradient(ellipse at center, rgba(190,214,196,0.13), rgba(190,214,196,0) 70%)" }}
          />
          <div
            className="anim-mist absolute -right-12 top-10 h-14 w-2/3 rounded-full"
            style={{ background: "radial-gradient(ellipse at center, rgba(232,200,119,0.09), rgba(232,200,119,0) 70%)", animationDelay: "-13s" }}
          />
          {STAGE_MOTES.map((m, i) => (
            <span
              key={i}
              className="anim-drift absolute top-0 rounded-full bg-[#f5ead0]"
              style={
                {
                  left: m.left,
                  width: m.size,
                  height: m.size,
                  animationDuration: `${m.dur}s`,
                  animationDelay: `${m.delay}s`,
                  "--drift-x": `${m.dx}px`,
                  "--drift-dy": "360px",
                  "--drift-o": m.o,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="font-hand whitespace-nowrap text-[20px] font-bold leading-tight text-[#f5ead0]">{def.name}</div>
            <div className="whitespace-nowrap text-[12px] leading-tight text-[#cbbd9c]">{def.title}</div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="whitespace-nowrap text-[15px] font-bold text-[#e8c877]">
                生命 {b.enemyHp}/{b.enemyMaxHp}
              </span>
              {b.enemyBlock > 0 && (
                <span className="whitespace-nowrap rounded-full bg-[#5b7a6e] px-2 py-0.5 text-[13px] font-bold text-[#fff8ec]">格挡 {b.enemyBlock}</span>
              )}
              {b.phase2 && (
                <span className="whitespace-nowrap rounded-full bg-[#c8432b] px-2 py-0.5 text-[13px] font-bold text-[#fff8ec]">二阶段 · 攻击 +2</span>
              )}
              {b.weakenTurns > 0 && (
                <span className="whitespace-nowrap rounded-full bg-[#8a6d3b] px-2 py-0.5 text-[13px] font-bold text-[#fff8ec]">
                  被削弱：攻击 -{b.weaken}（剩 {b.weakenTurns} 回合）
                </span>
              )}
            </div>
          </div>
          <div className={`shrink-0 rounded-2xl px-3 py-2 text-center shadow ${intentStyle.cls}`} aria-label={`敌人意图：${b.intent.label}`}>
            <div className="text-[12px] font-bold opacity-90">下一步</div>
            <div className="text-[16px] font-bold leading-tight">
              {intentStyle.icon} {b.intent.label}
              {b.intent.damage != null &&
              atkBonus + (b.phase2 ? 2 : 0) - (b.weakenTurns > 0 ? b.weaken : 0) !== 0
                ? `（实打 ${Math.max(0, b.intent.damage + atkBonus + (b.phase2 ? 2 : 0) - (b.weakenTurns > 0 ? b.weaken : 0))}）`
                : ""}
            </div>
          </div>
        </div>
        <HpBar hp={b.enemyHp} max={b.enemyMaxHp} big />
        <button
          ref={enemyBtnRef}
          type="button"
          onClick={tapEnemy}
          aria-label={selectedCard ? `对${def.name}打出${CARDS[selectedCard.cardId].name}` : def.name}
          className={`relative z-[6] mx-auto mt-0.5 block rounded-[20px] transition ${b.minionHp > 0 ? "w-24 sm:w-28" : run.dishes.length > 0 ? "w-28 sm:w-32" : "w-32 sm:w-40"} ${selectedCard ? "ring-4 ring-[#c8432b] ring-offset-2 ring-offset-[#20261f]" : ""}`}
        >
          <img
            ref={enemyImgRef}
            src={ENEMY_IMG[enemyId]}
            alt={def.name}
            fetchPriority="high"
            className={`anim-float bg-[#f6eeda] rounded-b-[20px] rounded-t-[999px] border-[3px] border-[#e8c877] object-cover object-top shadow-[0_12px_28px_rgba(0,0,0,0.5),0_0_0_2px_rgba(43,38,32,0.6)] ${b.minionHp > 0 ? "h-24 w-24 sm:h-28 sm:w-28" : run.dishes.length > 0 ? "h-28 w-28 sm:h-32 sm:w-32" : "h-32 w-32 sm:h-40 sm:w-40"}`}
          />
          {/* 飞牌落点：命中瞬间先亮一下，伤害大字随后飘出 */}
          {hitFlash > 0 && (
            <span
              key={`flash-${hitFlash}`}
              aria-hidden
              className="anim-flashbg pointer-events-none absolute inset-0 z-10 rounded-[24px]"
              style={{
                background:
                  "radial-gradient(circle at 50% 45%, rgba(255,232,160,0.95), rgba(255,180,80,0.4) 55%, rgba(255,180,80,0) 78%)",
              }}
            />
          )}
          {floats.filter((f) => f.side === "enemy").map((f) => (
            <span
              key={f.key}
              className={`anim-dmg pointer-events-none absolute left-1/2 top-6 z-20 -translate-x-1/2 whitespace-nowrap text-[42px] font-black leading-none ${f.cls}`}
              style={{ textShadow: "0 2px 0 rgba(20,16,8,0.85), 0 0 16px rgba(20,16,8,0.5)" }}
            >
              {f.text}
            </span>
          ))}
        </button>
        {b.minionHp > 0 && (
          <button
            ref={minionBtnRef}
            type="button"
            onClick={tapMinion}
            aria-label={selectedCard ? `对火鸦打出${CARDS[selectedCard.cardId].name}` : "毕方召唤的火鸦"}
            className={`anim-rise mx-auto mt-2 flex w-56 items-center gap-3 rounded-2xl border-2 border-[#c8432b]/60 bg-[#fdf3ec] px-3 py-2 text-left transition ${selectedCard ? "ring-4 ring-[#c8432b] ring-offset-2 ring-offset-[#f4ecd9]" : ""}`}
          >
            <img src={imgHuoya} alt="火鸦" className="anim-float h-14 w-14 shrink-0 rounded-xl border border-[#ddd0b4] bg-[#f6eeda] object-cover" />
            <span className="flex-1">
              <span className="font-hand block text-[18px] font-bold leading-tight">火鸦 · 毕方的帮手</span>
              <span className="block text-[13px] text-[#66583f]">生命 {b.minionHp}/8 · 每回合啄你 3 点</span>
              <span className="mt-1 block">
                <HpBar hp={b.minionHp} max={8} />
              </span>
            </span>
          </button>
        )}
        {/* 意图大白话：把算法式意图翻成一句话写在敌方身下，总数写清，不用猜（学《杀戮尖塔》意图文字框） */}
        <p className="mx-auto mt-1 max-w-[94%] text-center text-[13px] font-semibold leading-snug text-[#ffe9b8]">
          {intentSentence(b.intent, intentAdj, b.block)}
        </p>
        <div className="mt-0.5 flex items-end gap-2">
          {/* 本回合伤害：戏台左下角小面板，实时累计跳数（学《鬼谷八荒》的总伤害面板） */}
          <div className="shrink-0 rounded-xl bg-black/45 px-2.5 py-1.5 text-center" aria-label={`本回合已造成 ${turnDmg} 点伤害`}>
            <div className="text-[11px] font-bold tracking-[0.2em] text-[#cbbd9c]">本回合伤害</div>
            <div key={`dmg-${turnDmg}`} className="anim-numpop font-hand text-[20px] font-black leading-none text-[#ffd76a]">
              {turnDmg}
            </div>
          </div>
          <p className="flex-1 pb-0.5 text-center text-[14px] font-semibold leading-snug text-[#f0b9a6]">{battleHint}</p>
          <div className="w-[86px] shrink-0" aria-hidden />
        </div>
      </div>

      {/* 战报/提醒/油腻共用一槽（同一高度）：提醒出现时顶替战报，不再把手牌和结束回合顶出屏 */}
      {notice ? (
        <p className="anim-rise mt-1.5 flex max-h-[36px] min-h-[28px] items-center justify-center rounded-2xl bg-[#f7e3dc] px-3 py-1 text-center text-[15px] font-bold leading-snug text-[#c8432b]">{notice}</p>
      ) : b.oil ? (
        <p className="anim-rise mt-1.5 flex max-h-[36px] min-h-[28px] items-center justify-center rounded-2xl bg-[#f3e2c7] px-3 py-1 text-center text-[15px] font-bold leading-snug text-[#8a6d3b]">
          🛢 油腻缠手：本回合所有手牌费用 +1
        </p>
      ) : (
        <div className="panel no-scrollbar mt-1.5 max-h-[36px] min-h-[28px] overflow-y-auto rounded-2xl px-3 py-1 text-[13px] leading-snug text-[#66583f]">
          {b.log.map((line, i) => (
            <p key={i} className={i === b.log.length - 1 ? "font-semibold text-[#2e2a26]" : ""}>
              {line}
            </p>
          ))}
        </div>
      )}

      {/* 玩家状态 */}
      <div key={`player-${playerFx}`} className={`relative ${playerFx > 0 ? "anim-hurt mt-1" : "mt-1"}`}>
        {floats.filter((f) => f.side === "player").map((f, i) => (
          <span
            key={f.key}
            aria-hidden
            className={`anim-dmg pointer-events-none absolute -top-7 z-20 whitespace-nowrap text-[34px] font-black leading-none ${f.cls}`}
            style={{ left: `calc(52% + ${i * 22}px)`, textShadow: "0 2px 0 rgba(251,246,234,0.95), 0 0 14px rgba(251,246,234,0.85)" }}
          >
            {f.text}
          </span>
        ))}
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[16px] font-bold">
            <Heart className="h-5 w-5 text-[#c8432b]" fill="#c8432b" /> {run.hp}/{run.maxHp}
          </span>
          <div className="flex-1">
            <HpBar hp={run.hp} max={run.maxHp} big />
          </div>
          {b.block > 0 && (
            <span key={`block-${b.block}`} className="anim-block-pop rounded-full bg-[#5b7a6e] px-2.5 py-1 text-[14px] font-bold text-[#fff8ec]">
              格挡 {b.block}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] font-semibold">
          <span aria-label={`体力 ${b.energy}`}>
            体力{" "}
            {Array.from({ length: Math.max(BASE_ENERGY, b.energy) }).map((_, i) => (
              <span key={i} className={i < b.energy ? "text-[#c98f1f]" : "text-[#b8a888]"}>
                {i < b.energy ? "●" : "○"}
              </span>
            ))}{" "}
            {b.energy}
          </span>
          <span className="text-[#66583f]">第 {b.turn} 回合</span>
          <span className="text-[#66583f]">抽牌堆 {b.drawPile.length} · 弃牌 {b.discardPile.length}</span>
          {b.atkBuff > 0 && <span className="text-[#c8432b]">攻击 +{b.atkBuff}（本回合）</span>}
          <span className="text-[#96690f]">
            {run.relic === "paoding" && "「庖丁」攻击 +2"}
            {run.relic === "dashao" && "「大勺」开场格挡 5"}
            {run.relic === "wenhuo" && "「文火」每回合回 2"}
          </span>
          {b.poisonTurns > 0 && <span className="font-bold text-[#4a7a3a]">中毒：回合开始掉 3 血（剩 {b.poisonTurns} 回合）</span>}
          {b.energyBonusNext > 0 && <span className="text-[#5b7a6e]">下回合体力 +{b.energyBonusNext}</span>}
          {b.drawBonusNext > 0 && <span className="text-[#5b7a6e]">下回合多抽 {b.drawBonusNext} 张</span>}
          {b.pendingBlock > 0 && <span className="text-[#5b7a6e]">下回合开始得格挡 {b.pendingBlock}</span>}
        </div>
      </div>

      {/* 菜格 */}
      <div className="mt-1">
        <div className="mb-0.5 text-[12px] font-bold text-[#66583f]">菜格（点一下就吃）{run.dishes.length === 0 && <span className="font-semibold text-[#877653]"> · 空着——这场没菜可吃</span>}</div>
        {run.dishes.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: MAX_DISHES }).map((_, i) => {
            const dishId = run.dishes[i];
            if (!dishId) {
              return (
                <div key={i} className="flex h-[54px] items-center justify-center rounded-2xl border-2 border-dashed border-[#ddd0b4] text-[13px] text-[#877653]">
                  空菜格
                </div>
              );
            }
            const dish = DISHES[dishId];
            return (
              <button
                key={i}
                type="button"
                disabled={b.phase !== "player"}
                onClick={() => eatDish(i)}
                aria-label={`吃${dish.name}：${dishEffectText(dish, dishBoostFor(run, dish) + (run.dishBonus[i] ?? 0))}`}
                className="h-[54px] overflow-hidden rounded-2xl border-2 border-[#c98f1f] px-1.5 py-1 text-left shadow-[0_4px_0_#cbbd9c,0_8px_14px_rgba(150,105,15,0.18)] disabled:opacity-40 [background:linear-gradient(170deg,#fdf6e0,#f9e7bd)]"
              >
                <span className="font-hand block truncate text-[15px] font-bold leading-tight">{dish.name}</span>
                <span className="line-clamp-2 block text-[10.5px] leading-tight text-[#66583f]">
                  {dishEffectText(dish, dishBoostFor(run, dish) + (run.dishBonus[i] ?? 0))}
                </span>
              </button>
            );
          })}
        </div>
        )}
      </div>

      {/* 手牌：底部扇形展开，深色厚边＋描金内圈，类别色带压顶，费用做成菱形宝石；选中牌上浮放大 */}
      <div className="mt-1.5 flex items-stretch justify-center px-2 pb-1">
        {b.hand.map((card, ci) => {
          const defCard = CARDS[card.cardId];
          const cost = costOf(card);
          const selected = b.selectedUid === card.uid;
          const cantAfford = b.energy < cost;
          const overlap = b.hand.length >= 4 && ci > 0;
          const n = b.hand.length;
          const rot = n > 1 ? (ci - (n - 1) / 2) * 3.5 : 0;
          const tierCls = cost >= 3 ? "bg-[#c8432b]" : cost === 2 ? "bg-[#c98f1f]" : "bg-[#5b7a6e]";
          const kindMeta = KIND_META[defCard.kind] ?? { label: "", cls: "bg-[#4a4238]" };
          // 实打数：庖丁 +2、本回合攻击加成、带菜/伤过半/已出过攻击牌的条件加成全算进去写在牌面上，不用心算
          const atkAll = b.atkBuff + (run.relic === "paoding" ? 2 : 0);
          let effHit = defCard.value + atkAll;
          if (defCard.executeBelowHalf && b.enemyHp < b.enemyMaxHp / 2) effHit = defCard.executeBelowHalf + atkAll;
          if (defCard.dishBonusDamage && run.dishes.length > 0) effHit = defCard.dishBonusDamage + atkAll;
          if (defCard.strongerIfAttacked && b.attacksThisTurn > 0) effHit = defCard.strongerIfAttacked + atkAll;
          const showEff = defCard.kind === "attack" && effHit !== defCard.value;
          return (
            <button
              key={card.uid}
              data-hand-uid={card.uid}
              type="button"
              disabled={b.phase !== "player"}
              onClick={() => playCard(card)}
              aria-label={`手牌${defCard.name}，费用${cost}，${defCard.text}${showEff ? `，实打 ${effHit}${defCard.hits && defCard.hits > 1 ? `×${defCard.hits}` : ""}` : ""}${card.disabled ? "，已被魅惑废掉" : ""}`}
              style={{
                ...(overlap ? { marginLeft: b.hand.length >= 6 ? -16 : -8 } : {}),
                transform: selected ? "translateY(-14px) scale(1.07)" : `rotate(${rot}deg)`,
                transformOrigin: "50% 110%",
                zIndex: selected ? 30 : ci + 1,
              }}
              className={`relative flex min-h-[92px] min-w-0 max-w-[118px] flex-1 basis-0 flex-col items-center overflow-hidden rounded-2xl border-[3px] pb-1 transition disabled:opacity-60 ${
                selected
                  ? "anim-card-sel border-[#2e2a26] bg-[#fff8ec]"
                  : card.disabled
                    ? "border-[#2e2a26]/60 bg-[#e9e0c9] grayscale"
                    : "border-[#2e2a26] shadow-[inset_0_0_0_2px_#e8c877,0_6px_14px_rgba(84,66,38,0.28)] [background:linear-gradient(175deg,#fffdf6_0%,#fff8ec_60%,#f7ecd2_100%)]"
              }`}
            >
              {/* 类别字靠右、菱形下移一档：以前菱形压进色带，把类别字盖住一半（第九轮测试员截图实测） */}
              <span className={`block w-full py-0.5 pr-1.5 text-right text-[11px] font-bold tracking-[0.1em] text-[#fff8ec] ${kindMeta.cls}`}>
                {kindMeta.label}
              </span>
              <span aria-hidden className={`absolute right-1.5 top-9 h-2.5 w-2.5 rotate-45 border border-[#2e2a26]/50 ${tierCls}`} />
              <span className="-mt-2 flex justify-center">
                <span
                  className={`flex h-6 w-6 rotate-45 items-center justify-center rounded-[6px] border-2 border-[#2e2a26] ${cantAfford && !card.disabled ? "bg-[#877653]" : tierCls}`}
                >
                  <span className="-rotate-45 text-[14px] font-black text-[#fff8ec]">{cost}</span>
                </span>
              </span>
              <span className="font-hand mt-0.5 px-1 text-[19px] font-bold leading-none text-[#7a5410]">{defCard.name}</span>
              <span className="mt-1 line-clamp-3 px-1 text-center text-[11.5px] leading-tight text-[#66583f] [text-wrap:balance]">{defCard.text}</span>
              {showEff && <span className="text-[12px] font-bold text-[#c8432b]">实打 {effHit}{defCard.hits && defCard.hits > 1 ? `×${defCard.hits}` : ""}</span>}
              {card.disabled && <span className="font-hand absolute inset-0 flex items-center justify-center text-3xl font-bold text-[#c8432b]/70">废</span>}
            </button>
          );
        })}
        {b.hand.length === 0 && <p className="py-8 text-[15px] text-[#66583f]">手牌打光了，结束回合吧。</p>}
      </div>

      {/* 结束回合吸底：带菜/提醒/状态行再高，这个按钮也钉在屏底不用滑 */}
      <div className="sticky bottom-2 z-20 mt-1.5 rounded-3xl bg-[#f4ecd9]/90 p-1 shadow-[0_10px_24px_rgba(46,42,38,0.25)] backdrop-blur">
        <BigButton color="cinnabar" onClick={endTurn} disabled={b.phase !== "player"} ariaLabel="结束回合">
          {b.phase === "player" ? (confirmEnd ? "还有牌能打 · 再点一次结束回合" : "结束回合") : b.phase === "enemy" ? `${def.name}行动中……` : b.phase === "won" ? "胜利！" : "……"}
        </BigButton>
      </div>

      {b.phase === "won" && b.reward && (
        <div className="anim-rise fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl px-5 pb-8">
          <div className="rounded-3xl border-2 border-[#c98f1f] bg-[#fbf6ea] px-5 py-4 text-center shadow-2xl">
            <div className="font-hand text-3xl font-bold text-[#c8432b]">打赢了！</div>
            <p className="mt-1 text-[16px]">得 {b.reward.coins} 贝币 · 掉落的食材，去结算时自选</p>
          </div>
        </div>
      )}
      {b.phase === "lost" && (
        <div className="anim-rise fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl px-5 pb-8">
          <div className="rounded-3xl border-2 border-[#2e2a26] bg-[#2e2a26] px-5 py-4 text-center text-[#fbf6ea] shadow-2xl">
            <div className="font-hand text-3xl font-bold">锅凉了……</div>
            <p className="mt-1 text-[15px] opacity-80">你倒在了{def.name}面前。这一局，到此为止。</p>
          </div>
        </div>
      )}

      {/* 回合切换横幅：居中金字闪现（学《杀戮尖塔》的「玩家回合」横幅），不挡操作 */}
      {banner && (
        <div key={banner.key} aria-hidden className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center">
          <div
            className="anim-banner px-10 py-3 text-center"
            style={{
              background: "linear-gradient(90deg, rgba(24,20,12,0) 0%, rgba(24,20,12,0.88) 18%, rgba(24,20,12,0.88) 82%, rgba(24,20,12,0) 100%)",
            }}
          >
            <span className="font-hand whitespace-nowrap text-[34px] font-black tracking-[0.18em] text-[#ffd76a]" style={{ textShadow: "0 2px 0 rgba(0,0,0,0.6), 0 0 22px rgba(255,190,60,0.45)" }}>
              {banner.text}
            </span>
          </div>
        </div>
      )}

      {/* 飞牌本体：一张小卡沿弧线从手牌飞向目标，落地才结算（飞—落点—命中三段） */}
      {fly && (
        <div
          key={fly.key}
          aria-hidden
          className="anim-fly pointer-events-none fixed z-[60]"
          style={
            {
              left: fly.x,
              top: fly.y,
              "--fly-dx": `${fly.dx}px`,
              "--fly-dy": `${fly.dy}px`,
              "--fly-dur": fastFx ? "70ms" : "380ms",
            } as React.CSSProperties
          }
        >
          <div className="flex h-[104px] w-[76px] flex-col items-center overflow-hidden rounded-xl border-[3px] border-[#2e2a26] bg-[#fff8ec] shadow-[0_14px_28px_rgba(0,0,0,0.45),inset_0_0_0_2px_#e8c877]">
            <span className={`block w-full py-0.5 text-center text-[10px] font-bold tracking-[0.3em] text-[#fff8ec] ${(KIND_META[CARDS[fly.cardId].kind] ?? { cls: "bg-[#4a4238]" }).cls}`}>
              {(KIND_META[CARDS[fly.cardId].kind] ?? { label: "" }).label}
            </span>
            <span className="font-hand mt-2 px-1 text-center text-[24px] font-bold leading-none text-[#7a5410]">{CARDS[fly.cardId].name}</span>
            <span className="mt-1.5 px-1.5 text-center text-[11px] leading-tight text-[#66583f]">{CARDS[fly.cardId].text}</span>
          </div>
        </div>
      )}

      {/* 吃九尾宴：全屏金光 */}
      {goldKey > 0 && (
        <div
          key={goldKey}
          aria-hidden
          className="anim-gold pointer-events-none fixed inset-0 z-50"
          style={{
            background:
              "radial-gradient(circle at 50% 38%, rgba(255,216,96,0.95), rgba(255,176,44,0.55) 45%, rgba(255,176,44,0) 78%)",
          }}
        />
      )}

      {/* Boss 登场演出 */}
      {bossIntro && (
        <button
          type="button"
          aria-label={`跳过${def.name}登场演出`}
          onClick={() => setBossIntro(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#2e2a26]/90 px-6"
        >
          <img
            src={ENEMY_IMG[enemyId]}
            alt={def.name}
            className="anim-boss-in w-72 max-w-[80vw] rounded-[32px] border-4 border-[#c98f1f] bg-[#f6eeda] shadow-2xl"
          />
          <div className="font-hand anim-boss-in mt-5 text-5xl font-bold tracking-wide text-[#fdf3d8]">{def.name}</div>
          <div className="mt-2 text-[16px] text-[#fbf6ea]/85">
            {enemyId === "bifang" ? "雁荡之主 · 残页就压在绝顶的火枫底下" : "青丘之主 · 残页就压在她的尾巴底下"}
          </div>
          <div className="mt-8 text-[13px] text-[#fbf6ea]/60">点一下跳过登场</div>
        </button>
      )}
    </div>
  );
}

// ================= 战斗奖励（食材三选一 → 精英稀有 → 新牌三选一；点过即打勾锁定，不能重复领） =================
/** 某样食材能做哪些菜（含百味羹：任意食材都算） */
function dishesUsing(ing: IngredientId): string[] {
  return DISH_ORDER.map((id) => DISHES[id])
    .filter((d) => (d.needs[ing] ?? 0) > 0 || d.anyCount != null)
    .map((d) => d.name);
}

function RewardScreen({
  run,
  reward,
  choices,
  onPickIngredient,
  onPickRare,
  onPickCard,
  onSkipCard,
}: {
  run: RunState;
  reward: BattleReward;
  choices: CardId[];
  onPickIngredient: (ing: IngredientId) => void;
  onPickRare: (ing: IngredientId) => void;
  onPickCard: (card: CardId) => void;
  onSkipCard: () => void;
}) {
  const [step, setStep] = useState<"ingredient" | "rare" | "card">("ingredient");
  // 已点选的选项 key：点过一次立刻打勾＋变灰锁定，任何选项都不能再点（防重复领取）
  const [picked, setPicked] = useState<string | null>(null);
  const [pickedIng, setPickedIng] = useState<IngredientId | null>(null);
  // 每进入下一步，锁定状态清零（本步内的锁定靠 picked 本身）
  useEffect(() => {
    setPicked(null);
  }, [step]);
  // 稀有池去掉刚在上一步拿过的同种食材，避免出现重复的「再来一份」
  const rareOptions = RARE_POOL.filter((ing) => ing !== pickedIng);

  const lockAnd = (key: string, fn: () => void, next?: () => void) => {
    if (picked) return;
    sfx.select();
    setPicked(key);
    fn();
    if (next) window.setTimeout(next, 550);
  };

  const ingredientBtn =
    "rounded-3xl border-2 border-[#5b7a6e] bg-[#fffdf6] px-4 py-4 text-left shadow-[0_4px_0_rgba(0,0,0,0.45)] transition active:translate-y-0.5 disabled:cursor-not-allowed";

  // 奖励演出：全屏暗下戏台，战利品在暗场中央陈列（学《暖雪》「获取新的神兵」、《月圆之夜》的并排选卡）
  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto"
      style={{
        background:
          "radial-gradient(ellipse 85% 55% at 50% 26%, rgba(232,200,119,0.16), rgba(232,200,119,0) 60%), radial-gradient(ellipse 60% 40% at 85% 95%, rgba(91,122,110,0.25), rgba(91,122,110,0) 65%), rgba(15,19,16,0.96)",
      }}
    >
    <div className="anim-rise mx-auto flex min-h-full max-w-xl flex-col justify-center px-5 py-8">
      <div className="text-center">
        <div className="text-[13px] font-bold tracking-[0.5em] text-[#cbbd9c]">— 战 利 品 —</div>
        <div className="font-hand mt-1 text-[44px] font-black leading-tight text-[#ffd76a]" style={{ textShadow: "0 2px 0 rgba(0,0,0,0.55), 0 0 24px rgba(255,190,60,0.35)" }}>
          打赢了！
        </div>
        <p className="mt-1 text-[16px] text-[#f5ead0]">
          战利品：<span className="font-bold text-[#ffd76a]">{reward.coins} 贝币</span>
          <span className="text-[#cbbd9c]">（已收好，你现在有 {run.coins} 贝币）</span>
        </p>
      </div>

      {step === "ingredient" && (
        <div className="anim-rise">
          <p className="mt-4 text-center text-[16px] font-semibold text-[#f5ead0]">异兽掉了一地食材——挑一样带走（×{reward.dropCount}）：</p>
          <div className="mt-4 flex flex-col gap-3">
            {reward.dropPool.map((ing) => {
              const isPicked = picked === `ing-${ing}`;
              const locked = picked !== null;
              return (
                <button
                  key={ing}
                  type="button"
                  disabled={locked}
                  onClick={() =>
                    lockAnd(
                      `ing-${ing}`,
                      () => {
                        setPickedIng(ing);
                        onPickIngredient(ing);
                      },
                      () => setStep(reward.elite ? "rare" : "card"),
                    )
                  }
                  aria-label={`选择食材${INGREDIENTS[ing].name}${isPicked ? "，已选" : ""}`}
                  className={`${ingredientBtn} ${locked ? "opacity-50 saturate-50" : ""} ${isPicked ? "border-[#5b7a6e] bg-[#eef3ea] opacity-100" : ""}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <span className="font-hand text-[24px] font-bold leading-none">{INGREDIENTS[ing].name}</span>
                      <span className="ml-2 text-[13px] text-[#877653]">你有 {run.ingredients[ing]} 份</span>
                      <div className="mt-1 text-[14px] text-[#66583f]">{INGREDIENTS[ing].blurb}</div>
                      <div className="mt-0.5 text-[13px] font-semibold text-[#5b7a6e]">能做：{dishesUsing(ing).join("、")}</div>
                    </div>
                    <span className={`shrink-0 rounded-xl px-3 py-2 text-[15px] font-bold text-[#fff8ec] ${isPicked ? "bg-[#5b7a6e]" : "bg-[#5b7a6e]"}`}>
                      {isPicked ? "✓ 已带走" : `带走 ×${reward.dropCount}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          {picked && <p className="mt-3 text-center text-[14px] font-semibold text-[#9fc4ae]">已收好，锁定了——不会重复领取。</p>}
        </div>
      )}

      {step === "rare" && (
        <div className="anim-rise">
          <p className="mt-4 text-center text-[16px] font-semibold text-[#f5ead0]">{rareOptions.length > 1 ? "精英身上还摸出一份稀有食材——再挑一样：" : "精英身上还摸出一份稀有食材——收下它："}</p>
          <div className="mt-4 flex flex-col gap-3">
            {rareOptions.map((ing) => {
              const isPicked = picked === `rare-${ing}`;
              const locked = picked !== null;
              return (
                <button
                  key={ing}
                  type="button"
                  disabled={locked}
                  onClick={() =>
                    lockAnd(`rare-${ing}`, () => onPickRare(ing), () => setStep("card"))
                  }
                  aria-label={`选择稀有食材${INGREDIENTS[ing].name}${isPicked ? "，已选" : ""}`}
                  className={`rounded-3xl border-2 border-[#c98f1f] bg-[#fdf6e0] px-4 py-4 text-left shadow-[0_4px_0_#cbbd9c] transition active:translate-y-0.5 disabled:cursor-not-allowed ${locked ? "opacity-50 saturate-50" : ""} ${isPicked ? "bg-[#eef3ea] opacity-100" : ""}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <span className="font-hand text-[24px] font-bold leading-none">{INGREDIENTS[ing].name}</span>
                      <span className="ml-2 rounded-full bg-[#c98f1f] px-2 py-0.5 text-[12px] font-bold text-[#fff8ec]">稀有</span>
                      <span className="ml-2 text-[13px] text-[#877653]">你有 {run.ingredients[ing]} 份</span>
                      <div className="mt-1 text-[14px] text-[#66583f]">{INGREDIENTS[ing].blurb}</div>
                      <div className="mt-0.5 text-[13px] font-semibold text-[#5b7a6e]">能做：{dishesUsing(ing).join("、")}</div>
                    </div>
                    <span className="shrink-0 rounded-xl bg-[#c98f1f] px-3 py-2 text-[15px] font-bold text-[#fff8ec]">
                      {isPicked ? "✓ 已带走" : "带走 ×1"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          {picked && <p className="mt-3 text-center text-[14px] font-semibold text-[#9fc4ae]">已收好，锁定了——不会重复领取。</p>}
        </div>
      )}

      {step === "card" && (
        <div className="anim-rise">
          <p className="mt-4 text-center text-[15px] text-[#cbbd9c]">异兽还掉了一地运刀心得——挑一张，收进你的牌组：</p>
          {/* 新牌并排陈列：与战斗手牌同款卡面（类别色带＋菱形费用＋金色书法名），选中一张，其余两张淡出 */}
          <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
            {choices.map((cid) => {
              const c = CARDS[cid];
              const isPicked = picked === `card-${cid}`;
              const locked = picked !== null;
              const kindMeta = KIND_META[c.kind] ?? { label: "", cls: "bg-[#4a4238]" };
              const tierCls = c.cost >= 3 ? "bg-[#c8432b]" : c.cost === 2 ? "bg-[#c98f1f]" : "bg-[#5b7a6e]";
              return (
                <button
                  key={cid}
                  type="button"
                  disabled={locked}
                  onClick={() => lockAnd(`card-${cid}`, () => {}, () => onPickCard(cid))}
                  aria-label={`选择新牌${c.name}：${c.text}${cardActualText(run, c) ? `，${cardActualText(run, c)}` : ""}，耗${c.cost}体力${isPicked ? "，已选" : ""}`}
                  className={`relative flex min-h-[196px] flex-col items-center overflow-hidden rounded-2xl border-[3px] border-[#2e2a26] bg-[#fffdf6] pb-3 shadow-[inset_0_0_0_2px_#e8c877,0_10px_24px_rgba(0,0,0,0.5)] transition duration-500 disabled:cursor-not-allowed ${
                    isPicked ? "anim-pick ring-4 ring-[#ffd76a]" : locked ? "opacity-35 saturate-50" : ""
                  }`}
                >
                  {/* 类别字靠右避开费用菱形：以前居中，菱形正好盖住第二个字（第九轮测试员截图实测） */}
                  <span className={`block w-full py-1 pr-2.5 text-right text-[11px] font-bold tracking-[0.2em] text-[#fff8ec] ${kindMeta.cls}`}>
                    {kindMeta.label}
                  </span>
                  <span className="-mt-2.5 flex justify-center">
                    <span className={`flex h-8 w-8 rotate-45 items-center justify-center rounded-[7px] border-2 border-[#2e2a26] ${tierCls}`}>
                      <span className="-rotate-45 text-[16px] font-black text-[#fff8ec]">{c.cost}</span>
                    </span>
                  </span>
                  <span className="font-hand mt-1.5 px-1 text-center text-[24px] font-bold leading-none text-[#7a5410]">{c.name}</span>
                  <span className="mt-2 px-1.5 text-center text-[12.5px] leading-snug text-[#66583f] [text-wrap:balance]">{c.text}</span>
                  {cardActualText(run, c) && <span className="mt-0.5 whitespace-nowrap text-[12.5px] font-bold text-[#c8432b]">{cardActualText(run, c)}</span>}
                  <span className="mt-1 text-[12px] font-semibold text-[#877653]">
                    牌组里已有 {run.deck.filter((x) => x === cid).length} 张
                  </span>
                  <span className={`mt-auto pt-2 text-[13px] font-bold ${isPicked ? "text-[#c8432b]" : "text-[#877653]"}`}>
                    {isPicked ? "✓ 就它了" : "耗 " + c.cost + " 体力"}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={picked !== null}
            onClick={() => {
              if (picked) return;
              sfx.coin();
              setPicked("skip");
              window.setTimeout(onSkipCard, 500); // 先让其余卡淡出，再离开奖励场
            }}
            className="mt-5 min-h-[48px] w-full rounded-xl border border-[#cbbd9c]/50 bg-white/10 text-[16px] font-bold text-[#f5ead0] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {picked === "skip" ? "✓ 已换 10 贝币" : `都不要，得 10 贝币（牌组保持精简，现在 ${run.deck.length} 张）`}
          </button>
        </div>
      )}
    </div>
    </div>
  );
}

// ================= 结算 =================
function WinScreen({ run, wins, praise, onRestart, onTitle }: { run: RunState; wins: number | null; praise: number | null; onRestart: () => void; onTitle: () => void }) {
  const v2 = run.volume === 2;
  return (
    <div className="anim-rise mx-auto max-w-xl px-5 pb-44 pt-4 text-center">
      <div className="anim-page-fall mx-auto w-fit rounded-lg border-2 border-[#c98f1f] bg-[#fdf6e0] px-5 py-2 shadow-lg">
        <div className="font-hand text-[15px] tracking-[0.3em] text-[#96690f]">残页入手</div>
        <div className="font-hand text-3xl font-bold text-[#c8432b]">{v2 ? "赤羽火枫宴" : "白面九尾宴"}</div>
      </div>
      <img
        src={v2 ? imgBifang : imgJiuweihu}
        alt={v2 ? "毕方·赤羽" : "九尾狐·白面"}
        className="mx-auto mt-3 w-36 rounded-[24px] border-2 border-[#ddd0b4] shadow-lg"
      />
      {/* 战绩排在剧情前面：以前一大段话在前，战绩行只露数字、标签被吸底按钮盖住（第九轮测试员实测） */}
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
          <div className="font-hand text-3xl font-bold">{run.turnsPlayed}</div>
          <div className="text-[13px] text-[#66583f]">本局回合数</div>
        </div>
        <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
          <div className="font-hand text-3xl font-bold">{run.dishesEaten}</div>
          <div className="text-[13px] text-[#66583f]">本局用菜数</div>
        </div>
        <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
          <div className="font-hand text-3xl font-bold">{run.battlesWon + 1}</div>
          <div className="text-[13px] text-[#66583f]">击败敌人数</div>
        </div>
        <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
          <div className="font-hand text-3xl font-bold">{run.hp}</div>
          <div className="text-[13px] text-[#66583f]">剩余生命</div>
        </div>
        <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
          <div className="font-hand text-3xl font-bold">{run.coins}</div>
          <div className="text-[13px] text-[#66583f]">剩余贝币</div>
        </div>
        <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
          <div className="font-hand text-3xl font-bold">{wins ?? "…"}</div>
          <div className="text-[13px] text-[#66583f]">历史通关</div>
        </div>
      </div>
      <p className="mt-3 text-[14px] text-[#66583f]">
        《山海食单》残页收集：{v2 ? "2" : "1"} / ？——{v2 ? "第三卷，敬请期待。" : "第二卷「雁荡山」已解锁。"}
        {praise != null && <span className="font-bold text-[#96690f]"> 本次通关 +1 好评（现有 {praise} 个，去标题画面兑换开局加成）</span>}
      </p>
      {v2 ? (
        <>
          <p className="mt-4 text-left text-[16px] leading-relaxed">
            赤羽收起火焰，单足立在火枫上，把残页衔到你面前：「……服了。食单的第二页，归你了。你的锅，比我的火还稳。」
          </p>
          <p className="mt-2 text-left text-[16px] leading-relaxed">
            你背着锅下了山。食肆的灶头上方，第一页旁边，又端端正正贴上了第二页。
            那只报信的火鸦蹲在招牌上，尾巴上的火星一明一灭，像是在替你看店。
          </p>
          <p className="mt-2 text-left text-[16px] leading-relaxed">
            入夜，食肆门口的灯又亮了。这一回，排队讨汤的山民从街头排到了街尾——
            有人说明儿要带自家的山货来，换你一碗雁荡全席。
          </p>
          <p className="mt-2 text-left text-[15px] leading-relaxed text-[#66583f]">
            食单凑齐了两页，可还缺着许多页——下一座山在哪儿，师父还是没说完。（第三卷，敬请期待）
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 text-left text-[16px] leading-relaxed">
            白面收起九条尾巴，把残页推到你面前：「手艺不错。食单的第一页，归你了。」
          </p>
          <p className="mt-2 text-left text-[16px] leading-relaxed">
            你背着锅下了山。山脚那间塌了半边的食肆还在，你擦净灶台，把残页端端正正贴在灶头上方。
            灰凉了三年——明早，就重新生火。精卫衔着石子落在招牌上，叽叽喳喳，像是在道喜。
          </p>
          <p className="mt-2 text-left text-[16px] leading-relaxed">
            入夜，你在食肆门口挂起一盏灯。灯光不大，却是这条街三年来亮起的第一盏——
            路过的山民抬起头看了又看，说明儿一早，要来讨头一碗汤喝。
          </p>
          <p className="mt-2 text-left text-[15px] leading-relaxed text-[#66583f]">
            食肆重开有了第一页，可食单还缺着许多页——下一座山在哪儿，师父没说完。（第二卷「雁荡山」已解锁，去标题画面选卷吧）
          </p>
        </>
      )}
      <div className="sticky bottom-3 z-20 mt-6 flex flex-col gap-2 rounded-3xl bg-[#f4ecd9]/90 p-1.5 shadow-[0_10px_24px_rgba(46,42,38,0.25)] backdrop-blur">
        <BigButton color="cinnabar" onClick={onRestart} ariaLabel="再来一局">
          <span className="inline-flex items-center gap-2">
            <RotateCcw className="h-5 w-5" /> 再来一局
          </span>
        </BigButton>
        <BigButton color="paper" onClick={onTitle} ariaLabel="回到标题">
          回到标题
        </BigButton>
      </div>
    </div>
  );
}

function LoseScreen({ run, atNode, onRestart, onTitle }: { run: RunState | null; atNode: number; onRestart: () => void; onTitle: () => void }) {
  const node = (run?.volume === 2 ? MAP_NODES_V2 : MAP_NODES)[atNode];
  return (
    <div className="anim-rise mx-auto max-w-xl px-5 pb-44 pt-6 text-center">
      <div className="text-6xl" aria-hidden>
        🍲
      </div>
      <h2 className="font-hand mt-3 text-4xl font-bold">这一锅，没端到山顶</h2>
      <p className="mt-3 text-[16px] leading-relaxed text-[#66583f]">
        你倒在了「{node ? node.label : "山路上"}」。山里的规矩：厨子可以输，锅不能凉——
        拾掇拾掇，重新进山就是。
      </p>
      {run && (
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
            <div className="font-hand text-3xl font-bold">{run.turnsPlayed}</div>
            <div className="text-[13px] text-[#66583f]">本局回合数</div>
          </div>
          <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
            <div className="font-hand text-3xl font-bold">{run.dishesEaten}</div>
            <div className="text-[13px] text-[#66583f]">本局用菜数</div>
          </div>
          <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
            <div className="font-hand text-3xl font-bold">{run.battlesWon}</div>
            <div className="text-[13px] text-[#66583f]">击败敌人数</div>
          </div>
          <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
            <div className="font-hand text-3xl font-bold">{run.hp}</div>
            <div className="text-[13px] text-[#66583f]">剩余生命</div>
          </div>
          <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
            <div className="font-hand text-3xl font-bold">{run.coins}</div>
            <div className="text-[13px] text-[#66583f]">剩余贝币</div>
          </div>
          <div className="rounded-2xl bg-[#f3ead6] px-2 py-3">
            <div className="font-hand text-3xl font-bold">{atNode}</div>
            <div className="text-[13px] text-[#66583f]">倒下的节点</div>
          </div>
        </div>
      )}
      <div className="sticky bottom-3 z-20 mt-7 flex flex-col gap-2 rounded-3xl bg-[#f4ecd9]/90 p-1.5 shadow-[0_10px_24px_rgba(46,42,38,0.25)] backdrop-blur">
        <BigButton color="cinnabar" onClick={onRestart} ariaLabel="重新进山">
          <span className="inline-flex items-center gap-2">
            <RotateCcw className="h-5 w-5" /> 重新进山
          </span>
        </BigButton>
        <BigButton color="paper" onClick={onTitle} ariaLabel="回到标题">
          回到标题
        </BigButton>
      </div>
    </div>
  );
}

// ================= 新手引导（第一局 5 步，之后不再弹） =================
const GUIDE_STEPS: { title: string; text: string }[] = [
  {
    title: "小灶指点 · 一",
    text: "走地图：点亮着朱砂圈的节点往山顶走，岔口二选一——打异兽拿食材，或碰奇遇看运气。",
  },
  {
    title: "小灶指点 · 二",
    text: "出牌：攻击牌点一下选中、再点一次它就打出去（也可以点异兽），功能牌点一下直接生效，每回合体力回满 3 点，打完点「结束回合」。",
  },
  {
    title: "小灶指点 · 三",
    text: "挑食材：点食材前先看它下面那行小字——「能做：……」写着这份食材能做成哪些菜。挑能凑成菜的拿，别乱拿。",
  },
  {
    title: "小灶指点 · 四",
    text: "做菜：打来的食材在篝火边做成菜，战斗中点一下菜格就能吃，做过的菜会永久记进图鉴。",
  },
  {
    title: "小灶指点 · 五",
    text: "攒食材做菜，Boss 前吃饱再上——空手上山顶是要吃亏的。",
  },
];

function GuideBubble({ step, onNext, onSkip }: { step: number; onNext: () => void; onSkip: () => void }) {
  const def = GUIDE_STEPS[step - 1];
  if (!def) return null;
  const last = step >= GUIDE_STEPS.length;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-xl px-4 pb-5">
      <div className="anim-rise rounded-3xl border-2 border-[#c8432b] bg-[#fff8ec] px-4 py-3 shadow-2xl">
        <div className="font-hand text-[19px] font-bold text-[#c8432b]">{def.title}</div>
        <p className="mt-0.5 text-[15px] leading-relaxed">{def.text}</p>
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.select();
              onNext();
            }}
            className="min-h-[46px] flex-1 rounded-xl bg-[#c8432b] text-[16px] font-bold text-[#fff8ec] shadow-[0_3px_0_#8f2d1c]"
          >
            {last ? "知道了，开灶！" : "知道了"}
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onSkip();
            }}
            className="min-h-[46px] rounded-xl bg-[#f3ead6] px-4 text-[16px] font-bold text-[#66583f]"
          >
            跳过引导
          </button>
        </div>
      </div>
    </div>
  );
}

// ================= App 根 =================
export function App() {
  const [run, setRun] = useState<RunState | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: "title" });
  const [pendingVolume, setPendingVolume] = useState<1 | 2>(1); // 标题画面选好的卷，备行头确认后开局
  const [loreOpen, setLoreOpen] = useState(false); // 手札是覆盖层：打开时不卸载当前界面，战斗/篝火/商店进度原样保留（第五轮测试员实测修复）
  const [deckOpen, setDeckOpen] = useState(false); // 牌组也是覆盖层，关掉回到原界面
  const [guideStep, setGuideStep] = useState(0); // 0=不弹；1/2/3=引导第几步（仅第一局）
  const recordedRef = useRef(false);
  const recordQ = useQuery({ queryKey: ["record"], queryFn: () => api.getRecord({}) });
  const recordMut = useMutation({
    mutationFn: async (result: "win" | "lose") => api.recordRun({ result }),
  });

  // 切屏回顶：上一屏的滚动位置不许带进下一屏（第五轮测试员实测：地图滚到底后进商店，
  // 商店标题与头两件货在屏外）。地图屏除外——它自己滚到当前站。
  // 滚动容器在外壳的内层 div 里，window.scrollTo 够不着，须向上找可滚动的祖先逐个回顶。
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (screen.name === "map") return;
    window.scrollTo(0, 0);
    for (let p = rootRef.current?.parentElement; p; p = p.parentElement) {
      if (p.scrollHeight > p.clientHeight) p.scrollTop = 0;
    }
  }, [screen]);

  const apply = (fn: (r: RunState) => RunState) => setRun((prev) => (prev ? fn(prev) : prev));

  const goSetup = (volume: 1 | 2) => {
    setPendingVolume(volume);
    setScreen({ name: "setup" });
  };
  const startRun = (relic: RelicId, deckStyle: DeckStyleId) => {
    recordedRef.current = false;
    recordMut.reset();
    // 只有从没进过山的第一局才弹 5 步引导，之后永不再弹
    setGuideStep(recordQ.isSuccess && recordQ.data.runs === 0 ? 1 : 0);
    setRun(freshRun(recordQ.data?.bonus ?? null, pendingVolume, relic, deckStyle));
    setScreen({ name: "story", storyId: pendingVolume === 2 ? "opening2" : "opening" });
  };
  const toTitle = () => {
    setRun(null);
    setScreen({ name: "title" });
  };
  const finishRun = (result: "win" | "lose") => {
    if (!recordedRef.current) {
      recordedRef.current = true;
      recordMut.mutate(result);
    }
  };
  /** 到达地图时检查该节点的剧情是否还没播过，播过/没有则停留在地图 */
  const arriveMap = (r: RunState) => {
    const storyAt: Record<number, string> =
      r.volume === 2 ? { 1: "foot2", 3: "mid2", 9: "boss2" } : { 1: "foot", 3: "mid", 9: "boss" };
    const sid = storyAt[r.nodeIndex];
    if (sid && !r.storiesSeen.includes(sid)) {
      setScreen({ name: "story", storyId: sid });
      return;
    }
    setScreen({ name: "map" });
  };
  // 切屏不许写进 setRun 的更新函数里：更新函数在渲染期执行、还可能被重复调用，
  // 里面的 setScreen 会被丢（第七轮测试员实测：商店买完立刻点离开，第一下没反应，
  // 两次复现）。节点推进仍走更新函数保住刚买的东西，切屏在事件里直接做——
  // arriveMap 只看卷号/已播剧情/目标站，这三样买东西时都不会变。
  const completeNode = (nodeIndex: number) => {
    if (!run) return;
    const nextNode = Math.max(run.nodeIndex, nodeIndex + 1);
    setRun((prev) => (prev ? { ...prev, nodeIndex: Math.max(prev.nodeIndex, nodeIndex + 1) } : prev));
    arriveMap({ ...run, nodeIndex: nextNode });
  };
  const finishStory = (skipped = false) => {
    if (screen.name !== "story" || !run) return;
    const sid = screen.storyId;
    if (sid !== "opening" && sid !== "opening2") {
      setRun((prev) => (prev ? { ...prev, storiesSeen: [...prev.storiesSeen, sid] } : prev));
      setScreen({ name: "map" });
    } else if (skipped) {
      // 跳过开场的人不想看剧情：紧接着的山脚剧情一并算看过，一次跳过直接进地图，
      // 不再顶出第二段让人再跳一次（第十一轮测试员实测复现后修复）。
      // 正常看完开场（点「继续前行」）的，山脚剧情照常播。
      const footId = sid === "opening2" ? "foot2" : "foot";
      setRun((prev) =>
        prev && !prev.storiesSeen.includes(footId)
          ? { ...prev, storiesSeen: [...prev.storiesSeen, footId] }
          : prev,
      );
      setScreen({ name: "map" });
    } else {
      arriveMap(run);
    }
  };

  const startBattle = (nodeIndex: number, enemyId: EnemyId) => {
    if (!run) return;
    // 敌人攻击修正：记恨类 +2 与老猎人的弱点 -2 在开战时一并结算并消耗
    const atkBonus =
      (run.flags.enemyAtkBonusNext ? 2 : 0) - (run.flags.enemyAtkCutNext ? 2 : 0);
    const trapCut = run.flags.trapNext ? 8 : 0;
    if (run.flags.enemyAtkBonusNext || run.flags.enemyAtkCutNext || run.flags.trapNext) {
      apply((r) => ({
        ...r,
        flags: { ...r.flags, enemyAtkBonusNext: false, enemyAtkCutNext: false, trapNext: false },
      }));
    }
    setScreen({ name: "battle", enemyId, nodeIndex, atkBonus, trapCut });
  };
  const enterBattle = (nodeIndex: number) => {
    if (!run) return;
    let enemyId: EnemyId;
    if (nodeIndex === 9) {
      enemyId = run.volume === 2 ? "bifang" : "jiuweihu";
    } else if (nodeIndex === 7) {
      enemyId = randomEnemy(ELITE_POOL);
    } else {
      // 普通战斗：从同档池里抽本局还没打过的敌人，不再一局里同一只打三次（第二卷用雁荡山池）
      const pool = run.volume === 2 ? NORMAL_POOL_V2 : NORMAL_POOL;
      const fresh = pool.filter((e) => !run.usedEnemies.includes(e));
      enemyId = randomEnemy(fresh.length > 0 ? fresh : pool);
      apply((r) => ({ ...r, usedEnemies: [...r.usedEnemies, enemyId] }));
    }
    startBattle(nodeIndex, enemyId);
  };
  /** 迷雾奇遇撞上的精英战：敌人从精英池抽，其余结算与普通战斗一致 */
  const enterMistBattle = (nodeIndex: number) => {
    if (!run) return;
    startBattle(nodeIndex, randomEnemy(ELITE_POOL));
  };
  const enterEvent = (nodeIndex: number) => {
    if (!run) return;
    const ev = run.eventDeck[0] ?? "dice";
    apply((r) => ({ ...r, eventDeck: r.eventDeck.slice(1) }));
    setScreen({ name: "event", eventId: ev, nodeIndex });
  };
  const enterShop = (nodeIndex: number) => {
    if (!run) return;
    // 涨价 20%（欠人情）与 9 折（采花女的花）可同时存在，相乘结算，进店即消耗
    let mul = 1;
    if (run.flags.shopPriceUpNext) mul *= 1.2;
    if (run.flags.shopDiscountNext) mul *= 0.9;
    if (run.flags.shopPriceUpNext || run.flags.shopDiscountNext) {
      apply((r) => ({
        ...r,
        flags: { ...r.flags, shopPriceUpNext: false, shopDiscountNext: false },
      }));
    }
    setScreen({ name: "shop", nodeIndex, priceMul: mul });
  };

  const activeNodes = run?.volume === 2 ? MAP_NODES_V2 : MAP_NODES;
  const nodeLabel =
    screen.name === "battle" || screen.name === "event" || screen.name === "campfire" || screen.name === "shop" || screen.name === "dream"
      ? (activeNodes[screen.nodeIndex]?.label ?? "")
      : run
        ? (activeNodes[run.nodeIndex]?.label ?? "山顶")
        : "";

  return (
    <div ref={rootRef} className="paper-bg min-h-dvh font-[system-ui] text-[#2e2a26]">
      {run && screen.name !== "win" && screen.name !== "lose" && screen.name !== "story" && (
        <TopBar
          run={run}
          nodeLabel={nodeLabel}
          resetKey={screen.name}
          onShowLore={() => setLoreOpen(true)}
          onShowDeck={() => setDeckOpen(true)}
          onAbandon={() => {
            setDeckOpen(false);
            toTitle();
          }}
        />
      )}

      {screen.name === "title" && (
        <TitleScreen onStart={goSetup} onLore={() => setLoreOpen(true)} onCodex={() => setScreen({ name: "codex" })} />
      )}
      {screen.name === "setup" && (
        <SetupScreen
          volume={pendingVolume}
          onConfirm={startRun}
          onBack={() => setScreen({ name: "title" })}
        />
      )}
      {screen.name === "codex" && <CodexScreen onBack={() => setScreen({ name: "title" })} />}
      {screen.name === "story" && (
        <StoryScreen key={screen.storyId} storyId={screen.storyId} onDone={() => finishStory(false)} onSkip={() => finishStory(true)} />
      )}

      {screen.name === "map" && run && (
        <MapScreen
          run={run}
          nodes={activeNodes}
          onEnterBattle={enterBattle}
          onEnterEvent={enterEvent}
          onEnterCampfire={(i) => setScreen({ name: "campfire", nodeIndex: i })}
          onEnterShop={enterShop}
          onEnterDream={(i) => setScreen({ name: "dream", nodeIndex: i })}
        />
      )}

      {screen.name === "battle" && run && (
        <BattleScreen
          key={`${screen.nodeIndex}-${screen.enemyId}`}
          run={run}
          enemyId={screen.enemyId}
          boss={ENEMIES[screen.enemyId].kind === "boss"}
          atkBonus={screen.atkBonus}
          trapCut={screen.trapCut}
          apply={apply}
          onVictory={(reward) => {
            if (ENEMIES[screen.enemyId].kind === "boss") {
              // Boss 的 60 贝币先入账再进结算屏（手札口径：Boss 胜利贝币 60）
              apply((r) => ({
                ...r,
                coins: r.coins + TUNING.bossCoins,
                coinsEarned: r.coinsEarned + TUNING.bossCoins,
              }));
              finishRun("win");
              setScreen({ name: "win" });
              return;
            }
            apply((r) => ({
              ...r,
              coins: r.coins + reward.coins,
              coinsEarned: r.coinsEarned + reward.coins,
              battlesWon: r.battlesWon + 1,
            }));
            setScreen({
              name: "reward",
              nodeIndex: screen.nodeIndex,
              reward,
              choices: drawRewardCards(3),
            });
          }}
          onDefeat={() => {
            finishRun("lose");
            setScreen({ name: "lose", atNode: screen.nodeIndex });
          }}
        />
      )}

      {screen.name === "reward" && run && (
        <RewardScreen
          run={run}
          reward={screen.reward}
          choices={screen.choices}
          onPickIngredient={(ing) => {
            apply((r) => ({
              ...r,
              ingredients: { ...r.ingredients, [ing]: r.ingredients[ing] + screen.reward.dropCount },
            }));
          }}
          onPickRare={(ing) => {
            apply((r) => ({
              ...r,
              ingredients: { ...r.ingredients, [ing]: r.ingredients[ing] + 1 },
            }));
          }}
          onPickCard={(card) => {
            apply((r) => ({ ...r, deck: [...r.deck, card] }));
            completeNode(screen.nodeIndex);
          }}
          onSkipCard={() => {
            apply((r) => ({ ...r, coins: r.coins + 10, coinsEarned: r.coinsEarned + 10 }));
            completeNode(screen.nodeIndex);
          }}
        />
      )}

      {screen.name === "event" && run && (
        <EventScreen
          run={run}
          eventId={screen.eventId}
          apply={apply}
          onDone={() => completeNode(screen.nodeIndex)}
          onEliteBattle={() => enterMistBattle(screen.nodeIndex)}
        />
      )}
      {screen.name === "campfire" && run && (
        <CampfireScreen run={run} apply={apply} onDone={() => completeNode(screen.nodeIndex)} />
      )}
      {screen.name === "shop" && run && (
        <ShopScreen run={run} priceMul={screen.priceMul} apply={apply} onDone={() => completeNode(screen.nodeIndex)} />
      )}
      {screen.name === "dream" && run && (
        <DreamScreen
          run={run}
          boss={run.volume === 2 ? "bifang" : "jiuweihu"}
          apply={apply}
          onDone={() => completeNode(screen.nodeIndex)}
        />
      )}

      {screen.name === "win" && run && (
        <WinScreen
          run={run}
          wins={recordMut.data?.wins ?? null}
          praise={recordMut.data?.praise ?? null}
          onRestart={() => {
            setRun(null);
            setScreen({ name: "setup" });
          }}
          onTitle={toTitle}
        />
      )}
      {screen.name === "lose" && (
        <LoseScreen
          run={run}
          atNode={screen.atNode}
          onRestart={() => {
            setRun(null);
            setScreen({ name: "setup" });
          }}
          onTitle={toTitle}
        />
      )}

      {deckOpen && run && <DeckOverlay run={run} onClose={() => setDeckOpen(false)} />}

      {loreOpen && (
        <div className="paper-bg fixed inset-0 z-50 overflow-y-auto text-[#2e2a26]">
          <LoreScreen
            backLabel={run ? "返回" : "回标题"}
            onBack={() => setLoreOpen(false)}
          />
        </div>
      )}

      {guideStep === 1 && screen.name === "map" && (
        <GuideBubble step={1} onNext={() => setGuideStep(2)} onSkip={() => setGuideStep(0)} />
      )}
      {guideStep === 2 && screen.name === "battle" && (
        <GuideBubble step={2} onNext={() => setGuideStep(3)} onSkip={() => setGuideStep(0)} />
      )}
      {guideStep === 3 && screen.name === "reward" && (
        <GuideBubble step={3} onNext={() => setGuideStep(4)} onSkip={() => setGuideStep(0)} />
      )}
      {guideStep === 4 && screen.name === "campfire" && (
        <GuideBubble step={4} onNext={() => setGuideStep(5)} onSkip={() => setGuideStep(0)} />
      )}
      {guideStep === 5 && screen.name === "campfire" && (
        <GuideBubble step={5} onNext={() => setGuideStep(0)} onSkip={() => setGuideStep(0)} />
      )}
    </div>
  );
}
