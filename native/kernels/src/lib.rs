#![forbid(unsafe_code)]

/// 统计严格超过阈值的样本，保持输入顺序。
pub fn count_above(samples: &[i64], threshold: i64) -> usize {
    samples.iter().filter(|&&n| n > threshold).count()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn signed_threshold() {
        assert_eq!(count_above(&[], 0), 0);
        let samples = [i64::MIN, -1, 0, 1, i64::MAX];
        assert_eq!(count_above(&samples, -1), 3);
        assert_eq!(count_above(&samples, i64::MAX), 0);
    }
}
