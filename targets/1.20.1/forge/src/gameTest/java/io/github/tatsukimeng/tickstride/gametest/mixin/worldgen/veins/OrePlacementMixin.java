package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.veins;

import io.github.tatsukimeng.tickstride.gametest.worldgen.features.OreVeins;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.levelgen.feature.OreFeature;
import net.minecraft.world.level.levelgen.feature.configurations.OreConfiguration;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(OreFeature.class)
abstract class OrePlacementMixin {
    @Inject(method = "doPlace", at = @At("HEAD"), cancellable = true)
    private void tickstride$place(
            WorldGenLevel world,
            RandomSource random,
            OreConfiguration ore,
            double x0,
            double x1,
            double z0,
            double z1,
            double y0,
            double y1,
            int minX,
            int minY,
            int minZ,
            int width,
            int height,
            CallbackInfoReturnable<Boolean> ci) {
        if (OreVeins.supports(ore))
            ci.setReturnValue(
                    OreVeins.place(world, random, ore, x0, x1, z0, z1, y0, y1, minX, minY, minZ, width, height));
    }
}
