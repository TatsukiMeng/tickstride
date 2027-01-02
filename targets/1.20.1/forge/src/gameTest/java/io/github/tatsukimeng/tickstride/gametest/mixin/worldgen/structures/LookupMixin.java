package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import net.minecraft.world.level.StructureManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(StructureManager.class)
abstract class LookupMixin {
    @Inject(method = "getStartForStructure", at = @At("HEAD"))
    private void tickstride$getStartForStructure(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("StructureManager.getStartForStructure");
    }

    @Inject(method = "getStartForStructure", at = @At("RETURN"))
    private void tickstride$getStartForStructureEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }
}
