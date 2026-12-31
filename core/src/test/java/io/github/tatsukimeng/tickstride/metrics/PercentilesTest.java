package io.github.tatsukimeng.tickstride.metrics;

import static org.junit.jupiter.api.Assertions.*;

import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;

class PercentilesTest {
    @Test
    void emptyIsNotZero() {
        assertTrue(Percentiles.nearestRank(new long[0], 95).isEmpty());
    }

    @Test
    void usesNearestRankWithoutReorderingInput() {
        long[] samples = LongStream.rangeClosed(1, 101).map(i -> 102 - i).toArray();
        long[] original = samples.clone();
        assertEquals(96, Percentiles.nearestRank(samples, 95).orElseThrow());
        assertEquals(100, Percentiles.nearestRank(samples, 99).orElseThrow());
        assertEquals(101, Percentiles.nearestRank(samples, 100).orElseThrow());
        assertArrayEquals(original, samples);
    }

    @Test
    void rejectsInvalidRanks() {
        assertThrows(IllegalArgumentException.class, () -> Percentiles.nearestRank(new long[0], 0));
        assertThrows(IllegalArgumentException.class, () -> Percentiles.nearestRank(new long[0], 101));
    }
}
