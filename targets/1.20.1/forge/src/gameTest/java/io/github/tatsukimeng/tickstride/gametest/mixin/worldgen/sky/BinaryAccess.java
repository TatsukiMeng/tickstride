package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.sky;

import net.minecraft.world.level.levelgen.DensityFunction;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(targets = "net.minecraft.world.level.levelgen.DensityFunctions$Ap2")
public interface BinaryAccess {
    @Accessor("argument1")
    DensityFunction tickstride$binaryArgument1();

    @Accessor("argument2")
    DensityFunction tickstride$binaryArgument2();
}
