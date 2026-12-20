import {
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  MolangVariableMap,
  Player,
  system,
  world,
} from "@minecraft/server";
import type { TeleportOptions, Vector3 } from "@minecraft/server";
import {
  BASE_BLOCK_ID,
  DEFAULT_ZONE_RADIUS,
  DROP_HEIGHT,
  MAX_ZONE_RADIUS,
  MIN_ZONE_RADIUS,
  TRANSPORT_TICKS,
  ZONE_DAMAGE,
  ZONE_DAMAGE_INTERVAL_TICKS,
  computeZoneState,
  text,
  type Lang,
} from "./logic";

const PREFIX = "§b[Battle Royale]§r";
const PROP_RADIUS = "battle_royale:radius";

type Phase = "transport" | "battle" | "ended";

interface ParticipantState {
  playerId: string;
  name: string;
  inTransport: boolean;
  landed: boolean;
  eliminated: boolean;
  slot: number;
}

interface MatchState {
  phase: Phase;
  dimensionId: string;
  center: Vector3;
  radius: number;
  transportStart: Vector3;
  transportEnd: Vector3;
  transportStartTick: number;
  transportDuration: number;
  battleStartTick: number;
  participants: Record<string, ParticipantState>;
}

let activeMatch: MatchState | null = null;
let configuredRadius = DEFAULT_ZONE_RADIUS;
let registeredBase: {
  x: number;
  y: number;
  z: number;
  dimensionId: string;
} | null = null;

const TRANSPORT_FORMATION: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 0],
  [2, 0, 0],
  [-2, 0, 0],
  [0, 0, 2],
  [0, 0, -2],
  [2, 0, 2],
  [-2, 0, -2],
  [2, 0, -2],
  [-2, 0, 2],
  [0, 2, 0],
  [2, 2, 0],
  [-2, 2, 0],
];

function langOf(player: Player): Lang {
  try {
    return player.clientSystemInfo.locale.toLowerCase().startsWith("ja") ? "ja" : "en";
  } catch {
    return "en";
  }
}

function tell(player: Player, message: string): void {
  try {
    player.sendMessage(`${PREFIX} ${message}`);
  } catch {
    // ignore
  }
}

function actionBar(player: Player, message: string): void {
  try {
    player.onScreenDisplay.setActionBar(message);
  } catch {
    // ignore
  }
}

function showTitle(player: Player, title: string, subtitle?: string): void {
  try {
    player.onScreenDisplay.setTitle(title, {
      fadeInDuration: 5,
      stayDuration: 30,
      fadeOutDuration: 10,
      subtitle,
    });
  } catch {
    // ignore
  }
}

function playSound(
  player: Player,
  soundId: string,
  volume = 0.8,
  pitch = 1.0
): void {
  try {
    player.playSound(soundId, { volume, pitch });
  } catch {
    // ignore
  }
}

function teleportPlayer(player: Player, dimId: string, loc: Vector3): void {
  try {
    const dimension = world.getDimension(dimId);
    const options: TeleportOptions = {
      checkForBlocks: false,
      keepVelocity: false,
    };
    if (player.dimension.id !== dimId) {
      options.dimension = dimension;
    }
    player.teleport(loc, options);
    try {
      player.clearVelocity();
    } catch {
      // ignore
    }
  } catch (e) {
    console.warn(`[battle-royale] teleport failed: ${e}`);
  }
}

function applySlowFalling(player: Player, durationTicks: number): void {
  try {
    player.addEffect("slow_falling", durationTicks, {
      amplifier: 0,
      showParticles: false,
    });
  } catch (e) {
    console.warn(`[battle-royale] slow_falling failed: ${e}`);
  }
}

function removeSlowFalling(player: Player): void {
  try {
    player.removeEffect("slow_falling");
  } catch {
    // ignore
  }
}

function getOnlineParticipants(match: MatchState): Player[] {
  const out: Player[] = [];
  for (const player of world.getPlayers()) {
    const part = match.participants[player.id];
    if (part && !part.eliminated) out.push(player);
  }
  return out;
}

