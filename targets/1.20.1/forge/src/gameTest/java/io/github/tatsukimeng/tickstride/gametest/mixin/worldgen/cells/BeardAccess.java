package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.cells;

import it.unimi.dsi.fastutil.objects.ObjectListIterator;
import net.minecraft.world.level.levelgen.Beardifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(Beardifier.class)
public interface BeardAccess {
    @Accessor("pieceIterator")
    ObjectListIterator<?> tickstride$pieces();

    @Accessor("junctionIterator")
    ObjectListIterator<?> tickstride$junctions();
}
