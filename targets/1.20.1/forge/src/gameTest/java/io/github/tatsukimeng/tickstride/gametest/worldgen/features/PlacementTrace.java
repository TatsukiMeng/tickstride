package io.github.tatsukimeng.tickstride.gametest.worldgen.features;

import it.unimi.dsi.fastutil.ints.IntArrayList;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.atomic.LongAdder;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.levelgen.LegacyRandomSource;
import net.minecraft.world.level.levelgen.WorldgenRandom;
import net.minecraft.world.level.levelgen.placement.PlacementContext;
import net.minecraft.world.level.levelgen.placement.PlacementModifier;

public final class PlacementTrace extends LegacyRandomSource {
    private static final LongAdder calls = new LongAdder(), positions = new LongAdder(), draws = new LongAdder();
    private final WorldgenRandom source;
    private final IntArrayList tape = new IntArrayList(12);
    private int read = -1;

    PlacementTrace(WorldgenRandom source) {
        super(0);
        this.source = source;
    }

    @Override
    public int next(int bits) {
        if (read >= 0) {
            if (tape.getInt(read++) != bits) throw new IllegalStateException("放置请求的随机位数不同");
            return tape.getInt(read++);
        }
        int value = source.next(bits);
        tape.add(bits);
        tape.add(value);
        return value;
    }

    void count(PlacementModifier first, PlacementContext ctx, BlockPos origin, int count) {
        read = 0;
        if (first.getPositions(ctx, this, origin).count() != count) throw new IllegalStateException("放置数量不同 " + origin);
        finish();
        calls.increment();
    }

    void position(List<PlacementModifier> steps, PlacementContext ctx, BlockPos origin, BlockPos pos, boolean allowed) {
        read = 0;
        BlockPos offset =
                steps.get(1).getPositions(ctx, this, origin).findFirst().orElseThrow();
        BlockPos actual =
                steps.get(2).getPositions(ctx, this, offset).findFirst().orElse(null);
        boolean place = actual != null
                && steps.get(3).getPositions(ctx, this, actual).findFirst().isPresent();
        if (!Objects.equals(pos, actual) || allowed != place)
            throw new IllegalStateException("放置候选不同 " + pos + " / " + actual + " 允许 " + allowed + " / " + place);
        finish();
        positions.increment();
    }

    private void finish() {
        if (read != tape.size()) throw new IllegalStateException("放置抽取次数不同");
        draws.add(read / 2);
        tape.clear();
        read = -1;
    }

    public static String result() {
        return "核对放置 " + calls.sum() + " 组，候选 " + positions.sum() + " 个，随机抽取 " + draws.sum() + " 次";
    }
}