function aliveCount(match: MatchState): number {
  let count = 0;
  for (const part of Object.values(match.participants)) {
    if (!part.eliminated) count += 1;
  }
  return count;
}

function broadcast(match: MatchState, key: string, vars: Record<string, string> = {}): void {
  for (const player of world.getPlayers()) {
    tell(player, text(langOf(player), key, vars));
  }
}

function clampRadius(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return DEFAULT_ZONE_RADIUS;
  return Math.min(MAX_ZONE_RADIUS, Math.max(MIN_ZONE_RADIUS, Math.round(value)));
}

function startMatch(
  originPlayer: Player,
  radiusOverride?: number,
  centerOverride?: Vector3,
  dimensionIdOverride?: string
): void {
  const lang = langOf(originPlayer);
  if (activeMatch && activeMatch.phase !== "ended") {
    tell(originPlayer, text(lang, "alreadyRunning"));
    return;
  }
  const players = world.getPlayers();
  if (players.length === 0) {
    tell(originPlayer, text(lang, "noPlayers"));
    return;
  }

  const radius = clampRadius(radiusOverride ?? configuredRadius);
  const center: Vector3 = centerOverride ?? {
    x: originPlayer.location.x,
    y: originPlayer.location.y,
    z: originPlayer.location.z,
  };
  const dimensionId = dimensionIdOverride ?? originPlayer.dimension.id;
  const routeHalf = radius * 0.8;
  const transportY = center.y + DROP_HEIGHT;
  const transportStart: Vector3 = {
    x: center.x - routeHalf,
    y: transportY,
    z: center.z,
  };
  const transportEnd: Vector3 = {
    x: center.x + routeHalf,
    y: transportY,
    z: center.z,
  };

  const participants: Record<string, ParticipantState> = {};
  players.forEach((player, index) => {
    participants[player.id] = {
      playerId: player.id,
      name: player.name,
      inTransport: true,
      landed: false,
      eliminated: false,
      slot: index,
    };
    removeSlowFalling(player);
    applySlowFalling(player, 20 * 120);
    try {
      player.clearVelocity();
    } catch {
      // ignore
    }
  });

  const match: MatchState = {
    phase: "transport",
    dimensionId,
    center,
    radius,
    transportStart,
    transportEnd,
    transportStartTick: system.currentTick,
    transportDuration: TRANSPORT_TICKS,
    battleStartTick: 0,
    participants,
  };
  activeMatch = match;

  for (const player of players) {
    const pLang = langOf(player);
    tell(player, text(pLang, "start"));
    showTitle(player, "§eBattle Royale§r", `§7Safe zone radius: ${radius}§r`);
    playSound(player, "random.portal.travel", 0.8, 1.0);
  }
}

function stopMatch(): void {
  const match = activeMatch;
  if (!match || match.phase === "ended") return;
  activeMatch = null;
  for (const player of world.getPlayers()) {
    removeSlowFalling(player);
    tell(player, text(langOf(player), "stopped"));
  }
}

function finishMatch(winnerName?: string): void {
  const match = activeMatch;
  if (!match) return;
  match.phase = "ended";
  for (const player of world.getPlayers()) {
    removeSlowFalling(player);
    const lang = langOf(player);
    const message = winnerName
      ? text(lang, "winner", { name: winnerName })
      : text(lang, "draw");
    tell(player, message);
    showTitle(player, `§6${message}§r`);
    playSound(player, "random.levelup", 0.9, 1.1);
  }
}

