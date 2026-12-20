import {
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  GameMode,
  MolangVariableMap,
  Player,
  system,
  world,
} from "@minecraft/server";
import type { TeleportOptions, Vector3 } from "@minecraft/server";
import {
  BASE_BLOCK_ID,
  DEFAULT_ROUND_SECONDS,
  DEFAULT_SHRINK_SECONDS,
  DEFAULT_ZONE_RADIUS,
  DROP_HEIGHT,
  END_COUNTDOWN_TICKS,
  MAX_ROUND_SECONDS,
  MAX_SHRINK_SECONDS,
  MAX_ZONE_RADIUS,
  MIN_ROUND_SECONDS,
  MIN_SHRINK_SECONDS,
  MIN_ZONE_RADIUS,
  SPAWN_BLOCK_ID,
  TRANSPORT_TICKS,
  ZONE_DAMAGE,
  ZONE_DAMAGE_INTERVAL_TICKS,
  computeZoneState,
  text,
  type Lang,
} from "./logic";

const PREFIX = "§b[Battle Royale]§r";
const PROP_RADIUS = "battle_royale:radius";
const PROP_BASE_X = "battle_royale:base_x";
const PROP_BASE_Y = "battle_royale:base_y";
const PROP_BASE_Z = "battle_royale:base_z";
const PROP_BASE_DIM = "battle_royale:base_dim";
const PROP_SPAWN_X = "battle_royale:spawn_x";
const PROP_SPAWN_Y = "battle_royale:spawn_y";
const PROP_SPAWN_Z = "battle_royale:spawn_z";
const PROP_SPAWN_DIM = "battle_royale:spawn_dim";
const PROP_PENDING_MODES = "battle_royale:pending_modes";

const SPAWN_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [0, 2],
];

type Phase = "transport" | "battle" | "ending" | "ended";

interface ParticipantState {
  playerId: string;
  name: string;
  inTransport: boolean;
  landed: boolean;
  eliminated: boolean;
  slot: number;
  kills: number;
  previousGameMode: GameMode;
}

interface MatchState {
  phase: Phase;
  dimensionId: string;
  center: Vector3;
  finalCenter: { x: number; z: number };
  radius: number;
  roundSeconds: number;
  shrinkSeconds: number;
  transportStart: Vector3;
  transportEnd: Vector3;
  transportStartTick: number;
  transportDuration: number;
  battleStartTick: number;
  endCountdownStartTick: number;
  winnerName?: string;
  participants: Record<string, ParticipantState>;
}

interface BaseRegistration {
  x: number;
  y: number;
  z: number;
  dimensionId: string;
}

let activeMatch: MatchState | null = null;
let configuredRadius = DEFAULT_ZONE_RADIUS;
let registeredBase: BaseRegistration | null = null;
let registeredSpawn: BaseRegistration | null = null;

function persistBase(): void {
  try {
    if (registeredBase) {
      world.setDynamicProperty(PROP_BASE_X, registeredBase.x);
      world.setDynamicProperty(PROP_BASE_Y, registeredBase.y);
      world.setDynamicProperty(PROP_BASE_Z, registeredBase.z);
      world.setDynamicProperty(PROP_BASE_DIM, registeredBase.dimensionId);
    } else {
      world.setDynamicProperty(PROP_BASE_X, undefined);
      world.setDynamicProperty(PROP_BASE_Y, undefined);
      world.setDynamicProperty(PROP_BASE_Z, undefined);
      world.setDynamicProperty(PROP_BASE_DIM, undefined);
    }
  } catch {
    // ignore
  }
}

function loadBase(): void {
  try {
    const x = world.getDynamicProperty(PROP_BASE_X);
    const y = world.getDynamicProperty(PROP_BASE_Y);
    const z = world.getDynamicProperty(PROP_BASE_Z);
    const dim = world.getDynamicProperty(PROP_BASE_DIM);
    if (
      typeof x === "number" &&
      typeof y === "number" &&
      typeof z === "number" &&
      typeof dim === "string"
    ) {
      registeredBase = { x, y, z, dimensionId: dim };
    }
  } catch {
    registeredBase = null;
  }
}

