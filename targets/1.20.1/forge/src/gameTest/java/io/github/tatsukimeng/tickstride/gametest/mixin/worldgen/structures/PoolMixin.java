package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import net.minecraft.world.level.levelgen.structure.pools.SinglePoolElement;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(SinglePoolElement.class)
abstract class PoolMixin {
    @Inject(method = "getShuffledJigsawBlocks", at = @At("HEAD"))
    private void tickstride$getShuffledJigsawBlocks(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("SinglePoolElement.getShuffledJigsawBlocks");
    }

    @Inject(method = "getShuffledJigsawBlocks", at = @At("RETURN"))
    private void tickstride$getShuffledJigsawBlocksEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }

    @Inject(method = "getBoundingBox", at = @At("HEAD"))
    private void tickstride$getBoundingBox(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("SinglePoolElement.getBoundingBox");
    }

    @Inject(method = "getBoundingBox", at = @At("RETURN"))
    private void tickstride$getBoundingBoxEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }
}
