# 用 Rust 写一个能扛住十万行每秒的日志管道

一台 4 核小机器上，我要把十几台设备推过来的日志聚合、解析、再写进时序库。最初用 Python 写的版本在 8000 行/秒就开始丢数据。换成 Rust 之后稳定在 12 万行/秒，内存常驻 40MB 左右。这篇文章讲我具体做了什么。

## 瓶颈不在语言

先说结论：**Python 那版慢，只有三成是因为解释器和 GIL，七成是因为架构。**

原来的流程是：

```
读一行 → 正则解析 → 建 dict → 写库（同步网络请求）
```

单线程同步写库意味着吞吐量直接等于网络往返的倒数。所以第一件事不是换语言，而是把流程切开。

## 三段流水线 + 有界队列

新的结构是三段，用 `crossbeam` 的 channel 连起来：

```
reader ──► parser ──► writer
       队列        队列
```

关键是**队列必须有界**。无界队列在过载时会把内存吃干净，然后被 OOM killer 干掉——比丢数据糟得多。

```rust
use crossbeam_channel::bounded;

let (raw_tx, raw_rx) = bounded::<Vec<u8>>(8_192);
let (row_tx, row_rx) = bounded::<Row>(8_192);

// 读线程
std::thread::spawn(move || {
    for line in reader.lines() {
        if raw_tx.send(line).is_err() { break; }
    }
});

// 解析线程组
for _ in 0..num_cpus::get() {
    let rx = raw_rx.clone();
    let tx = row_tx.clone();
    std::thread::spawn(move || {
        for line in rx.iter() {
            if let Some(row) = parse(&line) {
                let _ = tx.send(row);   // 队列满时阻塞 = 天然的背压
            }
        }
    });
}
```

用阻塞的 `send` 而不是 `try_send` + `drop`，是为了让上游**自然变慢**。背压是这个系统里最重要的一行设计。

## 别在热路径上做内存分配

原版每行都 `String::from`、`format!`、`Vec::new`。改成「一次分配，反复复用」之后，解析段快了 2.3 倍。

具体的做法是给每个解析线程一个可复用的 `Row` 缓冲：

```rust
#[derive(Default)]
struct Row {
    ts: i64,
    level: u8,
    fields: SmallVec<[(u16, Range<usize>); 16]>,
}

// 复用同一个 row，只清空不释放
row.clear();
parse_into(&mut row, &line, &mut arena);
```

字段的值不复制，只记录在原始 buffer 里的 `Range<usize>`。看完、写完，整块 buffer 一次性回收。**零拷贝不是噱头，它把分配次数从 O(行数 × 字段数) 降到 O(buffer 数)。**

## 时间戳解析是最容易踩的坑

我们有一批设备不发时区，只发本地时间。最初直接 `parse` 成了 UTC，导致跨天的日志排序全错，排查花了整整一天。

现在的约定是：

| 情况 | 处理 |
| --- | --- |
| 带 `Z` 或 `+08:00` | 直接解析，转 UTC |
| 只有本地时间 | 用设备上报的 `tz` 字段补齐 |
| 两者都没有 | 拒绝入库，进异常队列并告警 |

第三条是刻意保守的：**宁可少一条数据，也不要一条时间错误的数据。** 时序数据一旦时间错了，它比不存在更有害。

```rust
fn normalize(ts: &str, tz: Option<&str>) -> Option<i64> {
    if let Ok(dt) = DateTime::parse_from_rfc3339(ts) {
        return Some(dt.timestamp_millis());
    }
    let tz = tz?;                       // 没有时区就放弃
    let naive = NaiveDateTime::parse_from_str(ts, "%Y-%m-%d %H:%M:%S").ok()?;
    Some(tz_apply(naive, tz)?.timestamp_millis())
}
```

## 结果与代价

最终数字（同一台 4C8G 机器，同样的日志）：

| 版本 | 吞吐 | 常驻内存 | P99 延迟 |
| --- | --- | --- | --- |
| Python 同步 | 8k 行/s | 180MB | 1.2s |
| Python + 队列 | 41k 行/s | 260MB | 340ms |
| Rust 三段流水线 | 120k 行/s | 40MB | 18ms |

代价也很真实：

- 开发时间是 Python 版的 3 倍；
- 排查线上问题要读 core dump，而不是改一行 `print`；
- 团队里能看懂这段代码的人从 8 个变成 2 个。

## 所以什么时候该用

我的判断标准很简单：**这段代码是否在「每秒几十万次」的量级上长期运行，且写错了会丢数据？**

如果是，Rust 的编译期保证值得那 3 倍开发时间。如果只是每天跑一次的脚本，Python 会更快地把你送到答案面前——而答案通常不是性能。
