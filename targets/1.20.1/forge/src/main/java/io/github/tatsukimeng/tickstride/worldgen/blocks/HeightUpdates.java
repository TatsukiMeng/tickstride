package io.github.tatsukimeng.tickstride.worldgen.blocks;

import static net.minecraft.world.level.levelgen.Heightmap.Types.*;

import java.util.EnumSet;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.Heightmap.Types;

public final class HeightUpdates {
    private static final EnumSet<Types> TERRAIN = EnumSet.of(WORLD_SURFACE_WG, OCEAN_FLOOR_WG);
    private static final EnumSet<Types> FEATURES =
            EnumSet.of(WORLD_SURFACE, OCEAN_FLOOR, MOTION_BLOCKING, MOTION_BLOCKING_NO_LEAVES);
    private static final EnumSet<Types> DONE = EnumSet.noneOf(Types.class);

    private HeightUpdates() {}

    // 先取齐全部高度图，缺图时保留原版一次补齐再更新的顺序。
    public static EnumSet<Types> apply(
            EnumSet<Types> types, Map<Types, Heightmap> maps, BlockPos pos, BlockState state) {
        int x = pos.getX() & 15, y = pos.getY(), z = pos.getZ() & 15;
        if (types.equals(FEATURES)) {
            var ground = maps.get(WORLD_SURFACE);
            var floor = maps.get(OCEAN_FLOOR);
            var motion = maps.get(MOTION_BLOCKING);
            var noLeaves = maps.get(MOTION_BLOCKING_NO_LEAVES);
            if (ground == null || floor == null || motion == null || noLeaves == null) return types;
            ground.update(x, y, z, state);
            floor.update(x, y, z, state);
            motion.update(x, y, z, state);
            noLeaves.update(x, y, z, state);
            return DONE;
        }
        if (types.equals(TERRAIN)) {
            var ground = maps.get(WORLD_SURFACE_WG);
            var floor = maps.get(OCEAN_FLOOR_WG);
            if (ground == null || floor == null) return types;
            ground.update(x, y, z, state);
            floor.update(x, y, z, state);
            return DONE;
        }
        return types;
    }
}
