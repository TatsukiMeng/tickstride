package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import net.minecraft.world.level.levelgen.structure.Structure.GenerationStub;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(GenerationStub.class)
abstract class PiecesMixin {
    @Inject(method = "getPiecesBuilder", at = @At("HEAD"))
    private void tickstride$getPiecesBuilder(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("GenerationStub.getPiecesBuilder");
    }

    @Inject(method = "getPiecesBuilder", at = @At("RETURN"))
    private void tickstride$getPiecesBuilderEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }
}
