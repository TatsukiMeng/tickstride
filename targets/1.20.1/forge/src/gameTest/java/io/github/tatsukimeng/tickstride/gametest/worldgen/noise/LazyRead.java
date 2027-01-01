package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import net.minecraft.world.level.levelgen.NoiseChunk;

public interface LazyRead {
    double tickstride$read(NoiseChunk.NoiseInterpolator interpolator);
}
