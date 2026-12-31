package io.github.tatsukimeng.tickstride.gametest.mixin;

import io.github.tatsukimeng.tickstride.gametest.ServerTests;
import net.minecraft.server.MinecraftServer;
import org.slf4j.LoggerFactory;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(MinecraftServer.class)
abstract class ServerStartupMixin {
    @Inject(method = "runServer()V", at = @At("HEAD"))
    private void tickstride$onStart(CallbackInfo callback) {
        ServerTests.started = true;
        LoggerFactory.getLogger("tickstride_tests").info("Tickstride 测试注入已触发");
    }
}
