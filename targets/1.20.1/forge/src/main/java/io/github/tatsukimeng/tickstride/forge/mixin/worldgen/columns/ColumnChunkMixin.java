package io.github.tatsukimeng.tickstride.forge.mixin.worldgen.columns;

import io.github.tatsukimeng.tickstride.worldgen.columns.ColumnCache;
import io.github.tatsukimeng.tickstride.worldgen.columns.ColumnSampler;
import it.unimi.dsi.fastutil.longs.Long2IntFunction;
import it.unimi.dsi.fastutil.longs.Long2IntMap;
import java.util.List;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.DensityFunctions;
import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.gen.Accessor;
import org.spongepowered.asm.mixin.gen.Invoker;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Coerce;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(value = NoiseChunk.class, priority = 950)
abstract class ColumnChunkMixin implements ColumnSampler.Access, ColumnSampler.Context {
    @Accessor("interpolators")
    abstract List<NoiseChunk.NoiseInterpolator> tickstride$interpolators();

    @Accessor("beardifier")
    abstract DensityFunctions.BeardifierOrMarker tickstride$beard();

    @Accessor("cellCaches")
    abstract List<DensityFunctions.MarkerOrMarked> tickstride$cells();

    @Override
    @Accessor("arrayIndex")
    public abstract void tickstride$arrayIndex(int value);

    @Override
    @Invoker("fillSlice")
    public abstract void tickstride$fillSlice(boolean left, int x);

    @Unique
    private ColumnSampler tickstride$column;

    @Override
    public void tickstride$prepare(ColumnCache cache, int x, int z, boolean height) {
        var samplers = tickstride$interpolators();
        if (samplers.size() != 8) return;
        var cells = tickstride$cells();
        var fn = cells.size() == 1 ? cells.get(0).wrapped() : null;
        if (fn != null && !ColumnSampler.matches(samplers, tickstride$beard(), fn, cache)) fn = null;
        tickstride$column = new ColumnSampler((NoiseChunk) (Object) this, cache, x, z, height, fn);
    }

    @Override
    public void tickstride$release() {
        if (tickstride$column != null) tickstride$column.release();
    }

    @Override
    public void tickstride$select(int y, int z) {
        if (tickstride$column == null) ((NoiseChunk) (Object) this).selectCellYZ(y, z);
        else tickstride$column.select(y, z);
    }

    @Redirect(
            method = "fillSlice(ZI)V",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/NoiseChunk$NoiseInterpolator;fillArray([DLnet/minecraft/world/level/levelgen/DensityFunction$ContextProvider;)V"),
            require = 0)
    private void tickstride$corner(
            NoiseChunk.NoiseInterpolator sampler, double[] out, DensityFunction.ContextProvider context) {
        if (tickstride$column == null) sampler.fillArray(out, context);
        else tickstride$column.corner(sampler, out, context);
    }

    // 让接管 fillArray 的上游仍有机会选择自己的整块填充路径。
    @Redirect(
            method = "selectCellYZ",
            at =
                    @At(
                            value = "FIELD",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/NoiseChunk$CacheAllInCell;noiseFiller:Lnet/minecraft/world/level/levelgen/DensityFunction;"),
            require = 0)
    private DensityFunction tickstride$density(@Coerce Object cell) {
        if (tickstride$column != null && tickstride$column.cell != null) return tickstride$column.cell;
        return ((DensityFunctions.MarkerOrMarked) cell).wrapped();
    }

    @Redirect(
            method = "preliminarySurfaceLevel",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lit/unimi/dsi/fastutil/longs/Long2IntMap;computeIfAbsent(JLit/unimi/dsi/fastutil/longs/Long2IntFunction;)I",
                            remap = false),
            require = 0)
    private int tickstride$surface(Long2IntMap local, long pos, Long2IntFunction calculate) {
        if (tickstride$column == null) return local.computeIfAbsent(pos, calculate);
        ColumnCache cache = tickstride$column.cache;
        int y = cache.surface(pos);
        if (y != Integer.MIN_VALUE) return y;
        y = calculate.get(pos);
        cache.rememberSurface(pos, y);
        return y;
    }
}
