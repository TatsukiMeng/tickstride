package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.decoration;

import com.mojang.datafixers.util.Either;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.FeatureSchedule;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.function.Function;
import net.minecraft.server.level.ChunkHolder;
import net.minecraft.server.level.ChunkMap;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ThreadedLevelLightEngine;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.chunk.ChunkStatus;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplateManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(ChunkMap.class)
abstract class FeatureScheduleMixin {
    @Unique
    private final FeatureSchedule tickstride$features = new FeatureSchedule();

    // Forge 补丁调整了捕获参数顺序，服务端保留这个 lambda 名称，内部 generate 仍需重映射。
    @Redirect(
            method = "lambda$scheduleChunkGeneration$27",
            remap = false,
            at =
                    @At(
                            remap = true,
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/chunk/ChunkStatus;generate(Ljava/util/concurrent/Executor;Lnet/minecraft/server/level/ServerLevel;Lnet/minecraft/world/level/chunk/ChunkGenerator;Lnet/minecraft/world/level/levelgen/structure/templatesystem/StructureTemplateManager;Lnet/minecraft/server/level/ThreadedLevelLightEngine;Ljava/util/function/Function;Ljava/util/List;)Ljava/util/concurrent/CompletableFuture;"))
    private CompletableFuture<Either<ChunkAccess, ChunkHolder.ChunkLoadingFailure>> tickstride$generate(
            ChunkStatus status,
            Executor executor,
            ServerLevel level,
            ChunkGenerator generator,
            StructureTemplateManager templates,
            ThreadedLevelLightEngine light,
            Function<ChunkAccess, CompletableFuture<Either<ChunkAccess, ChunkHolder.ChunkLoadingFailure>>> full,
            List<ChunkAccess> area) {
        if (WorldgenRun.measuring()
                && (status == ChunkStatus.FEATURES
                        || status == ChunkStatus.INITIALIZE_LIGHT
                        || status == ChunkStatus.LIGHT)) {
            return tickstride$features.submit(
                    status,
                    area.get(area.size() / 2),
                    () -> status.generate(executor, level, generator, templates, light, full, area));
        }
        return status.generate(executor, level, generator, templates, light, full, area);
    }
}
