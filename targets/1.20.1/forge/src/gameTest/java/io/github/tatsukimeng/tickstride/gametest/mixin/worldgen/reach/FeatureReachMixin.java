package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.reach;

import io.github.tatsukimeng.tickstride.gametest.worldgen.features.FeatureReach;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import net.minecraft.server.level.WorldGenRegion;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.ChunkStatus;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(WorldGenRegion.class)
abstract class FeatureReachMixin {
    @Accessor("generatingStatus")
    abstract ChunkStatus tickstride$status();

    @Inject(
            method =
                    "getChunk(IILnet/minecraft/world/level/chunk/ChunkStatus;Z)Lnet/minecraft/world/level/chunk/ChunkAccess;",
            at = @At("RETURN"))
    private void tickstride$visit(
            int x, int z, ChunkStatus status, boolean required, CallbackInfoReturnable<ChunkAccess> ci) {
        if (tickstride$status() == ChunkStatus.FEATURES && WorldgenRun.measuring() && ci.getReturnValue() != null)
            FeatureReach.visit(((WorldGenRegion) (Object) this).getCenter(), x, z, status);
    }
}
