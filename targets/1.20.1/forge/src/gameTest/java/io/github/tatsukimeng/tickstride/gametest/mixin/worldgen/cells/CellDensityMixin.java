package io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.cells;

import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.CellDensity;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.ColumnDensity;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.NoiseAudit;
import io.github.tatsukimeng.tickstride.gametest.worldgen.noise.SkyLimit;
import io.github.tatsukimeng.tickstride.gametest.worldgen.scheduler.WorldgenRun;
import java.util.List;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.DensityFunctions;
import net.minecraft.world.level.levelgen.NoiseChunk;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.gen.Accessor;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(NoiseChunk.class)
abstract class CellDensityMixin implements SkyLimit.Owner, ColumnDensity.Owner {
    @Unique
    private ColumnDensity tickstride$column;

    @Override
    public void tickstride$column(int x, int z) {
        if (tickstride$standard()
                && CellDensity.matchCaves(
                                tickstride$samplers(),
                                tickstride$beard(),
                                tickstride$cellCaches().get(0).wrapped())
                        != null) tickstride$column = new ColumnDensity(x, z);
    }

    @Unique
    private boolean tickstride$standard() {
        return tickstride$cellWidth() == 4
                && tickstride$cellHeight() == 8
                && tickstride$samplers().size() >= 5
                && tickstride$cellCaches().size() == 1;
    }

    @Unique
    private SkyLimit tickstride$sky;

    @Override
    public SkyLimit tickstride$sky() {
        return tickstride$sky;
    }

    @Override
    public int tickstride$limit(ChunkPos pos, int height) {
        if (tickstride$kernel == null || tickstride$samplers().size() != 8) return height;
        tickstride$sky = SkyLimit.compute(
                pos,
                Math.max(((SkyLimit.Water) this).tickstride$airY(), tickstride$kernel.structureTop()),
                tickstride$samplers().get(0).wrapped());
        return tickstride$sky == null || NoiseAudit.ENABLED ? height : tickstride$sky.height();
    }

    @Accessor("interpolators")
    abstract List<NoiseChunk.NoiseInterpolator> tickstride$samplers();

    @Accessor("beardifier")
    abstract DensityFunctions.BeardifierOrMarker tickstride$beard();

    @Accessor("cellCaches")
    abstract List<DensityFunctions.MarkerOrMarked> tickstride$cellCaches();

    @Accessor("cellWidth")
    abstract int tickstride$cellWidth();

    @Accessor("cellHeight")
    abstract int tickstride$cellHeight();

    @Unique
    private CellDensity tickstride$kernel;

    @Inject(method = "forChunk", at = @At("RETURN"))
    private static void tickstride$match(CallbackInfoReturnable<NoiseChunk> ci) {
        CellDensityMixin chunk = (CellDensityMixin) (Object) ci.getReturnValue();
        if (WorldgenRun.measuring() && chunk.tickstride$standard())
            chunk.tickstride$kernel = CellDensity.match(
                    chunk.tickstride$samplers(),
                    chunk.tickstride$beard(),
                    chunk.tickstride$cellCaches().get(0).wrapped());
    }

    @Redirect(
            method = "selectCellYZ",
            at =
                    @At(
                            value = "INVOKE",
                            target =
                                    "Lnet/minecraft/world/level/levelgen/DensityFunction;fillArray([DLnet/minecraft/world/level/levelgen/DensityFunction$ContextProvider;)V"))
    private void tickstride$fillCell(DensityFunction function, double[] out, DensityFunction.ContextProvider context) {
        if (tickstride$column != null) tickstride$column.fill(function, out, context);
        else if (tickstride$kernel != null) {
            NoiseChunk noise = (NoiseChunk) (Object) this;
            tickstride$kernel.fill(out, noise);
            if (NoiseAudit.ENABLED && tickstride$sky != null) tickstride$sky.check(noise.blockY(), out);
        } else function.fillArray(out, context);
    }
}
