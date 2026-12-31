package io.github.tatsukimeng.tickstride.metrics;

import java.util.Arrays;
import java.util.OptionalLong;

public final class Percentiles {
    private Percentiles() {}

    /** 在样本副本上按最近秩法计算分位数，保留原数组顺序。 */
    public static OptionalLong nearestRank(long[] samples, int percentile) {
        if (percentile < 1 || percentile > 100) {
            throw new IllegalArgumentException("百分位必须在 1 到 100 之间");
        }
        if (samples.length == 0) {
            return OptionalLong.empty();
        }
        long[] sorted = samples.clone();
        Arrays.sort(sorted);
        int index = (int) (((long) percentile * sorted.length - 1) / 100);
        return OptionalLong.of(sorted[index]);
    }
}
