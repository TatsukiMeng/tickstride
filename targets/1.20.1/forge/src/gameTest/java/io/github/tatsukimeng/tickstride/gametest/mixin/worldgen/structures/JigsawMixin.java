package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(targets = "net.minecraft.world.level.levelgen.structure.pools.JigsawPlacement$Placer")
abstract class JigsawMixin {
    @Inject(method = "tryPlacingChildren", at = @At("HEAD"))
    private void tickstride$tryPlacingChildren(CallbackInfo ci) {
        StructureTrace.enter("Placer.tryPlacingChildren");
    }

    @Inject(method = "tryPlacingChildren", at = @At("RETURN"))
    private void tickstride$tryPlacingChildrenEnd(CallbackInfo ci) {
        StructureTrace.leave();
    }
}
