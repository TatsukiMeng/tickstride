package io.github.tatsukimeng.tickstride.bench;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class BlockDifferencesTest {
    @Test
    void onlyMatchesTheSamePositionAcrossBaselines() {
        var diff = new BlockDifferences(new int[] {0, 1, 2, 3, 4}, new int[] {0, 7, 8, 9, 10});
        assertEquals(4, diff.total());
        diff.observe(new int[] {7, 1, 8, 3, 5});
        assertEquals(1, diff.next(0));
        assertEquals(3, diff.next(2));
        diff.observe(new int[] {7, 7, 2, 3, 4});
        assertEquals(4, diff.total());
        assertEquals(3, diff.next(0));
        assertFalse(diff.variable(3));
        assertEquals(4, diff.next(4));
        assertTrue(diff.variable(4));
        assertEquals(-1, diff.next(5));
    }

    @Test
    void ignoresUnchangedPositionsIncludingWhenARepeatDiffers() {
        int[] a = {1, 2, 3};
        var diff = new BlockDifferences(a, a);
        diff.observe(new int[] {5, 2, 1});
        assertEquals(0, diff.total());
        assertEquals(-1, diff.next(0));
    }
}
