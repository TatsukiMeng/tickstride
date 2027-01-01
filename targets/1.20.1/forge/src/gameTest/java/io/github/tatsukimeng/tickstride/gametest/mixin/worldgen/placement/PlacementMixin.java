package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement;

import io.github.tatsukimeng.tickstride.gametest.worldgen.features.BranchPlacement;
import io.github.tatsukimeng.tickstride.gametest.worldgen.features.PlacementLoop;
import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.levelgen.WorldgenRandom;
import net.minecraft.world.level.levelgen.placement.PlacedFeature;
import net.minecraft.world.level.levelgen.placement.PlacementContext;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(PlacedFeature.class)
abstract class PlacementMixin {
    @Inject(method = "placeWithContext", at = @At("HEAD"), cancellable = true)
    private void tickstride$place(
            PlacementContext context, RandomSource random, BlockPos origin, CallbackInfoReturnable<Boolean> ci) {
        var feature = (PlacedFeature) (Object) this;
        if (!(random instanceof WorldgenRandom source)) return;
        if (PlacementLoop.supports(feature.placement()))
            ci.setReturnValue(PlacementLoop.place(feature, context, source, origin));
        else if (BranchPlacement.ENABLED && BranchPlacement.supports(feature.placement()))
            ci.setReturnValue(BranchPlacement.place(feature, context, source, origin));
    }
}