function persistSpawn(): void {
  try {
    if (registeredSpawn) {
      world.setDynamicProperty(PROP_SPAWN_X, registeredSpawn.x);
      world.setDynamicProperty(PROP_SPAWN_Y, registeredSpawn.y);
      world.setDynamicProperty(PROP_SPAWN_Z, registeredSpawn.z);
      world.setDynamicProperty(PROP_SPAWN_DIM, registeredSpawn.dimensionId);
    } else {
      world.setDynamicProperty(PROP_SPAWN_X, undefined);
      world.setDynamicProperty(PROP_SPAWN_Y, undefined);
      world.setDynamicProperty(PROP_SPAWN_Z, undefined);
      world.setDynamicProperty(PROP_SPAWN_DIM, undefined);
    }
  } catch {
    // ignore
  }
}

function loadSpawn(): void {
  try {
    const x = world.getDynamicProperty(PROP_SPAWN_X);
    const y = world.getDynamicProperty(PROP_SPAWN_Y);
    const z = world.getDynamicProperty(PROP_SPAWN_Z);
    const dim = world.getDynamicProperty(PROP_SPAWN_DIM);
    if (
      typeof x === "number" &&
      typeof y === "number" &&
      typeof z === "number" &&
      typeof dim === "string"
    ) {
      registeredSpawn = { x, y, z, dimensionId: dim };
    }
  } catch {
    registeredSpawn = null;
  }
}

function isRestorableGameMode(value: unknown): value is GameMode {
  return (
    value === GameMode.Survival ||
    value === GameMode.Creative ||
    value === GameMode.Adventure ||
    value === GameMode.Spectator
  );
}

