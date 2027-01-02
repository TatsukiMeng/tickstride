package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import net.minecraft.world.level.levelgen.structure.Structure;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(Structure.class)
abstract class StructureMixin {
    @Inject(method = "generate", at = @At("HEAD"))
    private void tickstride$generate(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("Structure.generate");
    }

    @Inject(method = "generate", at = @At("RETURN"))
    private void tickstride$generateEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }

    @Inject(method = "findValidGenerationPoint", at = @At("HEAD"))
    private void tickstride$findValidGenerationPoint(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("Structure.findValidGenerationPoint");
    }

    @Inject(method = "findValidGenerationPoint", at = @At("RETURN"))
    private void tickstride$findValidGenerationPointEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }

    @Inject(method = "isValidBiome", at = @At("HEAD"))
    private static void tickstride$isValidBiome(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("Structure.isValidBiome");
    }

    @Inject(method = "isValidBiome", at = @At("RETURN"))
    private static void tickstride$isValidBiomeEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }
}
