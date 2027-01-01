package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen;

import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import java.util.concurrent.Executor;
import net.minecraft.server.level.ChunkHolder;
import net.minecraft.server.level.ChunkMap;
import net.minecraft.world.level.chunk.ChunkStatus;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

@Mixin(ChunkMap.class)
abstract class SurfaceDispatchMixin {
    // 只改依赖就绪后的执行器，调用方继续等待原 thenComposeAsync 的返回值。
    @ModifyVariable(method = "scheduleChunkGeneration", at = @At("STORE"), ordinal = 0, require = 0)
    private Executor tickstride$dispatch(Executor mailbox, ChunkHolder holder, ChunkStatus status) {
        if (status == ChunkStatus.SURFACE) return WorldgenRun.stageExecutor(mailbox, false);
        if (status == ChunkStatus.CARVERS) return WorldgenRun.stageExecutor(mailbox, true);
        return mailbox;
    }
}
