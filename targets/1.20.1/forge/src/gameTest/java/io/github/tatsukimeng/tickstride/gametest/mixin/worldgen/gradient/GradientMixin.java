package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.gradient;

import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.GradientTable;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.NoiseAudit;
import net.minecraft.world.level.levelgen.synth.ImprovedNoise;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.gen.Accessor;
import org.spongepowered.asm.mixin.gen.Invoker;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ImprovedNoise.class)
abstract class GradientMixin {
    @Unique
    private GradientTable tickstride$table;

    @Accessor("p")
    abstract byte[] tickstride$permutation();

    @Invoker("sampleAndLerp")
    abstract double tickstride$sample(int x, int y, int z, double dx, double dy, double dz, double originalY);

    @Inject(method = "<init>", at = @At("RETURN"))
    private void tickstride$prepare(CallbackInfo ci) {
        tickstride$table = new GradientTable(tickstride$permutation(), SimplexAccess.tickstride$gradients());
    }

    @Redirect(
            method = "noise(DDDDD)D",
            at =
                    @At(
                            value = "INVOKE",
                            target = "Lnet/minecraft/world/level/levelgen/synth/ImprovedNoise;sampleAndLerp(IIIDDDD)D"))
    private double tickstride$compute(
            ImprovedNoise sampler, int x, int y, int z, double dx, double dy, double dz, double originalY) {
        double value = tickstride$table.sample(x, y, z, dx, dy, dz, originalY);
        if (NoiseAudit.ENABLED)
            GradientTable.check(tickstride$sample(x, y, z, dx, dy, dz, originalY), value, dy != originalY);
        return value;
    }
}
