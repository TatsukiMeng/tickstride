package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky;

import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(ChunkAccess.class)
public interface ChunkNoiseAccess {
    @Accessor("noiseChunk")
    NoiseChunk tickstride$noise();
}
