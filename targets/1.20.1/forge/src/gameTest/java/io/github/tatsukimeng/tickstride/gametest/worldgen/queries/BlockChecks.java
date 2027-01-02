package io.github.tatsukimeng.tickstride.gametest.worldgen.queries;

import static net.minecraft.world.level.levelgen.Heightmap.Types.*;

import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.WorldGenRegion;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.chunk.ChunkStatus;
import net.minecraft.world.level.chunk.ImposterProtoChunk;
import net.minecraft.world.level.chunk.ProtoChunk;
import net.minecraft.world.level.material.Fluids;

public final class BlockChecks {
    private BlockChecks() {}

    public static void check(GameTestHelper test) {
        var region = QueryBench.region(test.getLevel());
        var chunk = (ProtoChunk) region.getChunk(-1, -1);
        test.assertTrue(chunk.getPos().equals(region.getCenter()), "中心区块定位错误");
        test.assertTrue(region.getChunk(-1, -1, ChunkStatus.CARVERS, true) == chunk, "找不到已完成雕刻的区块");
        test.assertTrue(region.getChunk(-1, -1, ChunkStatus.FULL, false) == null, "跳过了阶段要求");
        test.assertTrue(region.getChunk(1, 0, ChunkStatus.EMPTY, false) == null, "越界仍返回区块");
        try {
            region.getChunk(1, 0);
            throw new AssertionError("严格查询越界必须抛出异常");
        } catch (RuntimeException ex) {
            test.assertTrue(ex.getMessage().contains("out of bound"), "严格查询异常类型不符");
        }
        var base = new BlockPos(-1, 10, -16);
        test.assertTrue(region.getBlockState(base).is(Blocks.AIR), "空节应返回空气");
        for (int y : new int[] {region.getMinBuildHeight() - 1, region.getMaxBuildHeight()}) {
            var pos = base.atY(y);
            test.assertTrue(
                    region.getBlockState(pos).is(Blocks.VOID_AIR)
                            && region.getFluidState(pos).isEmpty(),
                    "高度越界");
            test.assertTrue(
                    chunk.setBlockState(pos, Blocks.STONE.defaultBlockState(), false)
                            .is(Blocks.VOID_AIR),
                    "越界写入返回错误");
        }
        heights(test, region, chunk, base);
        var adjacent = base.east();
        test.assertTrue(region.setBlock(adjacent, Blocks.CHEST.defaultBlockState(), 2), "写邻区失败");
        var next = region.getChunk(0, -1);
        test.assertTrue(
                region.getBlockState(adjacent).is(Blocks.CHEST)
                        && region.getBlockState(base).is(Blocks.STONE),
                "跨区读取混淆");
        test.assertTrue(next.getBlockEntityNbt(adjacent).getString("id").equals("DUMMY"), "缺失方块实体占位");
        test.assertTrue(region.getBlockEntity(adjacent) != null, "占位未创建实体");
        region.setBlock(adjacent, Blocks.RED_MUSHROOM.defaultBlockState(), 2);
        test.assertTrue(next.getBlockEntity(adjacent) == null && next.getBlockEntityNbt(adjacent) == null, "旧实体未移除");
        test.assertTrue(
                next.getPostProcessing()[next.getSectionIndex(adjacent.getY())].contains(
                        ProtoChunk.packOffsetCoordinates(adjacent)),
                "缺失后处理位置");
        var pos = test.absolutePos(BlockPos.ZERO);
        var actual = test.getLevel().getChunkAt(pos);
        var proxy = new ImposterProtoChunk(actual, false);
        test.assertTrue(
                proxy.getBlockState(pos) == actual.getBlockState(pos)
                        && proxy.setBlockState(pos, Blocks.AIR.defaultBlockState(), false) == null,
                "只读代理改变了访问语义");
        palette(test, region);
        test.succeed();
    }

    private static void heights(GameTestHelper test, WorldGenRegion region, ProtoChunk chunk, BlockPos base) {
        var stone = Blocks.STONE.defaultBlockState();
        int x = base.getX() & 15, z = base.getZ() & 15;
        chunk.setStatus(ChunkStatus.SURFACE);
        test.assertTrue(region.setBlock(base, stone, 2), "生成阶段写入失败");
        test.assertTrue(
                chunk.hasPrimedHeightmap(WORLD_SURFACE_WG) && chunk.hasPrimedHeightmap(OCEAN_FLOOR_WG), "未补齐生成高度图");
        region.setBlock(base.above(), Blocks.WATER.defaultBlockState(), 2);
        test.assertTrue(
                chunk.getHeight(WORLD_SURFACE_WG, x, z) == 11 && chunk.getHeight(OCEAN_FLOOR_WG, x, z) == 10,
                "水面和海床高度错误");
        test.assertTrue(region.getFluidState(base.above()).is(Fluids.WATER), "流体读回错误");
        chunk.setStatus(ChunkStatus.CARVERS);
        chunk.getOrCreateHeightmapUnprimed(WORLD_SURFACE);
        test.assertTrue(region.setBlock(base.above(2), stone, 2), "雕刻阶段写入失败");
        for (var type : ChunkStatus.CARVERS.heightmapsAfter())
            test.assertTrue(chunk.hasPrimedHeightmap(type) && chunk.getHeight(type, x, z) == 12, "缺图补建错误 " + type);
        test.assertTrue(chunk.setBlockState(base.above(2), stone, false) == stone, "同值写入返回错误");
        region.setBlock(base.above(2), Blocks.OAK_LEAVES.defaultBlockState(), 2);
        test.assertTrue(
                chunk.getHeight(MOTION_BLOCKING, x, z) == 12 && chunk.getHeight(MOTION_BLOCKING_NO_LEAVES, x, z) == 11,
                "树叶高度判断错误");
        region.setBlock(base.above(2), Blocks.AIR.defaultBlockState(), 2);
        test.assertTrue(
                chunk.getHeight(OCEAN_FLOOR, x, z) == 10 && chunk.getHeight(WORLD_SURFACE, x, z) == 11, "移除顶层后高度错误");
        test.assertTrue(chunk.getHeight(WORLD_SURFACE_WG, x, z) == 11, "覆盖了旧阶段的高度图");
    }

    private static void palette(GameTestHelper test, WorldGenRegion region) {
        var chunk = region.getChunk(-2, -2);
        var section = chunk.getSection(chunk.getSectionIndex(0));
        test.assertTrue(section.getBlockState(0, 0, 0).is(Blocks.AIR), "单值调色板读取错误");
        for (int i = 1; i <= 257; i++) {
            section.setBlockState(i & 15, i >> 8, i >> 4 & 15, Block.stateById(i));
            if ((i & (i - 1)) == 0 || i == 257) {
                for (int k = 1; k <= i; k++)
                    test.assertTrue(
                            section.getBlockState(k & 15, k >> 8, k >> 4 & 15) == Block.stateById(k), "扩容后状态错误 " + k);
            }
        }
    }
}
