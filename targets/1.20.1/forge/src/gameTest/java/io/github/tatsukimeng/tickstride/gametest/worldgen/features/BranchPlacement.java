package io.github.tatsukimeng.tickstride.gametest.worldgen.features;

import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.flora.OffsetAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement.CountAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement.FilterAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement.HeightAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement.HeightmapAccess;
import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import java.util.List;
import java.util.concurrent.atomic.LongAdder;
import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.levelgen.WorldgenRandom;
import net.minecraft.world.level.levelgen.feature.ConfiguredFeature;
import net.minecraft.world.level.levelgen.placement.*;

public final class BranchPlacement {
    public static final boolean ENABLED = Boolean.getBoolean("tickstride.flora");
    private static final boolean AUDIT = Boolean.getBoolean("tickstride.audit");
    private static final LongAdder chains = new LongAdder(), direct = new LongAdder(), modifiers = new LongAdder();

    private BranchPlacement() {}

    public static boolean supports(List<PlacementModifier> steps) {
        for (int i = 0; i < steps.size(); i++) {
            PlacementModifier step = steps.get(i);
            Class<?> type = step.getClass();
            if (!(step instanceof PlacementFilter)
                    && type != CountPlacement.class
                    && type != NoiseBasedCountPlacement.class
                    && type != NoiseThresholdCountPlacement.class
                    && type != InSquarePlacement.class
                    && type != HeightmapPlacement.class
                    && type != HeightRangePlacement.class
                    && type != RandomOffsetPlacement.class) return false;
        }
        return true;
    }

    public static boolean place(PlacedFeature feature, PlacementContext ctx, WorldgenRandom source, BlockPos pos) {
        GenerationPath.FLORA.mark();
        var configured = feature.feature().value();
        var steps = feature.placement();
        if (steps.isEmpty()) {
            if (AUDIT) direct.increment();
            return configured.place(ctx.getLevel(), ctx.generator(), source, pos);
        }
        if (AUDIT) chains.increment();
        return visit(steps, 0, configured, ctx, source, AUDIT ? new PlacementTrace(source) : null, pos);
    }

    private static boolean visit(
            List<PlacementModifier> steps,
            int start,
            ConfiguredFeature<?, ?> feature,
            PlacementContext ctx,
            WorldgenRandom source,
            PlacementTrace trace,
            BlockPos pos) {
        RandomSource rolls = AUDIT ? trace : source;
        for (int i = start; i < steps.size(); i++) {
            var step = steps.get(i);
            BlockPos in = pos;
            int count = 1;
            if (step instanceof CountAccess repeat) count = Math.max(0, repeat.tickstride$count(rolls, pos));
            else if (step instanceof FilterAccess filter)
                count = filter.tickstride$shouldPlace(ctx, rolls, pos) ? 1 : 0;
            else if (step instanceof HeightmapAccess height) {
                int y = ctx.getHeight(height.tickstride$heightmap(), pos.getX(), pos.getZ());
                if (y <= ctx.getMinBuildHeight()) count = 0;
                else pos = new BlockPos(pos.getX(), y, pos.getZ());
            } else if (step instanceof HeightAccess range)
                pos = pos.atY(range.tickstride$height().sample(rolls, ctx));
            else if (step instanceof OffsetAccess offset) {
                var horizontal = offset.tickstride$horizontal();
                pos = new BlockPos(
                        pos.getX() + horizontal.sample(rolls),
                        pos.getY() + offset.tickstride$vertical().sample(rolls),
                        pos.getZ() + horizontal.sample(rolls));
            } else pos = new BlockPos(pos.getX() + rolls.nextInt(16), pos.getY(), pos.getZ() + rolls.nextInt(16));
            if (AUDIT) {
                trace.step(step, ctx, in, pos, count);
                modifiers.increment();
            }
            if (count == 0) return false;
            if (count > 1) {
                boolean placed = false;
                for (int k = 0; k < count; k++) placed |= visit(steps, i + 1, feature, ctx, source, trace, pos);
                return placed;
            }
        }
        return feature.place(ctx.getLevel(), ctx.generator(), source, pos);
    }

    public static String result() {
        return "空链 " + direct.sum() + " 次，其他放置 " + chains.sum() + " 组，逐步核对 " + modifiers.sum() + " 次";
    }
}
