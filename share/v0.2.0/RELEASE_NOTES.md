**Prototype / Beta release — v0.2.0**

This is the first public prototype of Battle Royale, a creation-support add-on for building Battle Royale matches in your own worlds. Features and balance may change in future updates.

## Highlights
- **Battle Royale Base Block** (one per world) registers the arena center
- **Battle Royale Spawn Block** (one per world) registers the lobby and respawn point
- Both blocks are required to start a match
- Command-based setup: `/battle_royale:start [radius] [roundSeconds] [shrinkSeconds]`
- Shared transport flight, sneak-to-jump, and Slow Falling parachute drop
- Shrinking safe zone: 100% -> 50% -> 25% -> 10% -> 5% -> 1 block, with a random final center each match
- Tall, dense colored particle boundary (cyan while waiting, pink while shrinking)
- Kill feed, HUD (remaining players / kills / shrink timer), spectator mode, winner countdown, and return to the Spawn Block
- `/battle_royale:radius`, `/battle_royale:gamemode`, `/battle_royale:stop`, `/battle_royale:status`
- Automatic Japanese / English switching

## Requirements
- Minecraft Bedrock 1.26.70 or newer
- Install both the Behavior Pack and Resource Pack

## Notes
- Prototype version: specifications may change.
- Transport is script-controlled formation movement; no vehicle model yet.
- Survival or Adventure mode is recommended during matches.