function readPendingModes(): Record<string, GameMode> {
  try {
    const raw = world.getDynamicProperty(PROP_PENDING_MODES);
    if (typeof raw !== "string") return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const out: Record<string, GameMode> = {};
    for (const [name, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (isRestorableGameMode(value)) {
        out[name] = value;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function savePendingModes(modes: Record<string, GameMode>): void {
  try {
    if (Object.keys(modes).length === 0) {
      world.setDynamicProperty(PROP_PENDING_MODES, undefined);
    } else {
      world.setDynamicProperty(PROP_PENDING_MODES, JSON.stringify(modes));
    }
  } catch {
    // ignore
  }
}

function rememberPendingMode(player: Player, mode: GameMode): void {
  const modes = readPendingModes();
  modes[player.name] = mode;
  savePendingModes(modes);
}

function removePendingMode(player: Player): void {
  const modes = readPendingModes();
  if (!(player.name in modes)) return;
  delete modes[player.name];
  savePendingModes(modes);
}

function restorePendingMode(player: Player): boolean {
  const modes = readPendingModes();
  const mode = modes[player.name];
  if (mode === undefined) return false;
  try {
    player.setGameMode(mode);
  } catch {
    return false;
  }
  delete modes[player.name];
  savePendingModes(modes);
  return true;
}

function baseCenter(base: BaseRegistration): Vector3 {
  return { x: base.x + 0.5, y: base.y + 1, z: base.z + 0.5 };
}

function spawnLocationForIndex(spawn: BaseRegistration, index: number): Vector3 {
  const offset = SPAWN_OFFSETS[index % SPAWN_OFFSETS.length] ?? [0, 0];
  return {
    x: spawn.x + 0.5 + (offset[0] ?? 0),
    y: spawn.y + 1,
    z: spawn.z + 0.5 + (offset[1] ?? 0),
  };
}

function currentZoneCenter(match: MatchState, centerProgress: number): {
  x: number;
  z: number;
} {
  return {
    x: match.center.x + (match.finalCenter.x - match.center.x) * centerProgress,
    z: match.center.z + (match.finalCenter.z - match.center.z) * centerProgress,
  };
}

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

function clampRoundSeconds(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) {
    return DEFAULT_ROUND_SECONDS;
  }
  return Math.min(
    MAX_ROUND_SECONDS,
    Math.max(MIN_ROUND_SECONDS, Math.round(value))
  );
}

function clampShrinkSeconds(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) {
    return DEFAULT_SHRINK_SECONDS;
  }
  return Math.min(
    MAX_SHRINK_SECONDS,
    Math.max(MIN_SHRINK_SECONDS, Math.round(value))
  );
}

function startMatch(
  originPlayer: Player,
  radiusOverride?: number,
  roundSecondsOverride?: number,
  shrinkSecondsOverride?: number
): void {
  const lang = langOf(originPlayer);
  if (activeMatch && activeMatch.phase !== "ended") {
    tell(originPlayer, text(lang, "alreadyRunning"));
    return;
  }
  if (!registeredBase || !registeredSpawn) {
    tell(originPlayer, text(lang, "needBothBlocks"));
    return;
  }
  const players = world.getPlayers();
  if (players.length === 0) {
    tell(originPlayer, text(lang, "noPlayers"));
    return;
  }

  const radius = clampRadius(radiusOverride ?? configuredRadius);
  const roundSeconds = clampRoundSeconds(roundSecondsOverride);
  const shrinkSeconds = clampShrinkSeconds(shrinkSecondsOverride);
  const center: Vector3 = baseCenter(registeredBase);
  const dimensionId = registeredBase.dimensionId;
  const routeHalf = radius;
  const transportY = center.y + DROP_HEIGHT;
  const finalAngle = Math.random() * Math.PI * 2;
  const finalOffset = Math.random() * radius * 0.5;
  const finalCenter = {
    x: center.x + Math.cos(finalAngle) * finalOffset,
    z: center.z + Math.sin(finalAngle) * finalOffset,
  };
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
    let previousGameMode = GameMode.Survival;
    try {
      previousGameMode = player.getGameMode();
    } catch {
      // fallback
    }
    if (
      previousGameMode === GameMode.Creative ||
      previousGameMode === GameMode.Spectator
    ) {
      try {
        player.setGameMode(GameMode.Survival);
      } catch {
        // ignore
      }
    }
    participants[player.id] = {
      playerId: player.id,
      name: player.name,
      inTransport: true,
      landed: false,
      eliminated: false,
      slot: index,
      kills: 0,
      previousGameMode,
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
    finalCenter,
    radius,
    roundSeconds,
    shrinkSeconds,
    transportStart,
    transportEnd,
    transportStartTick: system.currentTick,
    transportDuration: TRANSPORT_TICKS,
    battleStartTick: 0,
    endCountdownStartTick: 0,
    participants,
  };
  activeMatch = match;

  for (const player of players) {
    const pLang = langOf(player);
    tell(player, text(pLang, "start"));
    showTitle(
      player,
      "§eBattle Royale§r",
      `§7Radius: ${radius} / Round: ${roundSeconds}s / Shrink: ${shrinkSeconds}s§r`
    );
    playSound(player, "random.portal.travel", 0.8, 1.0);
  }
}

function restoreParticipantGameMode(match: MatchState, player: Player): void {
  const part = match.participants[player.id];
  if (!part) return;
  try {
    player.setGameMode(part.previousGameMode);
    removePendingMode(player);
  } catch {
    // keep pending mode so it can be restored on a later join
  }
}

function spawnIndexForPlayer(player: Player): number {
  const players = world.getPlayers();
  const index = players.findIndex((p) => p.id === player.id);
  return index >= 0 ? index : 0;
}

function placePlayerInLobby(player: Player, allowPendingRestore: boolean): void {
  if (allowPendingRestore) {
    restorePendingMode(player);
  }
  if (registeredSpawn) {
    teleportPlayerToSpawnPoint(player, spawnIndexForPlayer(player));
  }
}

function teleportPlayerToSpawnPoint(
  player: Player,
  index: number,
  match?: MatchState
): void {
  const spawn = registeredSpawn;
  if (spawn) {
    teleportPlayer(player, spawn.dimensionId, spawnLocationForIndex(spawn, index));
    return;
  }
  if (match) {
    teleportPlayer(player, match.dimensionId, {
      x: match.center.x,
      y: match.center.y,
      z: match.center.z,
    });
  }
}

function stopMatch(): void {
  const match = activeMatch;
  if (!match || match.phase === "ended") return;
  activeMatch = null;
  let index = 0;
  for (const player of world.getPlayers()) {
    removeSlowFalling(player);
    if (match.participants[player.id]) {
      restoreParticipantGameMode(match, player);
      teleportPlayerToSpawnPoint(player, index, match);
      index += 1;
    } else if (restorePendingMode(player)) {
      teleportPlayerToSpawnPoint(player, index, match);
      index += 1;
    }
    tell(player, text(langOf(player), "stopped"));
  }
}

function finishMatch(winnerName?: string): void {
  const match = activeMatch;
  if (!match || match.phase === "ending" || match.phase === "ended") return;
  match.phase = "ending";
  match.winnerName = winnerName;
  match.endCountdownStartTick = system.currentTick;
  for (const player of world.getPlayers()) {
    const lang = langOf(player);
    const message = winnerName
      ? text(lang, "winner", { name: winnerName })
      : text(lang, "draw");
    tell(player, message);
    showTitle(player, `§6${message}§r`);
    actionBar(
      player,
      text(lang, "endCountdown", {
        seconds: String(Math.ceil(END_COUNTDOWN_TICKS / 20)),
      })
    );
    playSound(player, "random.levelup", 0.9, 1.1);
  }
}

function finalizeMatchEnd(match: MatchState): void {
  if (activeMatch !== match) return;
  activeMatch = null;
  let index = 0;
  for (const player of world.getPlayers()) {
    removeSlowFalling(player);
    if (match.participants[player.id]) {
      restoreParticipantGameMode(match, player);
      teleportPlayerToSpawnPoint(player, index, match);
      index += 1;
    } else if (restorePendingMode(player)) {
      teleportPlayerToSpawnPoint(player, index, match);
      index += 1;
    }
    tell(player, text(langOf(player), "returnedToSpawn"));
  }
}

function handleEndingPhase(match: MatchState): void {
  const now = system.currentTick;
  const elapsed = now - match.endCountdownStartTick;
  if (elapsed >= END_COUNTDOWN_TICKS) {
    finalizeMatchEnd(match);
    return;
  }
  if (elapsed % 20 === 0) {
    const seconds = Math.max(1, Math.ceil((END_COUNTDOWN_TICKS - elapsed) / 20));
    for (const player of world.getPlayers()) {
      actionBar(
        player,
        text(langOf(player), "endCountdown", { seconds: String(seconds) })
      );
    }
  }
}

function enterSpectator(player: Player, match: MatchState): void {
  const part = match.participants[player.id];
  if (part) {
    rememberPendingMode(player, part.previousGameMode);
  }
  try {
    player.setGameMode(GameMode.Spectator);
  } catch (e) {
    console.warn(`[battle-royale] spectator mode failed: ${e}`);
  }
  teleportPlayer(player, match.dimensionId, {
    x: match.center.x,
    y: match.center.y + 18,
    z: match.center.z,
  });
  tell(player, text(langOf(player), "spectating"));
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
  center: { x: number; z: number },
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
  const count = Math.min(300, Math.max(16, Math.ceil(circumference / 0.85)));
  const molang = new MolangVariableMap();
  if (shrinking) {
    molang.setColorRGB("variable.color", { red: 1.0, green: 0.35, blue: 0.55 });
  } else {
    molang.setColorRGB("variable.color", { red: 0.15, green: 0.8, blue: 1.0 });
  }

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const x = center.x + Math.cos(angle) * radius;
    const z = center.z + Math.sin(angle) * radius;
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
    for (let layer = 0; layer < 8; layer++) {
      const y = baseY + 0.3 + layer * 1.0;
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
  const zone = computeZoneState(
    elapsed,
    match.radius,
    match.roundSeconds,
    match.shrinkSeconds
  );
  const remaining = aliveCount(match);
  const damageTick = now % ZONE_DAMAGE_INTERVAL_TICKS === 0;
  const currentCenter = currentZoneCenter(match, zone.centerProgress);

  if (now % 8 === 0) {
    spawnZoneWallParticles(match, currentCenter, zone.radius, zone.shrinking);
  }

  for (const player of getOnlineParticipants(match)) {
    const part = match.participants[player.id];
    if (!part || part.eliminated) continue;
    const lang = langOf(player);

    if (!part.landed) {
      if (now % 5 === 0) actionBar(player, text(lang, "parachute"));
    } else {
      const dx = player.location.x - currentCenter.x;
      const dz = player.location.z - currentCenter.z;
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
            kills: String(part.kills ?? 0),
            zone: zoneLabel,
          })
        );
      }
    }
  }
}

