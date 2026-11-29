/* 七宗罪人格测试 · 评分逻辑
 * 1. 累加每个所选选项的维度权重，得到原始分 raw
 * 2. 用每个维度在 40 题中能拿到的最高分 max 做归一化，得到指数 index（0–1），
 *    避免某个维度因出现次数多而“天然占优”
 * 3. 按指数排序；平局依次比较原始分、作为主倾向被选中的次数、固定顺序
 */
(function (root) {
  function computeResult(data, answers) {
    var order = data.ORDER;
    var raw = {}, max = {}, mean = {}, variance = {}, picks = {}, byCat = {};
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

    // z：相对“随便乱选”的期望偏离了多少个标准差，用于公平排序
    var ranking = order.map(function (k) {
      var sd = Math.sqrt(variance[k]) || 1;
      return {
        key: k, raw: raw[k], max: max[k], picks: picks[k],
        index: max[k] ? raw[k] / max[k] : 0,
        z: (raw[k] - mean[k]) / sd
      };
    }).sort(function (a, b) {
      return (b.z - a.z) || (b.raw - a.raw) || (b.picks - a.picks) || (order.indexOf(a.key) - order.indexOf(b.key));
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
      twin: second.raw > 0 && top.z - second.z < 0.05,
      balanced: top.z - last.z < 1.8,
      answered: answers.filter(function (a) { return a != null; }).length
    };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { computeResult: computeResult };
  else root.computeResult = computeResult;
})(typeof window !== "undefined" ? window : this);
