package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.edges;

import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.EdgeColumns;
import net.minecraft.world.level.levelgen.RandomState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;

@Mixin(RandomState.class)
abstract class EdgeOwnerMixin implements EdgeColumns.Owner {
    @Unique
    private final EdgeColumns tickstride$table = new EdgeColumns();

    @Override
    public EdgeColumns tickstride$columns() {
        return tickstride$table;
    }
}