function handleElimination(
  playerId: string,
  name: string,
  killer?: Player
): void {
  const match = activeMatch;
  if (!match || match.phase === "ending" || match.phase === "ended") return;
  const part = match.participants[playerId];
  if (!part || part.eliminated) return;
  part.eliminated = true;
  part.inTransport = false;
  let killerName: string | undefined;
  if (killer && killer.id !== playerId) {
    const killerPart = match.participants[killer.id];
    if (killerPart && !killerPart.eliminated) {
      killerPart.kills += 1;
      killerName = killerPart.name;
    }
  }
  const remaining = aliveCount(match);
  if (killerName) {
    broadcast(match, "eliminatedBy", {
      killer: killerName,
      name,
      remaining: String(remaining),
    });
  } else {
    broadcast(match, "eliminated", { name, remaining: String(remaining) });
  }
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
  loadBase();
  loadSpawn();
  console.log("[battle-royale] loaded");
});

world.afterEvents.entityDie.subscribe((event) => {
  const dead = event.deadEntity;
  if (!(dead instanceof Player)) return;
  const match = activeMatch;
  if (!match || match.phase === "ending" || match.phase === "ended") return;
  const damageSource = event.damageSource;
  const killer =
    damageSource.damagingEntity instanceof Player &&
    damageSource.damagingEntity.id !== dead.id
      ? damageSource.damagingEntity
      : undefined;
  removeSlowFalling(dead);
  handleElimination(dead.id, dead.name, killer);
});

