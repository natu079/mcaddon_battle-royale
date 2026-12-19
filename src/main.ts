import {
  CommandPermissionLevel,
  CustomCommandStatus,
  Player,
  system,
  world,
} from "@minecraft/server";

const PREFIX = "§b[battle-royale]§r";

world.afterEvents.worldLoad.subscribe(() => {
  console.log("battle-royale addon: world loaded");
});

system.beforeEvents.startup.subscribe((event) => {
  event.customCommandRegistry.registerCommand(
    {
      name: "battle_royale:hello",
      description: "挨拶を返します",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
    },
    (origin) => {
      const player = origin.sourceEntity;
      const who = player instanceof Player ? player.name : "console";
      console.log(`battle-royale addon: /battle_royale:hello executed (${who})`);
      if (player instanceof Player) {
        player.sendMessage(`${PREFIX} Hello, ${player.name}!`);
      }
      return { status: CustomCommandStatus.Success };
    }
  );
});

world.afterEvents.playerSpawn.subscribe((event) => {
  if (!event.initialSpawn) return;

  const { player } = event;
  player.sendMessage(`${PREFIX} ようこそ、${player.name} さん！`);
  player.onScreenDisplay.setActionBar("§e/battle_royale:hello を実行してみよう");
});

system.runInterval(() => {
  for (const player of world.getPlayers()) {
    const { x, y, z } = player.location;
    player.onScreenDisplay.setActionBar(
      `§7X ${x.toFixed(1)}  Y ${y.toFixed(1)}  Z ${z.toFixed(1)}`
    );
  }
}, 200);
