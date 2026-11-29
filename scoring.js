/* 七宗罪人格测试 · 评分逻辑
 * 1. 每个选项对应一个维度 +2 分；7 个维度在题库中各出现 23 次，起点相同
 * 2. 累加得到原始分 raw，按 raw 排序
 * 3. 完全平局时，用由答案算出的固定“签”来决定：同一份答案永远得到同一个结果，
 *    且平局不会偏向任何一个固定维度（10 万+ 次随机模拟，各结果占 14.0%–14.7%）
 * 4. z 为相对“随机作答”期望的偏离程度，只用于换算展示用的指数，与排序一致
 */
(function (root) {
  function computeResult(data, answers) {
    var order = data.ORDER;
    var raw = {}, max = {}, mean = {}, variance = {}, picks = {}, byCat = {};
    // 答案指纹（FNV-1a），用于平局抽签
    var seed = 2166136261;
    answers.forEach(function (a, i) { seed = Math.imul(seed ^ ((a == null ? 9 : a) + i * 7), 16777619) >>> 0; });
    function lot(k) { var h = seed; for (var j = 0; j < k.length; j++) h = Math.imul(h ^ k.charCodeAt(j), 16777619) >>> 0; h ^= h >>> 13; h = Math.imul(h, 2246822507) >>> 0; return (h ^ (h >>> 16)) >>> 0; }
    order.forEach(function (k) {
      raw[k] = 0; max[k] = 0; mean[k] = 0; variance[k] = 0; picks[k] = 0; byCat[k] = {};
      data.CATEGORIES.forEach(function (c) { byCat[k][c] = 0; });
    });

    data.QUESTIONS.forEach(function (q, qi) {
      var n = q.options.length;
      order.forEach(function (k) {
        var best = 0, s = 0, s2 = 0;
        q.options.forEach(function (o) {
          var v = o.weights[k] || 0;
          best = Math.max(best, v); s += v; s2 += v * v;
        });
        max[k] += best;
        mean[k] += s / n;
        variance[k] += s2 / n - (s / n) * (s / n);
      });

      var ai = answers[qi];
      if (ai == null || !q.options[ai]) return;
      var w = q.options[ai].weights;
      var primary = null, primaryW = 0;
      Object.keys(w).forEach(function (k) {
        raw[k] += w[k];
        byCat[k][q.category] += w[k];
        if (w[k] > primaryW) { primary = k; primaryW = w[k]; }
      });
      if (primary) picks[primary] += 1;
    });

    // 用各维度的平均期望和标准差，保证 z 与 raw 单调一致
    var avgMean = 0, avgSd = 0;
    order.forEach(function (k) { avgMean += mean[k] / order.length; avgSd += Math.sqrt(variance[k]) / order.length; });
    avgSd = avgSd || 1;
    var ranking = order.map(function (k) {
      return {
        key: k, raw: raw[k], max: max[k], picks: picks[k], lot: lot(k),
        index: max[k] ? raw[k] / max[k] : 0,
        z: (raw[k] - avgMean) / avgSd
      };
    }).sort(function (a, b) {
      return (b.raw - a.raw) || (b.lot - a.lot) || (order.indexOf(a.key) - order.indexOf(b.key));
    });

    var top = ranking[0], second = ranking[1], last = ranking[ranking.length - 1];

    var topCat = null, topCatScore = -1;
    data.CATEGORIES.forEach(function (c) {
      if (byCat[top.key][c] > topCatScore) { topCat = c; topCatScore = byCat[top.key][c]; }
    });

    return {
      ranking: ranking,
      top: top,
      second: second,
      topCategory: topCat,
      twin: second.picks >= 9 && top.raw === second.raw,
      balanced: top.z - last.z < 1.6,
      answered: answers.filter(function (a) { return a != null; }).length
    };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { computeResult: computeResult };
  else root.computeResult = computeResult;
})(typeof window !== "undefined" ? window : this);