function handleTransportPhase(match: MatchState): void {
  const now = system.currentTick;
  const elapsed = now - match.transportStartTick;
  const progress = Math.min(1, Math.max(0, elapsed / match.transportDuration));
  const currentCenter: Vector3 = {
    x:
      match.transportStart.x +
      (match.transportEnd.x - match.transportStart.x) * progress,
    y:
      match.transportStart.y +
      (match.transportEnd.y - match.transportStart.y) * progress,
    z:
      match.transportStart.z +
      (match.transportEnd.z - match.transportStart.z) * progress,
  };

  const online = getOnlineParticipants(match);
  for (const player of online) {
    const part = match.participants[player.id];
    if (!part || !part.inTransport) continue;
    const lang = langOf(player);

    if (elapsed > 20 && player.isSneaking) {
      part.inTransport = false;
      applySlowFalling(player, 20 * 60);
      tell(player, text(lang, "parachute"));
      actionBar(player, text(lang, "parachute"));
      playSound(player, "firework.launch", 0.8, 1.1);
      continue;
    }

    const slot = part.slot % TRANSPORT_FORMATION.length;
    const offset = TRANSPORT_FORMATION[slot] ?? [0, 0, 0];
    teleportPlayer(player, match.dimensionId, {
      x: currentCenter.x + (offset[0] ?? 0),
      y: currentCenter.y + (offset[1] ?? 0),
      z: currentCenter.z + (offset[2] ?? 0),
    });
    if (now % 5 === 0) {
      actionBar(
        player,
        text(lang, "transportHud", {
          percent: String(Math.floor(progress * 100)),
        })
      );
    }
  }

  for (const player of online) {
    const part = match.participants[player.id];
    if (!part || part.inTransport) continue;
    if (now % 5 === 0) {
      actionBar(player, text(langOf(player), "parachute"));
    }
  }

  if (progress >= 1) {
    for (const player of online) {
      const part = match.participants[player.id];
      if (!part || !part.inTransport) continue;
      part.inTransport = false;
      applySlowFalling(player, 20 * 60);
      actionBar(player, text(langOf(player), "parachute"));
    }
    match.phase = "battle";
    match.battleStartTick = now;
    broadcast(match, "dropStart");
  }
}

function updateParachutes(match: MatchState): void {
  const now = system.currentTick;
  for (const player of getOnlineParticipants(match)) {
    const part = match.participants[player.id];
    if (!part || part.inTransport || part.landed) continue;
    if (player.isOnGround) {
      part.landed = true;
      removeSlowFalling(player);
      const lang = langOf(player);
      tell(player, text(lang, "landed"));
      playSound(player, "random.click", 0.7, 1.0);
    } else if (now % 20 === 0) {
      applySlowFalling(player, 20 * 30);
    }
  }
}

function spawnZoneWallParticles(
  match: MatchState,
  radius: number,
  shrinking: boolean
): void {
  if (radius <= 0) return;
  const participants = getOnlineParticipants(match);
  if (participants.length === 0) return;
  let dimension;
  try {
    dimension = world.getDimension(match.dimensionId);
  } catch {
    return;
  }
  const circumference = 2 * Math.PI * radius;
  const count = Math.min(140, Math.max(16, Math.ceil(circumference / 1.8)));
  const molang = new MolangVariableMap();
  if (shrinking) {
    molang.setColorRGB("variable.color", { red: 1.0, green: 0.35, blue: 0.55 });
  } else {
    molang.setColorRGB("variable.color", { red: 0.15, green: 0.8, blue: 1.0 });
  }

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const x = match.center.x + Math.cos(angle) * radius;
    const z = match.center.z + Math.sin(angle) * radius;
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    try {
      if (!dimension.isChunkLoaded({ x: bx, y: match.center.y, z: bz })) {
        continue;
      }
    } catch {
      continue;
    }
    let baseY = match.center.y;
    try {
      const top = dimension.getTopmostBlock({ x: bx, z: bz });
      if (top) baseY = top.location.y + 1;
    } catch {
      // use center y
    }
    for (let layer = 0; layer < 5; layer++) {
      const y = baseY + 0.3 + layer * 1.15;
      try {
        dimension.spawnParticle(
          "minecraft:colored_flame_particle",
          { x, y, z },
          molang
        );
      } catch {
        break;
      }
    }
  }
}

