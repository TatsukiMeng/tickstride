package io.github.tatsukimeng.tickstride.bench;

import java.util.BitSet;

/** 对齐同一区块的状态数组，保留尚未在相同坐标复现的候选状态。 */
public final class BlockDifferences {
    private final int[] primary, candidate;
    private final BitSet pending = new BitSet();
    private final BitSet variable = new BitSet();
    private final int total;

    public BlockDifferences(int[] primary, int[] candidate) {
        this.primary = primary;
        this.candidate = candidate;
        for (int i = 0; i < primary.length; i++) {
            if (primary[i] != candidate[i]) pending.set(i);
        }
        total = pending.cardinality();
    }

    public void observe(int[] baseline) {
        for (int i = next(0); i >= 0; i = next(i + 1)) {
            if (baseline[i] == candidate[i]) pending.clear(i);
            else if (baseline[i] != primary[i]) variable.set(i);
        }
    }

    public int total() {
        return total;
    }

    public int next(int from) {
        return pending.nextSetBit(from);
    }

    public boolean variable(int index) {
        return variable.get(index);
    }
}
