use jni::{
    EnvUnowned,
    errors::{Result, ThrowRuntimeExAndDefault},
    objects::{JClass, JLongArray},
    sys::{jint, jlong},
};
use tickstride_kernels::count_above;

// 对应 BatchCounter.countAboveV1(long[], long)。JNI 数组长度和计数均不超过 jint 上限。
#[unsafe(no_mangle)]
pub extern "system" fn Java_io_github_tatsukimeng_tickstride_bridge_BatchCounter_countAboveV1<
    'a,
>(
    mut caller: EnvUnowned<'a>,
    _class: JClass<'a>,
    values: JLongArray<'a>,
    threshold: jlong,
) -> jint {
    caller
        .with_env(|env| -> Result<jint> {
            let len = values.len(env)?;
            let mut count = 0;
            let mut buffer = [0; 512];
            for offset in (0..len).step_by(buffer.len()) {
                let size = buffer.len().min(len - offset);
                let batch = &mut buffer[..size];
                values.get_region(env, offset as jint, batch)?;
                count += count_above(batch, threshold);
            }
            Ok(count as jint)
        })
        .resolve::<ThrowRuntimeExAndDefault>()
}
