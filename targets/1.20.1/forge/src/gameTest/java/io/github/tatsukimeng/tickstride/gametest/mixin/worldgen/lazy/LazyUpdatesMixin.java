package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.lazy;

import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.LazyRead;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.NoiseAudit;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import java.util.List;
import java.util.function.Consumer;
import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(NoiseChunk.class)
abstract class LazyUpdatesMixin implements LazyRead {
    @Unique
    private boolean tickstride$enabled;

    @Unique
    private boolean tickstride$deferred;

    @Unique
    private double tickstride$y, tickstride$x, tickstride$z;

    @Inject(method = "forChunk", at = @At("RETURN"))
    private static void tickstride$enable(CallbackInfoReturnable<NoiseChunk> ci) {
        ((LazyUpdatesMixin) (Object) ci.getReturnValue()).tickstride$enabled = WorldgenRun.active();
    }

    @Redirect(
            method = "updateForY",
            at =
                    @At(
                            value = "INVOKE",
                            target = "Ljava/util/List;forEach(Ljava/util/function/Consumer;)V",
                            remap = false))
    private void tickstride$y(List<?> list, Consumer<Object> action, int y, double delta) {
        if (!tickstride$enabled || NoiseAudit.ENABLED) list.forEach(action);
        tickstride$deferred = tickstride$enabled;
        tickstride$y = delta;
    }

    @Redirect(
            method = "updateForX",
            at =
                    @At(
                            value = "INVOKE",
                            target = "Ljava/util/List;forEach(Ljava/util/function/Consumer;)V",
                            remap = false))
    private void tickstride$x(List<?> list, Consumer<Object> action, int x, double delta) {
        if (!tickstride$deferred || NoiseAudit.ENABLED) list.forEach(action);
        tickstride$x = delta;
    }

    @Redirect(
            method = "updateForZ",
            at =
                    @At(
                            value = "INVOKE",
                            target = "Ljava/util/List;forEach(Ljava/util/function/Consumer;)V",
                            remap = false))
    private void tickstride$z(List<?> list, Consumer<Object> action, int z, double delta) {
        if (!tickstride$deferred || NoiseAudit.ENABLED) list.forEach(action);
        tickstride$z = delta;
    }

    @Inject(method = "stopInterpolation", at = @At("RETURN"))
    private void tickstride$recordLazy(CallbackInfo ci) {
        if (tickstride$deferred) GenerationPath.LAZY.mark();
    }

    @Override
    public double tickstride$read(NoiseChunk.NoiseInterpolator interpolator) {
        InterpolationAccess access = (InterpolationAccess) (Object) interpolator;
        if (!tickstride$deferred) return access.tickstride$value();
        double before = NoiseAudit.ENABLED ? access.tickstride$value() : 0;
        access.tickstride$y(tickstride$y);
        access.tickstride$x(tickstride$x);
        access.tickstride$z(tickstride$z);
        double value = access.tickstride$value();
        if (NoiseAudit.ENABLED) NoiseAudit.interpolation(before, value);
        return value;
    }
}
