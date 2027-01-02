package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.blocks;

import net.minecraft.server.level.WorldGenRegion;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.ChunkStatus;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(value = WorldGenRegion.class, priority = 950)
abstract class RegionMixin {
    @Accessor("center")
    abstract ChunkAccess tickstride$center();

    @Redirect(
            method = "getChunk(II)Lnet/minecraft/world/level/chunk/ChunkAccess;",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/server/level/WorldGenRegion;getChunk(IILnet/minecraft/world/level/chunk/ChunkStatus;)Lnet/minecraft/world/level/chunk/ChunkAccess;"),
            require = 0)
    private ChunkAccess tickstride$locate(WorldGenRegion region, int x, int z, ChunkStatus status) {
        var center = tickstride$center();
        var pos = center.getPos();
        if (region.getClass() == WorldGenRegion.class && status == ChunkStatus.EMPTY && pos.x == x && pos.z == z)
            return center;
        return region.getChunk(x, z, status);
    }
}
