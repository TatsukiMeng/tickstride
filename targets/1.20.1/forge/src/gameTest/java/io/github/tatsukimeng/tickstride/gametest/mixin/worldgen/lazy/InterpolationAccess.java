package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.lazy;

import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;
import org.spongepowered.asm.mixin.gen.Invoker;

@Mixin(NoiseChunk.NoiseInterpolator.class)
public interface InterpolationAccess {
    @Invoker("updateForY")
    void tickstride$y(double delta);

    @Invoker("updateForX")
    void tickstride$x(double delta);

    @Invoker("updateForZ")
    void tickstride$z(double delta);

    @Accessor("value")
    double tickstride$value();
}
