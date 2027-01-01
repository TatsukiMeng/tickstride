package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky;

import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.SkyLimit;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.levelgen.NoiseChunk;
import net.minecraft.world.level.levelgen.blending.Blender;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

@Pseudo
@Mixin(targets = "cn.star.noise_boost.noise.FastWorldgen", remap = false)
abstract class NoiseBoostSkyMixin {
    @ModifyVariable(method = "populateNoise", at = @At("HEAD"), argsOnly = true, ordinal = 1, remap = false)
    private static int tickstride$height(
            int height, NoiseChunk noise, BlockState block, ChunkAccess chunk, int bottom) {
        if (bottom != -8 || height != 48 || noise.getBlender() != Blender.empty()) return height;
        return ((SkyLimit.Owner) noise).tickstride$limit(chunk.getPos(), height);
    }
}