world.afterEvents.playerLeave.subscribe((event) => {
  const match = activeMatch;
  if (!match || match.phase === "ending" || match.phase === "ended") return;
  const part = match.participants[event.playerId];
  if (!part || part.eliminated) return;
  handleElimination(event.playerId, event.playerName);
});

world.afterEvents.playerSpawn.subscribe((event) => {
  const player = event.player;
  const match = activeMatch;
  if (event.initialSpawn) {
    if (
      match &&
      match.phase !== "ended" &&
      match.participants[player.id]?.eliminated
    ) {
      system.run(() => enterSpectator(player, match));
      return;
    }
    system.run(() => placePlayerInLobby(player, !match || match.phase === "ended"));
    return;
  }
  if (!match || match.phase === "ended") {
    system.run(() => placePlayerInLobby(player, true));
    return;
  }
  const part = match.participants[player.id];
  if (part && part.eliminated) {
    system.run(() => enterSpectator(player, match));
    return;
  }
  system.run(() => placePlayerInLobby(player, false));
});

system.beforeEvents.startup.subscribe((event) => {
  event.blockComponentRegistry.registerCustomComponent("battle_royale:interactive", {
    beforeOnPlayerPlace: (placeEvent) => {
      const typeId = placeEvent.permutationToPlace.type.id;
      if (typeId === BASE_BLOCK_ID && registeredBase) {
        placeEvent.cancel = true;
        const player = placeEvent.player;
        if (player) tell(player, text(langOf(player), "baseLimit"));
        return;
      }
      if (typeId === SPAWN_BLOCK_ID && registeredSpawn) {
        placeEvent.cancel = true;
        const player = placeEvent.player;
        if (player) tell(player, text(langOf(player), "spawnLimit"));
      }
    },
    onPlace: (placeEvent) => {
      const block = placeEvent.block;
      const reg: BaseRegistration = {
        x: block.location.x,
        y: block.location.y,
        z: block.location.z,
        dimensionId: block.dimension.id,
      };
      if (block.typeId === BASE_BLOCK_ID) {
        registeredBase = reg;
        persistBase();
      } else if (block.typeId === SPAWN_BLOCK_ID) {
        registeredSpawn = reg;
        persistSpawn();
      }
    },
    onPlayerBreak: (breakEvent) => {
      const block = breakEvent.block;
      const typeId = breakEvent.brokenBlockPermutation.type.id;
      if (typeId === BASE_BLOCK_ID) {
        const base = registeredBase;
        if (
          base &&
          base.x === block.location.x &&
          base.y === block.location.y &&
          base.z === block.location.z &&
          base.dimensionId === block.dimension.id
        ) {
          registeredBase = null;
          persistBase();
          const player = breakEvent.player;
          if (player) tell(player, text(langOf(player), "baseRemoved"));
        }
      } else if (typeId === SPAWN_BLOCK_ID) {
        const spawn = registeredSpawn;
        if (
          spawn &&
          spawn.x === block.location.x &&
          spawn.y === block.location.y &&
          spawn.z === block.location.z &&
          spawn.dimensionId === block.dimension.id
        ) {
          registeredSpawn = null;
          persistSpawn();
          const player = breakEvent.player;
          if (player) tell(player, text(langOf(player), "spawnRemoved"));
        }
      }
    },
  });

  event.customCommandRegistry.registerCommand(
    {
      name: "battle_royale:start",
      description: "バトロワを開始します（任意で安全地帯の半径・ラウンド秒数・縮小秒数）",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
      optionalParameters: [
        { name: "radius", type: CustomCommandParamType.Float },
        { name: "roundSeconds", type: CustomCommandParamType.Float },
        { name: "shrinkSeconds", type: CustomCommandParamType.Float },
      ],
    },
    (origin, radiusArg, roundArg, shrinkArg) => {
      const player = origin.sourceEntity;
      if (!(player instanceof Player)) {
        return { status: CustomCommandStatus.Failure, message: "Player only" };
      }
      const radius =
        typeof radiusArg === "number" && Number.isFinite(radiusArg)
          ? radiusArg
          : undefined;
      const roundSeconds =
        typeof roundArg === "number" && Number.isFinite(roundArg)
          ? roundArg
          : undefined;
      const shrinkSeconds =
        typeof shrinkArg === "number" && Number.isFinite(shrinkArg)
          ? shrinkArg
          : undefined;
      system.run(() =>
        startMatch(player, radius, roundSeconds, shrinkSeconds)
      );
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
      name: "battle_royale:gamemode",
      description: "自分のゲームモードを切り替えます（creative / survival / adventure / spectator）",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
      mandatoryParameters: [
        { name: "mode", type: CustomCommandParamType.String },
      ],
    },
    (origin, modeArg) => {
      const player = origin.sourceEntity;
      if (!(player instanceof Player)) {
        return { status: CustomCommandStatus.Failure, message: "Player only" };
      }
      const raw = typeof modeArg === "string" ? modeArg.toLowerCase() : "";
      const modes: Record<string, GameMode> = {
        creative: GameMode.Creative,
        c: GameMode.Creative,
        "1": GameMode.Creative,
        survival: GameMode.Survival,
        s: GameMode.Survival,
        "0": GameMode.Survival,
        adventure: GameMode.Adventure,
        a: GameMode.Adventure,
        "2": GameMode.Adventure,
        spectator: GameMode.Spectator,
        sp: GameMode.Spectator,
        "6": GameMode.Spectator,
      };
      const mode = modes[raw];
      if (mode === undefined) {
        return {
          status: CustomCommandStatus.Failure,
          message: "Mode must be creative, survival, adventure, or spectator",
        };
      }
      system.run(() => {
        const lang = langOf(player);
        try {
          player.setGameMode(mode);
          tell(player, text(lang, "gamemodeSet", { mode: raw }));
        } catch (e) {
          console.warn(`[battle-royale] gamemode change failed: ${e}`);
          tell(player, text(lang, "gamemodeInvalid"));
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
        const zone = computeZoneState(
          now - match.battleStartTick,
          match.radius,
          match.roundSeconds,
          match.shrinkSeconds
        );
        tell(
          player,
          `Battle | Alive ${aliveCount(match)} | Radius ${Math.max(
            0,
            Math.round(zone.radius)
          )}m | Round ${match.roundSeconds}s | Shrink ${match.shrinkSeconds}s`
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
  if (match.phase === "ending") {
    handleEndingPhase(match);
  }
  updateParachutes(match);
}, 1);
