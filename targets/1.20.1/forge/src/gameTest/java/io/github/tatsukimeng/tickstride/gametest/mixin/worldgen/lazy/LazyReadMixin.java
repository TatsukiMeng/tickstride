package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.lazy;

import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.LazyRead;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(NoiseChunk.NoiseInterpolator.class)
abstract class LazyReadMixin {
    // 只有属于同一 NoiseChunk、且不在填单元缓存时才会读取这个字段。
    @Redirect(
            method = "compute",
            at =
                    @At(
                            value = "FIELD",
                            target = "Lnet/minecraft/world/level/levelgen/NoiseChunk$NoiseInterpolator;value:D"))
    private double tickstride$read(NoiseChunk.NoiseInterpolator interpolator, DensityFunction.FunctionContext context) {
        return ((LazyRead) context).tickstride$read(interpolator);
    }
}
