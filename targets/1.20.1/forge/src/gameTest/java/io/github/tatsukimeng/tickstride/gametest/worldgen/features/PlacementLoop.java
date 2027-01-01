package io.github.tatsukimeng.tickstride.gametest.worldgen.features;

import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement.CountAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement.FilterAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement.HeightAccess;
import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.placement.HeightmapAccess;
import io.github.tatsukimeng.tickstride.gametest.worldgen.GenerationPath;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.levelgen.WorldgenRandom;
import net.minecraft.world.level.levelgen.placement.BiomeFilter;
import net.minecraft.world.level.levelgen.placement.CountPlacement;
import net.minecraft.world.level.levelgen.placement.HeightRangePlacement;
import net.minecraft.world.level.levelgen.placement.HeightmapPlacement;
import net.minecraft.world.level.levelgen.placement.InSquarePlacement;
import net.minecraft.world.level.levelgen.placement.PlacedFeature;
import net.minecraft.world.level.levelgen.placement.PlacementContext;
import net.minecraft.world.level.levelgen.placement.PlacementModifier;
import net.minecraft.world.level.levelgen.placement.RarityFilter;

public final class PlacementLoop {
    private static final boolean AUDIT = Boolean.getBoolean("tickstride.audit");

    private PlacementLoop() {}

    public static boolean supports(List<PlacementModifier> steps) {
        return steps.size() == 4
                && steps.get(1) == InSquarePlacement.spread()
                && steps.get(3) == BiomeFilter.biome()
                && (steps.get(0).getClass() == CountPlacement.class
                        || steps.get(0).getClass() == RarityFilter.class)
                && (steps.get(2).getClass() == HeightRangePlacement.class
                        || steps.get(2).getClass() == HeightmapPlacement.class);
    }

    public static boolean place(PlacedFeature feature, PlacementContext ctx, WorldgenRandom random, BlockPos origin) {
        GenerationPath.PLACEMENT.mark();
        var steps = feature.placement();
        var configured = feature.feature().value();
        var trace = AUDIT ? new PlacementTrace(random) : null;
        RandomSource rolls = AUDIT ? trace : random;
        int count = steps.get(0) instanceof CountAccess first
                ? first.tickstride$count(rolls, origin)
                : ((FilterAccess) steps.get(0)).tickstride$shouldPlace(ctx, rolls, origin) ? 1 : 0;
        if (AUDIT) trace.count(steps.get(0), ctx, origin, count);
        boolean any = false;
        var height = steps.get(2);
        var filter = (FilterAccess) steps.get(3);
        for (int i = 0; i < count; i++) {
            int x = origin.getX() + rolls.nextInt(16);
            int z = origin.getZ() + rolls.nextInt(16);
            BlockPos pos;
            if (height instanceof HeightAccess range) {
                pos = new BlockPos(x, range.tickstride$height().sample(rolls, ctx), z);
            } else {
                int y = ctx.getHeight(((HeightmapAccess) height).tickstride$heightmap(), x, z);
                pos = y > ctx.getMinBuildHeight() ? new BlockPos(x, y, z) : null;
            }
            boolean allowed = pos != null && filter.tickstride$shouldPlace(ctx, rolls, pos);
            if (AUDIT) trace.position(steps, ctx, origin, pos, allowed);
            // 本次配置特征也会消耗同一个随机源，下一次偏移必须等它返回。
            if (allowed) any |= configured.place(ctx.getLevel(), ctx.generator(), random, pos);
        }
        return any;
    }
}
