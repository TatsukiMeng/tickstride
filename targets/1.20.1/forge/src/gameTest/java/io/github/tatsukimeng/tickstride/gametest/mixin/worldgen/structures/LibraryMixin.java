package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplateManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(StructureTemplateManager.class)
abstract class LibraryMixin {
    @Inject(method = "get", at = @At("HEAD"))
    private void tickstride$get(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("StructureTemplateManager.get");
    }

    @Inject(method = "get", at = @At("RETURN"))
    private void tickstride$getEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }

    @Inject(method = "tryLoad", at = @At("HEAD"))
    private void tickstride$tryLoad(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("StructureTemplateManager.tryLoad");
    }

    @Inject(method = "tryLoad", at = @At("RETURN"))
    private void tickstride$tryLoadEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }

    @Inject(method = "readStructure", at = @At("HEAD"))
    private void tickstride$readStructure(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("StructureTemplateManager.readStructure");
    }

    @Inject(method = "readStructure", at = @At("RETURN"))
    private void tickstride$readStructureEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }
}
