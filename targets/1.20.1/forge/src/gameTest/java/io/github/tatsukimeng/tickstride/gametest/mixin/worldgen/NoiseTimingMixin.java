package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen;

import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.TerrainSnapshot;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import java.util.concurrent.Executor;
import net.minecraft.server.level.WorldGenRegion;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.biome.BiomeManager;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.levelgen.GenerationStep;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.RandomState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyArg;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(NoiseBasedChunkGenerator.class)
abstract class NoiseTimingMixin {
    @Inject(
            method =
                    "buildSurface(Lnet/minecraft/server/level/WorldGenRegion;Lnet/minecraft/world/level/StructureManager;Lnet/minecraft/world/level/levelgen/RandomState;Lnet/minecraft/world/level/chunk/ChunkAccess;)V",
            at = @At("HEAD"))
    private void tickstride$noiseResult(
            WorldGenRegion region, StructureManager structures, RandomState state, ChunkAccess chunk, CallbackInfo ci) {
        TerrainSnapshot.afterFill(chunk);
    }

    @Inject(
            method =
                    "buildSurface(Lnet/minecraft/server/level/WorldGenRegion;Lnet/minecraft/world/level/StructureManager;Lnet/minecraft/world/level/levelgen/RandomState;Lnet/minecraft/world/level/chunk/ChunkAccess;)V",
            at = @At("RETURN"))
    private void tickstride$surfaceResult(
            WorldGenRegion region, StructureManager structures, RandomState state, ChunkAccess chunk, CallbackInfo ci) {
        TerrainSnapshot.afterSurface(chunk);
    }

    @Inject(method = "applyCarvers", at = @At("RETURN"))
    private void tickstride$carvingResult(
            WorldGenRegion region,
            long seed,
            RandomState state,
            BiomeManager biomes,
            StructureManager structures,
            ChunkAccess chunk,
            GenerationStep.Carving step,
            CallbackInfo ci) {
        TerrainSnapshot.afterCarvers(chunk);
    }

    // 上游可能替换整个异步调用。按实际事件数报告探针覆盖率。
    @ModifyArg(
            method = "fillFromNoise",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Ljava/util/concurrent/CompletableFuture;supplyAsync(Ljava/util/function/Supplier;Ljava/util/concurrent/Executor;)Ljava/util/concurrent/CompletableFuture;",
                            remap = false),
            index = 1,
            require = 0)
    private Executor tickstride$fill(Executor executor) {
        return WorldgenRun.observe(executor, false);
    }

    @ModifyArg(
            method = "fillFromNoise",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Ljava/util/concurrent/CompletableFuture;whenCompleteAsync(Ljava/util/function/BiConsumer;Ljava/util/concurrent/Executor;)Ljava/util/concurrent/CompletableFuture;",
                            remap = false),
            index = 1,
            require = 0)
    private Executor tickstride$release(Executor executor) {
        return WorldgenRun.observe(executor, true);
    }
}
