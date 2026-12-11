// Actions for 《山海食单》.
// 持久化两类局外数据：
//  1) 战绩（胜场数 / 开局数）——用户明确要求「胜场数要保存下来，下次打开还在」。
//  2) 永久成长（第二步）：好评余额、食单图鉴（学会过的菜）、当前生效的开局加成。
// 单局内的地图、战斗、背包都是客户端状态机，不经过服务端。

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

/** 与客户端 game.ts 的 22 道菜 id 保持一致（服务端独立校验，不信任客户端传值）。 */
const DISH_IDS = [
  "yukuai", "zhirou", "yutang", "zhuabao", "ronggeng", "jiatang",
  "junqing", "mizhi", "yujiu", "pinpan", "baiwei", "jiuweiyan",
  "lurongtang", "pantaogeng", "dunlurou", "shanzhen", "pantaoyan", "quanshouyan",
  "huoyaoyutang", "sunpian", "suntang", "yandangyan",
] as const;

/** 开局加成的兑换价（好评）：hp/coins 各 1，card 2。 */
const BONUS_COST = { hp: 1, coins: 1, card: 2 } as const;
type BonusId = keyof typeof BONUS_COST;

const recordResponse = z.object({
  wins: z.number(),
  runs: z.number(),
  lastResult: z.string().nullable(),
  praise: z.number(),
  unlocked: z.array(z.string()),
  bonus: z.enum(["hp", "coins", "card"]).nullable(),
});

type RecordResponse = z.infer<typeof recordResponse>;

async function readAll(ctx: Ctx): Promise<RecordResponse> {
  const db = ctx.db<typeof schema>();
  const recRows = await db
    .select()
    .from(schema.records)
    .where(eq(schema.records.id, 1))
    .limit(1);
  const metaRows = await db
    .select()
    .from(schema.meta)
    .where(eq(schema.meta.id, 1))
    .limit(1);
  const rec = recRows[0];
  const meta = metaRows[0];
  let unlocked: string[] = [];
  if (meta) {
    try {
      const parsed: unknown = JSON.parse(meta.unlockedDishes);
      if (Array.isArray(parsed)) {
        unlocked = parsed.filter(
          (d): d is string => typeof d === "string" && (DISH_IDS as readonly string[]).includes(d),
        );
      }
    } catch {
      unlocked = [];
    }
  }
  return {
    wins: rec?.wins ?? 0,
    runs: rec?.runs ?? 0,
    lastResult: rec?.lastResult ?? null,
    praise: meta?.praise ?? 0,
    unlocked,
    bonus: meta?.bonus ?? null,
  };
}

async function writeMeta(
  ctx: Ctx,
  values: { praise: number; unlockedDishes: string; bonus: BonusId | null },
): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db
    .insert(schema.meta)
    .values({ id: 1, ...values, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: schema.meta.id,
      set: { ...values, updatedAt: new Date() },
    });
}

export const Actions = {
  getRecord: defineAction({
    description: "读取《山海食单》的累计战绩与永久成长（好评、图鉴、开局加成）。",
    request: z.object({}),
    response: recordResponse,
    async handler(ctx): Promise<RecordResponse> {
      return readAll(ctx);
    },
  }),

  recordRun: defineAction({
    description:
      "记录一局《山海食单》的结果：开局数 +1，胜利时胜场数 +1 且好评 +1，返回最新战绩。",
    request: z.object({
      result: z.enum(["win", "lose"]),
    }),
    response: recordResponse,
    async handler(ctx, args): Promise<RecordResponse> {
      const db = ctx.db<typeof schema>();
      const current = await readAll(ctx);
      const next = {
        wins: current.wins + (args.result === "win" ? 1 : 0),
        runs: current.runs + 1,
        lastResult: args.result,
      };
      await db
        .insert(schema.records)
        .values({ id: 1, ...next, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: schema.records.id,
          set: { ...next, updatedAt: new Date() },
        });
      if (args.result === "win") {
        await writeMeta(ctx, {
          praise: current.praise + 1,
          unlockedDishes: JSON.stringify(current.unlocked),
          bonus: current.bonus,
        });
      }
      ctx.invalidateQueries();
      return readAll(ctx);
    },
  }),

  unlockDish: defineAction({
    description: "把一道刚学会的菜记入食单图鉴（永久保存），返回最新战绩与成长数据。",
    request: z.object({
      dish: z.enum(DISH_IDS),
    }),
    response: recordResponse,
    async handler(ctx, args): Promise<RecordResponse> {
      const current = await readAll(ctx);
      if (!current.unlocked.includes(args.dish)) {
        await writeMeta(ctx, {
          praise: current.praise,
          unlockedDishes: JSON.stringify([...current.unlocked, args.dish]),
          bonus: current.bonus,
        });
        ctx.invalidateQueries();
      }
      return readAll(ctx);
    },
  }),

  redeemBonus: defineAction({
    description:
      "用好评兑换一个开局加成（同时只能生效一个，新兑换会顶替旧的），返回最新战绩与成长数据。",
    request: z.object({
      bonus: z.enum(["hp", "coins", "card"]),
    }),
    response: recordResponse,
    async handler(ctx, args): Promise<RecordResponse> {
      const current = await readAll(ctx);
      if (current.bonus === args.bonus) {
        throw new Error("这个加成已经在生效了，不用重复兑换。");
      }
      const cost = BONUS_COST[args.bonus];
      if (current.praise < cost) {
        throw new Error(`好评不够：这个加成要 ${cost} 个好评，你现在有 ${current.praise} 个。通关一次得 1 个好评。`);
      }
      await writeMeta(ctx, {
        praise: current.praise - cost,
        unlockedDishes: JSON.stringify(current.unlocked),
        bonus: args.bonus,
      });
      ctx.invalidateQueries();
      return readAll(ctx);
    },
  }),
} satisfies ActionsModule;
