package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.biomes;

import io.github.tatsukimeng.tickstride.worldgen.biomes.ClimateSamples;
import net.minecraft.world.level.levelgen.DensityFunction;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;

@Mixin(
        targets = {
            "net.minecraft.world.level.levelgen.DensityFunctions$ShiftA",
            "net.minecraft.world.level.levelgen.DensityFunctions$ShiftB"
        })
abstract class ShiftMixin implements ClimateSamples.Shift {
    @Unique
    private ClimateSamples.Offset tickstride$last;

    @Override
    public double tickstride$offset(DensityFunction.FunctionContext point) {
        var last = tickstride$last;
        int x = point.blockX(), z = point.blockZ();
        if (last != null && last.x() == x && last.z() == z) return last.value();
        double value = ((DensityFunction) this).compute(point);
        tickstride$last = new ClimateSamples.Offset(x, z, value);
        return value;
    }
}
