package io.github.tatsukimeng.tickstride.forge;

import net.minecraft.commands.Commands;
import net.minecraft.network.chat.Component;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.RegisterCommandsEvent;
import net.minecraftforge.fml.ModList;
import net.minecraftforge.fml.common.Mod;

@Mod("tickstride")
public final class Tickstride {
    public Tickstride() {
        MinecraftForge.EVENT_BUS.addListener(this::registerCommands);
    }

    private void registerCommands(RegisterCommandsEvent event) {
        event.getDispatcher()
                .register(Commands.literal("tickstride")
                        .requires(source -> source.hasPermission(2))
                        .then(Commands.literal("version").executes(context -> {
                            context.getSource().sendSuccess(() -> Component.literal(version()), false);
                            return 1;
                        })));
    }

    private static String version() {
        return "Tickstride "
                + ModList.get()
                        .getModContainerById("tickstride")
                        .orElseThrow()
                        .getModInfo()
                        .getVersion();
    }
}
