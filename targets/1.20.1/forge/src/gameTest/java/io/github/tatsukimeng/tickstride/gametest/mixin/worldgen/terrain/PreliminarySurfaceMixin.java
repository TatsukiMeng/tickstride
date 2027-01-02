package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.terrain;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.TerrainQuery;
import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(NoiseChunk.class)
abstract class PreliminarySurfaceMixin {
    @Inject(method = "computePreliminarySurfaceLevel", at = @At("HEAD"))
    private void tickstride$surface(CallbackInfoReturnable<Integer> result) {
        TerrainQuery.surface();
    }
}
