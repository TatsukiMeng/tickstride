package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplate;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(StructureTemplate.class)
abstract class TemplateMixin {
    @Inject(method = "placeInWorld", at = @At("HEAD"))
    private void tickstride$placeInWorld(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("StructureTemplate.placeInWorld");
    }

    @Inject(method = "placeInWorld", at = @At("RETURN"))
    private void tickstride$placeInWorldEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }

    @Inject(
            method =
                    "processBlockInfos(Lnet/minecraft/world/level/ServerLevelAccessor;Lnet/minecraft/core/BlockPos;Lnet/minecraft/core/BlockPos;Lnet/minecraft/world/level/levelgen/structure/templatesystem/StructurePlaceSettings;Ljava/util/List;Lnet/minecraft/world/level/levelgen/structure/templatesystem/StructureTemplate;)Ljava/util/List;",
            at = @At("HEAD"),
            remap = false)
    private static void tickstride$processBlockInfos(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("StructureTemplate.processBlockInfos");
    }

    @Inject(
            method =
                    "processBlockInfos(Lnet/minecraft/world/level/ServerLevelAccessor;Lnet/minecraft/core/BlockPos;Lnet/minecraft/core/BlockPos;Lnet/minecraft/world/level/levelgen/structure/templatesystem/StructurePlaceSettings;Ljava/util/List;Lnet/minecraft/world/level/levelgen/structure/templatesystem/StructureTemplate;)Ljava/util/List;",
            at = @At("RETURN"),
            remap = false)
    private static void tickstride$processBlockInfosEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }
}
