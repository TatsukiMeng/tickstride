package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.detail;

import io.github.tatsukimeng.tickstride.gametest.worldgen.detail.GenerationDetail.Fill;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(NoiseChunk.class)
abstract class FillTimingMixin {
    @Unique
    private Fill tickstride$fill;

    @Unique
    private long tickstride$start;

    @Inject(method = "forChunk", at = @At("RETURN"))
    private static void tickstride$whole(CallbackInfoReturnable<NoiseChunk> ci) {
        if (WorldgenRun.measuring()) ((FillTimingMixin) (Object) ci.getReturnValue()).tickstride$fill = new Fill();
    }

    @Inject(method = "initializeForFirstCellX", at = @At("HEAD"))
    private void tickstride$begin(CallbackInfo ci) {
        if (tickstride$fill != null) tickstride$fill.begin();
    }

    @Inject(
            method = {"fillSlice", "selectCellYZ"},
            at = @At("HEAD"))
    private void tickstride$startPart(CallbackInfo ci) {
        if (tickstride$fill != null) tickstride$start = System.nanoTime();
    }

    @Inject(method = "fillSlice", at = @At("RETURN"))
    private void tickstride$slice(CallbackInfo ci) {
        if (tickstride$fill != null) tickstride$fill.slicesNs += System.nanoTime() - tickstride$start;
    }

    @Inject(method = "selectCellYZ", at = @At("RETURN"))
    private void tickstride$cell(CallbackInfo ci) {
        if (tickstride$fill != null) {
            tickstride$fill.cellsNs += System.nanoTime() - tickstride$start;
            tickstride$fill.cells++;
        }
    }

    @Inject(method = "stopInterpolation", at = @At("HEAD"))
    private void tickstride$end(CallbackInfo ci) {
        if (tickstride$fill != null) tickstride$fill.commit();
    }
}
