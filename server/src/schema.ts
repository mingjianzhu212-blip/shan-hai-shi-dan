// 《山海食单》持久化：只有一张战绩表，单行累计。
// 胜场数必须跨打开保留（用户明确要求）；单局进程是客户端状态，不落库。

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const records = sqliteTable("records", {
  id: integer("id").primaryKey(),
  wins: integer("wins").notNull().default(0),
  runs: integer("runs").notNull().default(0),
  lastResult: text("last_result"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/** 永久成长（第二步）：好评余额、已学会菜谱图鉴、当前生效的开局加成。单行累计。 */
export const meta = sqliteTable("meta", {
  id: integer("id").primaryKey(),
  praise: integer("praise").notNull().default(0),
  unlockedDishes: text("unlocked_dishes").notNull().default("[]"),
  bonus: text("bonus", { enum: ["hp", "coins", "card"] }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
