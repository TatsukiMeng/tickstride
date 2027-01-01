package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky;

import net.minecraft.world.level.levelgen.DensityFunction;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(targets = "net.minecraft.world.level.levelgen.DensityFunctions$RangeChoice")
public interface ChoiceAccess {
    @Accessor("input")
    DensityFunction tickstride$choiceInput();

    @Accessor("whenInRange")
    DensityFunction tickstride$choiceWhenInRange();

    @Accessor("whenOutOfRange")
    DensityFunction tickstride$choiceWhenOutOfRange();
}
