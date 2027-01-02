package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import net.minecraft.world.level.levelgen.structure.placement.StructurePlacement;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(StructurePlacement.class)
abstract class SelectionMixin {
    @Inject(method = "isStructureChunk", at = @At("HEAD"))
    private void tickstride$isStructureChunk(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("StructurePlacement.isStructureChunk");
    }

    @Inject(method = "isStructureChunk", at = @At("RETURN"))
    private void tickstride$isStructureChunkEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }
}
