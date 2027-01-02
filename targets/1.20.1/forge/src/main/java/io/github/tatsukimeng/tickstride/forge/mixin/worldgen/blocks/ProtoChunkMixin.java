package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.blocks;

import io.github.tatsukimeng.tickstride.worldgen.blocks.HeightUpdates;
import java.util.EnumSet;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkStatus;
import net.minecraft.world.level.chunk.ProtoChunk;
import net.minecraft.world.level.levelgen.Heightmap;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(value = ProtoChunk.class, priority = 950)
abstract class ProtoChunkMixin {
    @Redirect(
            method = "setBlockState",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/chunk/ChunkStatus;heightmapsAfter()Ljava/util/EnumSet;"),
            require = 0)
    private EnumSet<Heightmap.Types> tickstride$update(
            ChunkStatus status, BlockPos pos, BlockState state, boolean moving) {
        return HeightUpdates.apply(status.heightmapsAfter(), ((Heightmaps) this).tickstride$heightmaps(), pos, state);
    }
}
