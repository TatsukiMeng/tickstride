package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.cells;

import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(NoiseChunk.NoiseInterpolator.class)
public interface Corners {
    @Accessor("noise000")
    double tickstride$n000();

    @Accessor("noise001")
    double tickstride$n001();

    @Accessor("noise010")
    double tickstride$n010();

    @Accessor("noise011")
    double tickstride$n011();

    @Accessor("noise100")
    double tickstride$n100();

    @Accessor("noise101")
    double tickstride$n101();

    @Accessor("noise110")
    double tickstride$n110();

    @Accessor("noise111")
    double tickstride$n111();
}
