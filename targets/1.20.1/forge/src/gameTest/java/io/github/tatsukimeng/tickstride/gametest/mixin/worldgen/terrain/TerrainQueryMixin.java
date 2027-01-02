package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.terrain;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.TerrainQuery;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.NoiseColumn;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.RandomState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(NoiseBasedChunkGenerator.class)
abstract class TerrainQueryMixin {
    @Inject(method = "getBaseHeight", at = @At("HEAD"))
    private void tickstride$height(
            int x,
            int z,
            Heightmap.Types type,
            LevelHeightAccessor bounds,
            RandomState random,
            CallbackInfoReturnable<Integer> result) {
        TerrainQuery.start(type.name(), x, z);
    }

    @Inject(method = "getBaseColumn", at = @At("HEAD"))
    private void tickstride$column(
            int x, int z, LevelHeightAccessor bounds, RandomState random, CallbackInfoReturnable<NoiseColumn> result) {
        TerrainQuery.start("col", x, z);
    }

    @Inject(
            method = {"getBaseHeight", "getBaseColumn"},
            at = @At("RETURN"))
    private void tickstride$finish(CallbackInfoReturnable<?> result) {
        TerrainQuery.finish();
    }
}
