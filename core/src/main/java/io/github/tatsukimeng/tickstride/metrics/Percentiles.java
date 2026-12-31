package io.github.tatsukimeng.tickstride.metrics;

import java.util.Arrays;
import java.util.OptionalLong;

public final class Percentiles {
    private Percentiles() {}

    /** Nearest rank on a snapshot. Leaves the caller's sample order intact. */
    public static OptionalLong nearestRank(long[] samples, int percentile) {
        if (percentile < 1 || percentile > 100) {
            throw new IllegalArgumentException("percentile must be in [1, 100]");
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
