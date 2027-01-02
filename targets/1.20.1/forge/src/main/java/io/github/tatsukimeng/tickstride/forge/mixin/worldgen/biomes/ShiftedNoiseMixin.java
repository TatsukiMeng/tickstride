package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.biomes;

import io.github.tatsukimeng.tickstride.worldgen.biomes.ClimateSamples;
import net.minecraft.world.level.levelgen.DensityFunction;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.gen.Accessor;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(targets = "net.minecraft.world.level.levelgen.DensityFunctions$ShiftedNoise", priority = 950)
abstract class ShiftedNoiseMixin implements ClimateSamples.Source {
    @Unique
    private ClimateSamples tickstride$samples;

    @Accessor("yScale")
    abstract double tickstride$yScale();

    @Override
    public void tickstride$enableClimate() {
        if (tickstride$yScale() == 0 && tickstride$samples == null) tickstride$samples = new ClimateSamples();
    }

    @Redirect(
            method = "compute",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/DensityFunction;compute(Lnet/minecraft/world/level/levelgen/DensityFunction$FunctionContext;)D"),
            require = 0)
    private double tickstride$shift(DensityFunction fn, DensityFunction.FunctionContext point) {
        if (tickstride$samples != null && fn instanceof ClimateSamples.Shift shift)
            return shift.tickstride$offset(point);
        return fn.compute(point);
    }

    @Redirect(
            method = "compute",
            at =
                    @At(
                            value = "INVOKE",
                            target = "Lnet/minecraft/world/level/levelgen/DensityFunction$NoiseHolder;getValue(DDD)D"),
            require = 0)
    private double tickstride$sample(
            DensityFunction.NoiseHolder noise, double x, double y, double z, DensityFunction.FunctionContext point) {
        return tickstride$samples == null ? noise.getValue(x, y, z) : tickstride$samples.sample(noise, x, y, z, point);
    }
}
