package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.detail;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.GenerationDetail.Decoration;
import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.GenerationDetail.Placement;
import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.levelgen.placement.PlacedFeature;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.StructureStart;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ChunkGenerator.class)
abstract class DecorationTimingMixin {
    @Unique
    private static final ThreadLocal<Decoration> tickstride$decoration = new ThreadLocal<>();

    @Inject(method = "applyBiomeDecoration", at = @At("HEAD"))
    private void tickstride$start(
            WorldGenLevel level, ChunkAccess chunk, StructureManager structures, CallbackInfo ci) {
        if (!WorldgenRun.measuring()) return;
        Decoration event = new Decoration();
        event.x = chunk.getPos().x;
        event.z = chunk.getPos().z;
        tickstride$decoration.set(event);
        event.begin();
    }

    @Inject(method = "applyBiomeDecoration", at = @At("RETURN"))
    private void tickstride$end(CallbackInfo ci) {
        Decoration event = tickstride$decoration.get();
        if (event != null) {
            event.commit();
            tickstride$decoration.remove();
        }
    }

    @Redirect(
            method = "applyBiomeDecoration",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/placement/PlacedFeature;placeWithBiomeCheck(Lnet/minecraft/world/level/WorldGenLevel;Lnet/minecraft/world/level/chunk/ChunkGenerator;Lnet/minecraft/util/RandomSource;Lnet/minecraft/core/BlockPos;)Z"))
    private boolean tickstride$place(
            PlacedFeature feature,
            WorldGenLevel level,
            ChunkGenerator generator,
            RandomSource random,
            BlockPos origin) {
        if (!WorldgenRun.measuring()) return feature.placeWithBiomeCheck(level, generator, random, origin);
        var id = level.registryAccess()
                .registryOrThrow(Registries.PLACED_FEATURE)
                .getKey(feature);
        var type = level.registryAccess()
                .registryOrThrow(Registries.FEATURE)
                .getKey(feature.feature().value().feature());
        Placement event =
                new Placement(String.valueOf(id), String.valueOf(type), origin.getX() >> 4, origin.getZ() >> 4, random);
        boolean placed = feature.placeWithBiomeCheck(level, generator, random, origin);
        event.finish(random, placed);
        return placed;
    }

    @SuppressWarnings("target") // javac 不列出合成的结构遍历方法，保留完整签名供重映射。
    @Redirect(
            method =
                    "lambda$applyBiomeDecoration$8(Lnet/minecraft/world/level/WorldGenLevel;Lnet/minecraft/world/level/StructureManager;Lnet/minecraft/world/level/levelgen/WorldgenRandom;Lnet/minecraft/world/level/chunk/ChunkAccess;Lnet/minecraft/world/level/ChunkPos;Lnet/minecraft/world/level/levelgen/structure/StructureStart;)V",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/structure/StructureStart;placeInChunk(Lnet/minecraft/world/level/WorldGenLevel;Lnet/minecraft/world/level/StructureManager;Lnet/minecraft/world/level/chunk/ChunkGenerator;Lnet/minecraft/util/RandomSource;Lnet/minecraft/world/level/levelgen/structure/BoundingBox;Lnet/minecraft/world/level/ChunkPos;)V"))
    private void tickstride$structure(
            StructureStart start,
            WorldGenLevel level,
            StructureManager structures,
            ChunkGenerator generator,
            RandomSource random,
            BoundingBox box,
            ChunkPos pos) {
        if (!WorldgenRun.measuring()) {
            start.placeInChunk(level, structures, generator, random, box, pos);
            return;
        }
        var id = level.registryAccess().registryOrThrow(Registries.STRUCTURE).getKey(start.getStructure());
        Placement event = new Placement(String.valueOf(id), "structure", pos.x, pos.z, random);
        StructureTrace.start("placement", event.id, pos);
        try {
            start.placeInChunk(level, structures, generator, random, box, pos);
            event.finish(random, true);
        } finally {
            StructureTrace.finish(false, 0);
        }
    }
}
