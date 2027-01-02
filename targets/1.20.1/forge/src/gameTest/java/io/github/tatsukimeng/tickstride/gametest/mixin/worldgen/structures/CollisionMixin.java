package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.structures;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.StructureTrace;
import net.minecraft.world.phys.shapes.Shapes;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(Shapes.class)
abstract class CollisionMixin {
    @Inject(
            method =
                    "joinIsNotEmpty(Lnet/minecraft/world/phys/shapes/VoxelShape;Lnet/minecraft/world/phys/shapes/VoxelShape;Lnet/minecraft/world/phys/shapes/BooleanOp;)Z",
            at = @At("HEAD"))
    private static void tickstride$joinIsNotEmpty(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("Shapes.joinIsNotEmpty");
    }

    @Inject(
            method =
                    "joinIsNotEmpty(Lnet/minecraft/world/phys/shapes/VoxelShape;Lnet/minecraft/world/phys/shapes/VoxelShape;Lnet/minecraft/world/phys/shapes/BooleanOp;)Z",
            at = @At("RETURN"))
    private static void tickstride$joinIsNotEmptyEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }

    @Inject(method = "joinUnoptimized", at = @At("HEAD"))
    private static void tickstride$joinUnoptimized(CallbackInfoReturnable<?> result) {
        StructureTrace.enter("Shapes.joinUnoptimized");
    }

    @Inject(method = "joinUnoptimized", at = @At("RETURN"))
    private static void tickstride$joinUnoptimizedEnd(CallbackInfoReturnable<?> result) {
        StructureTrace.leave();
    }
}
