package io.github.tatsukimeng.tickstride.gametest.worldgen.features;

import java.util.concurrent.atomic.LongAdder;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;

public final class TagAudit {
    public static final boolean ENABLED = Boolean.getBoolean("tickstride.audit");
    private static final LongAdder tests = new LongAdder();
    private static final LongAdder misses = new LongAdder();

    private TagAudit() {}

    public static void miss() {
        misses.increment();
    }

    public static void check(BlockState state, TagKey<Block> tag, boolean member) {
        if (state.is(tag) != member) throw new IllegalStateException("标签匹配不同 " + state + " " + tag);
        tests.increment();
    }

    public static String result() {
        if (tests.sum() == 0) throw new IllegalStateException("没有命中标签匹配");
        return "逐次核对标签 " + tests.sum() + " 次，命中 " + (tests.sum() - misses.sum()) + " 次";
    }
}
