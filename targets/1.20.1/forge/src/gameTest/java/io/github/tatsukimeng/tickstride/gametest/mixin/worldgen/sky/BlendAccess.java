package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky;

import net.minecraft.world.level.levelgen.DensityFunction;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(targets = "net.minecraft.world.level.levelgen.DensityFunctions$BlendDensity")
public interface BlendAccess {
    @Accessor("input")
    DensityFunction tickstride$blendInput();
}
