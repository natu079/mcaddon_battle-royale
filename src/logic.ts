export type Lang = "ja" | "en";

export const BASE_BLOCK_ID = "battle_royale:base_block";
export const SPAWN_BLOCK_ID = "battle_royale:spawn_block";

export const DEFAULT_ZONE_RADIUS = 40;
export const MIN_ZONE_RADIUS = 8;
export const MAX_ZONE_RADIUS = 200;
export const DEFAULT_ROUND_SECONDS = 180;
export const MIN_ROUND_SECONDS = 20;
export const MAX_ROUND_SECONDS = 3600;
export const DROP_HEIGHT = 32;
export const TRANSPORT_TICKS = 360;
export const ZONE_DAMAGE = 2;
export const ZONE_DAMAGE_INTERVAL_TICKS = 20;
export const END_COUNTDOWN_TICKS = 100;

export interface ZoneStage {
  holdTicks: number;
  shrinkTicks: number;
  toScale: number;
}

// 100% -> 50% -> 25% -> 10% -> 5% -> 1 block (absolute radius)
export const ZONE_SHRINK_TARGETS: ReadonlyArray<number> = [0.5, 0.25, 0.1, 0.05];

export function buildZoneStages(
  roundSeconds: number,
  baseRadius: number
): ZoneStage[] {
  const totalTicks = Math.max(20, Math.round(roundSeconds * 20));
  const safeRadius = Math.max(1, baseRadius);
  const finalScale = Math.min(1, 1 / safeRadius);
  const targets: number[] = [...ZONE_SHRINK_TARGETS, finalScale];
  const plan: Array<{ hold: boolean; weight: number; toScale: number }> = [];
  plan.push({ hold: true, weight: 0.2, toScale: 1 });
  targets.forEach((target, index) => {
    plan.push({ hold: false, weight: 0.12, toScale: target });
    if (index < targets.length - 1) {
      plan.push({ hold: true, weight: 0.05, toScale: target });
    }
  });

  let allocated = 0;
  const stages: ZoneStage[] = [];
  let scale = 1;
  plan.forEach((step, index) => {
    const ticks =
      index === plan.length - 1
        ? Math.max(1, totalTicks - allocated)
        : Math.max(1, Math.round(totalTicks * step.weight));
    allocated += ticks;
    if (step.hold) {
      stages.push({ holdTicks: ticks, shrinkTicks: 0, toScale: scale });
    } else {
      stages.push({ holdTicks: 0, shrinkTicks: ticks, toScale: step.toScale });
      scale = step.toScale;
    }
  });
  return stages;
}

export interface ZoneState {
  radius: number;
  shrinking: boolean;
  done: boolean;
  nextInTicks: number;
  centerProgress: number;
}

export function computeZoneState(
  elapsedTicks: number,
  baseRadius: number,
  roundSeconds: number = DEFAULT_ROUND_SECONDS
): ZoneState {
  const stages = buildZoneStages(roundSeconds, baseRadius);
  const finalScale = stages[stages.length - 1]?.toScale ?? 1;
  const progressForScale = (scale: number): number => {
    if (finalScale >= 1) return 1;
    const p = (1 - scale) / (1 - finalScale);
    return Math.min(1, Math.max(0, p));
  };
  let remaining = Math.max(0, elapsedTicks);
  let scale = 1;
  for (const stage of stages) {
    if (stage.holdTicks > 0) {
      if (remaining < stage.holdTicks) {
        return {
          radius: baseRadius * scale,
          shrinking: false,
          done: false,
          nextInTicks: stage.holdTicks - remaining,
          centerProgress: progressForScale(scale),
        };
      }
      remaining -= stage.holdTicks;
    }
    if (stage.shrinkTicks > 0) {
      if (remaining < stage.shrinkTicks) {
        const from = scale;
        const progress = remaining / stage.shrinkTicks;
        const currentScale = from + (stage.toScale - from) * progress;
        return {
          radius: baseRadius * currentScale,
          shrinking: true,
          done: false,
          nextInTicks: stage.shrinkTicks - remaining,
          centerProgress: progressForScale(currentScale),
        };
      }
      remaining -= stage.shrinkTicks;
      scale = stage.toScale;
    }
  }
  return {
    radius: baseRadius * scale,
    shrinking: false,
    done: true,
    nextInTicks: 0,
    centerProgress: 1,
  };
}

