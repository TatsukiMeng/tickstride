package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky;

import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.SkyLimit;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.NoiseChunk;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.blending.Blender;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

@Mixin(NoiseBasedChunkGenerator.class)
abstract class SkyFillMixin {
    @ModifyVariable(
            method = "doFill",
            argsOnly = true,
            ordinal = 1,
            at =
                    @At(
                            value = "INVOKE",
                            target = "Lnet/minecraft/world/level/levelgen/NoiseChunk;initializeForFirstCellX()V"))
    private int tickstride$height(
            int original,
            Blender blender,
            StructureManager structures,
            RandomState state,
            ChunkAccess chunk,
            int bottom,
            int height) {
        if (bottom != -8 || height != 48 || blender != Blender.empty()) return original;
        NoiseChunk noise = ((ChunkNoiseAccess) chunk).tickstride$noise();
        return ((SkyLimit.Owner) noise).tickstride$limit(chunk.getPos(), height);
    }
}