function handleBattlePhase(match: MatchState): void {
  const now = system.currentTick;
  const elapsed = now - match.battleStartTick;
  const zone = computeZoneState(elapsed, match.radius);
  const remaining = aliveCount(match);
  const damageTick = now % ZONE_DAMAGE_INTERVAL_TICKS === 0;

  if (now % 8 === 0) {
    spawnZoneWallParticles(match, zone.radius, zone.shrinking);
  }

  for (const player of getOnlineParticipants(match)) {
    const part = match.participants[player.id];
    if (!part || part.eliminated) continue;
    const lang = langOf(player);

    if (!part.landed) {
      if (now % 5 === 0) actionBar(player, text(lang, "parachute"));
    } else {
      const dx = player.location.x - match.center.x;
      const dz = player.location.z - match.center.z;
      const outside =
        player.dimension.id !== match.dimensionId ||
        dx * dx + dz * dz > zone.radius * zone.radius;
      if (outside) {
        if (now % 5 === 0) actionBar(player, text(lang, "zoneOutside"));
        if (damageTick) {
          try {
            player.applyDamage(ZONE_DAMAGE);
          } catch {
            // ignore
          }
          playSound(player, "note.bass", 0.6, 0.7);
        }
      } else if (now % 5 === 0) {
        let zoneLabel: string;
        if (zone.shrinking) {
          zoneLabel = text(lang, "zoneShrinking");
        } else if (zone.done) {
          zoneLabel = text(lang, "zoneFinal");
        } else {
          zoneLabel = text(lang, "zoneNext", {
            seconds: String(Math.max(0, Math.ceil(zone.nextInTicks / 20))),
          });
        }
        actionBar(
          player,
          text(lang, "bracketHud", {
            remaining: String(remaining),
            radius: String(Math.max(0, Math.round(zone.radius))),
            zone: zoneLabel,
          })
        );
      }
    }
  }
}

function handleElimination(playerId: string, name: string): void {
  const match = activeMatch;
  if (!match || match.phase === "ended") return;
  const part = match.participants[playerId];
  if (!part || part.eliminated) return;
  part.eliminated = true;
  part.inTransport = false;
  const remaining = aliveCount(match);
  broadcast(match, "eliminated", { name, remaining: String(remaining) });
  if (remaining <= 1) {
    let winnerName: string | undefined;
    if (remaining === 1) {
      const winner = Object.values(match.participants).find((p) => !p.eliminated);
      winnerName = winner?.name;
    }
    finishMatch(winnerName);
  }
}

world.afterEvents.worldLoad.subscribe(() => {
  try {
    const stored = world.getDynamicProperty(PROP_RADIUS);
    if (typeof stored === "number" && Number.isFinite(stored)) {
      configuredRadius = clampRadius(stored);
    }
  } catch {
    // ignore
  }
  console.log("[battle-royale] loaded");
});

world.afterEvents.entityDie.subscribe((event) => {
  const dead = event.deadEntity;
  if (!(dead instanceof Player)) return;
  const match = activeMatch;
  if (!match || match.phase === "ended") return;
  system.run(() => {
    removeSlowFalling(dead);
    handleElimination(dead.id, dead.name);
  });
});

world.afterEvents.playerLeave.subscribe((event) => {
  const match = activeMatch;
  if (!match || match.phase === "ended") return;
  const part = match.participants[event.playerId];
  if (!part || part.eliminated) return;
  handleElimination(event.playerId, event.playerName);
});