export const TEXT: Record<string, Record<Lang, string>> = {
  playerOnly: {
    ja: "プレイヤーのみ実行できます",
    en: "Player only",
  },
  alreadyRunning: {
    ja: "すでに試合中です",
    en: "A match is already running",
  },
  notRunning: {
    ja: "試合は開催されていません",
    en: "No match is running",
  },
  start: {
    ja: "Battle Royale 開始！ 輸送機に乗っています。スニークで飛び降りよう",
    en: "Battle Royale started! You are on the transport. Sneak to jump out",
  },
  transportHud: {
    ja: "§e輸送中 {percent}%§r  §7スニークで飛び降りる§r",
    en: "§eIn transit {percent}%§r  §7Sneak to jump out§r",
  },
  parachute: {
    ja: "§bパラシュート降下中§r",
    en: "§bParachuting§r",
  },
  landed: {
    ja: "着地！ 生き残れ！",
    en: "Landed! Survive!",
  },
  dropStart: {
    ja: "降下開始！",
    en: "Drop started!",
  },
  eliminated: {
    ja: "{name} が脱落！ 残り {remaining}人",
    en: "{name} was eliminated! {remaining} remaining",
  },
  eliminatedBy: {
    ja: "{killer} が {name} をキル！ 残り {remaining}人",
    en: "{killer} eliminated {name}! {remaining} remaining",
  },
  winner: {
    ja: "{name} の勝利！",
    en: "{name} wins!",
  },
  draw: {
    ja: "引き分け！",
    en: "Draw!",
  },
  stopped: {
    ja: "試合を中止しました",
    en: "Match stopped",
  },
  zoneOutside: {
    ja: "§c安地外！ ダメージを受けています§r",
    en: "§cOutside the safe zone! Taking damage§r",
  },
  bracketHud: {
    ja: "§6BR§r | 残り {remaining}人 | キル {kills} | {zone}",
    en: "§6BR§r | {remaining} left | Kills {kills} | {zone}",
  },
  zoneNext: {
    ja: "縮小まで {seconds}秒",
    en: "shrink in {seconds}s",
  },
  zoneShrinking: {
    ja: "縮小中",
    en: "shrinking",
  },
  zoneFinal: {
    ja: "最終エリア",
    en: "final zone",
  },
  radiusSet: {
    ja: "安全地帯の半径を {radius} に設定しました",
    en: "Safe zone radius set to {radius}",
  },
  baseRegistered: {
    ja: "ベースブロックを中心に設定しました（半径 {radius}）",
    en: "Base block registered as center (radius {radius})",
  },
  baseLimit: {
    ja: "ベースブロックはワールドに1つだけです。既存のベースブロックを壊してから置いてください",
    en: "Only one Base Block is allowed per world. Break the existing one first",
  },
  baseRemoved: {
    ja: "ベースブロックの登録を解除しました",
    en: "Base block registration cleared",
  },
  spectating: {
    ja: "脱落しました。スペクター視点で観戦できます",
    en: "You were eliminated. You are now spectating",
  },
  spawnRegistered: {
    ja: "スポーンブロックを設定しました",
    en: "Spawn block registered",
  },
  spawnLimit: {
    ja: "スポーンブロックはワールドに1つだけです。既存のスポーンブロックを壊してから置いてください",
    en: "Only one Spawn Block is allowed per world. Break the existing one first",
  },
  spawnRemoved: {
    ja: "スポーンブロックの登録を解除しました",
    en: "Spawn block registration cleared",
  },
  needBothBlocks: {
    ja: "ベースブロックとスポーンブロックの両方を設置してください",
    en: "Place both a Base Block and a Spawn Block",
  },
  endCountdown: {
    ja: "§7スポーン地点へ戻ります… §e{seconds}§7秒§r",
    en: "§7Returning to spawn... §e{seconds}s§r",
  },
  returnedToSpawn: {
    ja: "スポーン地点へ戻りました",
    en: "Returned to the spawn point",
  },
  gamemodeSet: {
    ja: "ゲームモードを {mode} に変更しました",
    en: "Game mode changed to {mode}",
  },
  gamemodeInvalid: {
    ja: "モードは creative / survival / adventure / spectator から指定してください",
    en: "Mode must be creative, survival, adventure, or spectator",
  },
};

export function text(
  lang: Lang,
  key: string,
  vars: Record<string, string> = {}
): string {
  let out = TEXT[key]?.[lang] ?? TEXT[key]?.en ?? key;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}
