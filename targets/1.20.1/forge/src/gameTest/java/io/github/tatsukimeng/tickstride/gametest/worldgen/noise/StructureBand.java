package io.github.tatsukimeng.tickstride.gametest.worldgen.noise;

import io.github.tatsukimeng.tickstride.gametest.mixin.worldgen.cells.BeardAccess;
import net.minecraft.world.level.levelgen.Beardifier;
import net.minecraft.world.level.levelgen.structure.TerrainAdjustment;
import net.minecraft.world.level.levelgen.structure.pools.JigsawJunction;

record StructureBand(int bottom, int top) {
    static final StructureBand EMPTY = new StructureBand(Integer.MAX_VALUE, Integer.MIN_VALUE);
    static final StructureBand ALL = new StructureBand(Integer.MIN_VALUE, Integer.MAX_VALUE);

    static StructureBand collect(BeardAccess source) {
        int bottom = Integer.MAX_VALUE;
        int top = Integer.MIN_VALUE;
        var pieces = source.tickstride$pieces();
        while (pieces.hasNext()) {
            var piece = (Beardifier.Rigid) pieces.next();
            var type = piece.terrainAdjustment();
            if (type == TerrainAdjustment.NONE) continue;
            int ground = piece.box().minY() + piece.groundLevelDelta();
            bottom = Math.min(bottom, ground - 12);
            top = Math.max(
                    top, (type == TerrainAdjustment.BEARD_BOX ? piece.box().maxY() : ground) + 12);
        }
        pieces.back(Integer.MAX_VALUE);
        var junctions = source.tickstride$junctions();
        while (junctions.hasNext()) {
            int y = ((JigsawJunction) junctions.next()).getSourceGroundY();
            bottom = Math.min(bottom, y - 12);
            top = Math.max(top, y + 12);
        }
        junctions.back(Integer.MAX_VALUE);
        return new StructureBand(bottom, top);
    }

    boolean intersects(int y) {
        int start = y & ~7;
        return start < top && start + 8 > bottom;
    }
}
