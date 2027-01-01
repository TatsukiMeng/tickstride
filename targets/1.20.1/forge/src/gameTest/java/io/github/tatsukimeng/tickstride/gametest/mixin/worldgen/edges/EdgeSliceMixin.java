package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.edges;

import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.EdgeColumns;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.NoiseAudit;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.SkyLimit;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import java.util.List;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.levelgen.Aquifer;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.DensityFunctions;
import net.minecraft.world.level.levelgen.NoiseChunk;
import net.minecraft.world.level.levelgen.NoiseGeneratorSettings;
import net.minecraft.world.level.levelgen.NoiseSettings;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.levelgen.blending.Blender;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.gen.Accessor;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(NoiseChunk.class)
abstract class EdgeSliceMixin {
    @Unique
    private boolean tickstride$single;

    @Unique
    private EdgeColumns tickstride$columns;

    @Unique
    private int tickstride$index;

    @Unique
    private long tickstride$key;

    @Unique
    private double[] tickstride$row;

    @Unique
    private boolean tickstride$hit;

    @Accessor("interpolators")
    abstract List<NoiseChunk.NoiseInterpolator> tickstride$interpolators();

    @Inject(method = "<init>", at = @At("RETURN"))
    private void tickstride$init(
            int cells,
            RandomState random,
            int x,
            int z,
            NoiseSettings noise,
            DensityFunctions.BeardifierOrMarker beard,
            NoiseGeneratorSettings settings,
            Aquifer.FluidPicker picker,
            Blender blender,
            CallbackInfo ci) {
        tickstride$single = cells == 1 && Boolean.getBoolean("tickstride.columns");
        if (WorldgenRun.active()
                && (cells == 4 || tickstride$single)
                && noise.getCellWidth() == 4
                && noise.getCellHeight() == 8
                && noise.minY() == -64
                && noise.height() == 384
                && blender == Blender.empty()
                && tickstride$interpolators().size() == 8)
            tickstride$columns = ((EdgeColumns.Owner) (Object) random).tickstride$columns();
    }

    @Redirect(
            method = "fillSlice",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/NoiseChunk$NoiseInterpolator;fillArray([DLnet/minecraft/world/level/levelgen/DensityFunction$ContextProvider;)V"))
    private void tickstride$fill(
            NoiseChunk.NoiseInterpolator sampler, double[] values, DensityFunction.ContextProvider context) {
        NoiseChunk chunk = (NoiseChunk) (Object) this;
        if (chunk instanceof SkyLimit.Owner owner && !NoiseAudit.ENABLED && owner.tickstride$sky() != null) {
            SkyLimit cut = owner.tickstride$sky();
            tickstride$sample(chunk, sampler, cut.column, cut.context(context));
            System.arraycopy(cut.column, 0, values, 0, cut.column.length);
        } else tickstride$sample(chunk, sampler, values, context);
    }

    @Unique
    private void tickstride$sample(
            NoiseChunk chunk,
            NoiseChunk.NoiseInterpolator sampler,
            double[] values,
            DensityFunction.ContextProvider context) {
        int x = chunk.blockX(), z = chunk.blockZ();
        if (tickstride$columns == null || !tickstride$single && (x & 15) != 0 && (z & 15) != 0) {
            sampler.fillArray(values, context);
            return;
        }
        // 一列的八个插值器连续写入同一份只读副本，槽位竞争时允许双方独立计算。
        if (tickstride$index == 0) {
            tickstride$key = ChunkPos.asLong(x, z);
            tickstride$row = tickstride$columns.find(tickstride$key);
            tickstride$hit = tickstride$row != null && tickstride$row.length >= 8 * values.length;
            if (tickstride$hit) GenerationPath.EDGES.mark();
            else tickstride$row = new double[8 * values.length];
            if (NoiseAudit.ENABLED) NoiseAudit.edge(tickstride$hit);
        }
        int offset = tickstride$index * (tickstride$row.length / 8);
        if (tickstride$hit) {
            if (NoiseAudit.ENABLED) {
                sampler.fillArray(values, context);
                NoiseAudit.compare(tickstride$row, offset, values, x, z);
            }
            System.arraycopy(tickstride$row, offset, values, 0, values.length);
        } else {
            sampler.fillArray(values, context);
            System.arraycopy(values, 0, tickstride$row, offset, values.length);
        }
        if (++tickstride$index == 8) {
            if (!tickstride$hit) tickstride$columns.put(tickstride$key, tickstride$row);
            tickstride$index = 0;
            tickstride$row = null;
        }
    }
}