system.beforeEvents.startup.subscribe((event) => {
  event.blockComponentRegistry.registerCustomComponent("battle_royale:interactive", {
    onPlayerInteract: (interactEvent) => {
      const player = interactEvent.player;
      if (!player) return;
      const block = interactEvent.block;
      if (block.typeId !== BASE_BLOCK_ID) return;
      const center: Vector3 = {
        x: block.location.x + 0.5,
        y: block.location.y + 1,
        z: block.location.z + 0.5,
      };
      const dimId = block.dimension.id;
      registeredBase = { x: center.x, y: center.y, z: center.z, dimensionId: dimId };
      system.run(() => {
        const lang = langOf(player);
        if (activeMatch && activeMatch.phase !== "ended") {
          tell(player, text(lang, "alreadyRunning"));
          return;
        }
        tell(
          player,
          text(lang, "baseRegistered", { radius: String(configuredRadius) })
        );
        startMatch(player, configuredRadius, center, dimId);
      });
    },
  });

  event.customCommandRegistry.registerCommand(
    {
      name: "battle_royale:start",
      description: "バトロワを開始します（任意で安全地帯の半径）",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
      optionalParameters: [
        { name: "radius", type: CustomCommandParamType.Float },
      ],
    },
    (origin, radiusArg) => {
      const player = origin.sourceEntity;
      if (!(player instanceof Player)) {
        return { status: CustomCommandStatus.Failure, message: "Player only" };
      }
      const radius =
        typeof radiusArg === "number" && Number.isFinite(radiusArg)
          ? radiusArg
          : undefined;
      system.run(() => {
        if (registeredBase) {
          startMatch(
            player,
            radius,
            {
              x: registeredBase.x,
              y: registeredBase.y,
              z: registeredBase.z,
            },
            registeredBase.dimensionId
          );
        } else {
          startMatch(player, radius);
        }
      });
      return { status: CustomCommandStatus.Success };
    }
  );

  event.customCommandRegistry.registerCommand(
    {
      name: "battle_royale:radius",
      description: "ベースブロックから開始するときの安全地帯半径を設定します",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
      mandatoryParameters: [
        { name: "radius", type: CustomCommandParamType.Float },
      ],
    },
    (origin, radiusArg) => {
      if (typeof radiusArg !== "number" || !Number.isFinite(radiusArg)) {
        return {
          status: CustomCommandStatus.Failure,
          message: "Invalid radius",
        };
      }
      const player = origin.sourceEntity;
      const lang = player instanceof Player ? langOf(player) : "en";
      const radius = clampRadius(radiusArg);
      system.run(() => {
        configuredRadius = radius;
        try {
          world.setDynamicProperty(PROP_RADIUS, radius);
        } catch {
          // ignore
        }
        if (player instanceof Player) {
          tell(player, text(lang, "radiusSet", { radius: String(radius) }));
        }
      });
      return { status: CustomCommandStatus.Success };
    }
  );

  event.customCommandRegistry.registerCommand(
    {
      name: "battle_royale:stop",
      description: "進行中のバトロワを中止します",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
    },
    () => {
      if (!activeMatch || activeMatch.phase === "ended") {
        return { status: CustomCommandStatus.Failure, message: "No match is running" };
      }
      system.run(() => stopMatch());
      return { status: CustomCommandStatus.Success };
    }
  );

  event.customCommandRegistry.registerCommand(
    {
      name: "battle_royale:status",
      description: "バトロワの状態を表示します",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
    },
    (origin) => {
      const player = origin.sourceEntity;
      if (!(player instanceof Player)) {
        return { status: CustomCommandStatus.Failure, message: "Player only" };
      }
      system.run(() => {
        const lang = langOf(player);
        const match = activeMatch;
        if (!match) {
          tell(player, text(lang, "notRunning"));
          return;
        }
        if (match.phase === "ended") {
          tell(player, text(lang, "notRunning"));
          return;
        }
        const now = system.currentTick;
        if (match.phase === "transport") {
          const elapsed = now - match.transportStartTick;
          const progress = Math.min(
            100,
            Math.round((elapsed / match.transportDuration) * 100)
          );
          tell(player, `Transport ${progress}%`);
          return;
        }
        const zone = computeZoneState(now - match.battleStartTick, match.radius);
        tell(
          player,
          `Battle | Alive ${aliveCount(match)} | Radius ${Math.max(
            0,
            Math.round(zone.radius)
          )}m`
        );
      });
      return { status: CustomCommandStatus.Success };
    }
  );
});

system.runInterval(() => {
  const match = activeMatch;
  if (!match || match.phase === "ended") return;

  if (match.phase === "transport") {
    handleTransportPhase(match);
  }
  if (match.phase === "battle") {
    handleBattlePhase(match);
  }
  updateParachutes(match);
}, 1);
