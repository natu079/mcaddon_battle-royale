# Changelog

## v0.2.0 (Prototype) — 2026-12-20

First public prototype release of the Battle Royale creation support add-on.

### Blocks
- Added Battle Royale Base Block (one per world) to register the arena center
- Added Battle Royale Spawn Block (one per world) for lobby and respawn position
- Matches can only start when both blocks are placed

### Match Flow
- Shared transport flight in formation along the initial circle diameter
- Sneak after a short delay to jump out and parachute down with Slow Falling
- Automatic drop at the end of the transport route
- Shrinking safe zone: 100% → 50% → 25% → 10% → 5% → 1 block
- Final safe-zone center randomized within the initial circle each match
- Zone boundary visualized with dense, tall colored particle pillars
- Outside-zone damage every second
- Kill feed, elimination notices, and HUD (remaining players / kills / shrink timer)
- Spectator mode after elimination with game mode restoration
- Winner announcement, 5-second countdown, and return to the Spawn Block

### Commands
- `/battle_royale:start [radius] [roundSeconds] [shrinkSeconds]`
- `/battle_royale:radius <radius>`
- `/battle_royale:gamemode <creative|survival|adventure|spectator>`
- `/battle_royale:stop`
- `/battle_royale:status`

### Notes
- This is a prototype release; features and balance may change.
- Requires Minecraft Bedrock 1.26.70 or newer.
