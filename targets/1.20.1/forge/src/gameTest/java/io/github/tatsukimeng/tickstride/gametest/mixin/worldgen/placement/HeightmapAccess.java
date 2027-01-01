package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement;

import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.placement.HeightmapPlacement;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(HeightmapPlacement.class)
public interface HeightmapAccess {
    @Accessor("heightmap")
    Heightmap.Types tickstride$heightmap();
}
