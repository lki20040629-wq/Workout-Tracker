/**
 * statistics.js
 * Workout metrics, Epley 1RM estimation, SVG charts, Dashboard & Progress views.
 */
(function (global) {
  'use strict';

  const progressState = {
    selectedExerciseKey: ''
  };

  function calcExerciseVolume(exItem) {
    return (exItem.sets || []).reduce((sum, s) => {
      const w = Number(s.weight) || 0;
      const r = Number(s.reps) || 0;
      return sum + w * r;
    }, 0);
  }

  function calcWorkoutVolume(workout) {
    return (workout.exercises || []).reduce((sum, ex) => sum + calcExerciseVolume(ex), 0);
  }

  function formatNumber(num) {
    const rounded = Math.round((Number(num) || 0) * 10) / 10;
    return rounded.toLocaleString('en-US');
  }

  /**
   * Epley Formula: Estimated 1RM = Weight * (1 + Reps / 30)
   * Note: Strictly an estimate, clearly labeled in UI.
   */
  function estimate1RM(weight, reps) {
    const w = Number(weight) || 0;
    const r = Number(reps) || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return Math.round(w * 10) / 10;
    return Math.round(w * (1 + r / 30) * 10) / 10;
  }

  function resolveExerciseMeta(item, exerciseMap) {
    const ex = item.exerciseId ? exerciseMap[item.exerciseId] : null;
    return {
      key: item.exerciseId || `${item.nameKo || ''}__${item.nameZh || ''}`,
      nameKo: (ex && ex.nameKo) || item.nameKo || item.nameEn || '알 수 없는 종목',
      nameZh: (ex && ex.nameZh) || item.nameZh || item.nameEn || '未知动作',
      nameEn: (ex && ex.nameEn) || item.nameEn || '',
      category: (ex && ex.category) || item.category || 'chest'
    };
  }

  function getExerciseMap() {
    const map = {};
    global.WTStorage.getExercises().forEach((ex) => {
      map[ex.id] = ex;
    });
    return map;
  }

  function getThisWeekStats(workouts) {
    const { formatDateYMD, getMondayOfWeek } = global.WTStorage;
    const today = new Date();
    const monday = getMondayOfWeek(today);
    const dayNames = [
      '월 / 周一',
      '화 / 周二',
      '수 / 周三',
      '목 / 周四',
      '금 / 周五',
      '토 / 周六',
      '일 / 周日'
    ];

    const daily = [];
    const dateIndex = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const dateStr = formatDateYMD(d);
      const bucket = { dateStr, label: dayNames[i], shortLabel: dayNames[i].split(' / ')[0], volume: 0, count: 0 };
      daily.push(bucket);
      dateIndex[dateStr] = bucket;
    }

    let workoutCount = 0;
    let totalVolume = 0;

    workouts.forEach((wo) => {
      const bucket = dateIndex[wo.date];
      if (bucket) {
        const vol = calcWorkoutVolume(wo);
        bucket.volume += vol;
        bucket.count += 1;
        workoutCount += 1;
        totalVolume += vol;
      }
    });

    return { workoutCount, totalVolume, daily };
  }

  function getWeeklySeries(workouts, numWeeks) {
    const countWeeks = numWeeks || 8;
    const { formatDateYMD, getMondayOfWeek, parseYMD } = global.WTStorage;
    const currentMonday = getMondayOfWeek(new Date());

    const buckets = [];
    const bucketMap = {};

    for (let i = countWeeks - 1; i >= 0; i--) {
      const start = new Date(currentMonday.getFullYear(), currentMonday.getMonth(), currentMonday.getDate() - i * 7);
      const key = formatDateYMD(start);
      const label = `${String(start.getMonth() + 1).padStart(2, '0')}/${String(start.getDate()).padStart(2, '0')}`;
      const b = { weekStart: key, label, workoutCount: 0, totalVolume: 0 };
      buckets.push(b);
      bucketMap[key] = b;
    }

    workouts.forEach((wo) => {
      const d = parseYMD(wo.date);
      if (!d) return;
      const monKey = formatDateYMD(getMondayOfWeek(d));
      if (bucketMap[monKey]) {
        bucketMap[monKey].workoutCount += 1;
        bucketMap[monKey].totalVolume += calcWorkoutVolume(wo);
      }
    });

    return buckets;
  }

  function getMuscleGroupDistribution(workouts) {
    const exerciseMap = getExerciseMap();
    const { CATEGORIES } = global.WTExercises;
    const totals = {};
    Object.keys(CATEGORIES).forEach((catId) => {
      totals[catId] = { id: catId, label: CATEGORIES[catId].label, color: CATEGORIES[catId].color, volume: 0, sets: 0 };
    });

    workouts.forEach((wo) => {
      (wo.exercises || []).forEach((item) => {
        const meta = resolveExerciseMeta(item, exerciseMap);
        const catId = totals[meta.category] ? meta.category : 'chest';
        totals[catId].volume += calcExerciseVolume(item);
        totals[catId].sets += (item.sets || []).length;
      });
    });

    const list = Object.values(totals).filter((item) => item.sets > 0 || item.volume > 0);
    list.sort((a, b) => b.volume - a.volume || b.sets - a.sets);
    return list;
  }

  function getPersonalRecords(workouts) {
    const exerciseMap = getExerciseMap();
    const records = {};

    workouts.forEach((wo) => {
      (wo.exercises || []).forEach((item) => {
        const meta = resolveExerciseMeta(item, exerciseMap);
        if (!records[meta.key]) {
          records[meta.key] = {
            key: meta.key,
            nameKo: meta.nameKo,
            nameZh: meta.nameZh,
            category: meta.category,
            maxWeight: 0,
            maxWeightReps: 0,
            maxWeightDate: '',
            bestEst1RM: 0,
            bestEst1RMWeight: 0,
            bestEst1RMReps: 0,
            bestEst1RMDate: '',
            totalSets: 0
          };
        }
        const rec = records[meta.key];
        (item.sets || []).forEach((s) => {
          const w = Number(s.weight) || 0;
          const r = Number(s.reps) || 0;
          rec.totalSets += 1;
          if (w > rec.maxWeight || (w === rec.maxWeight && r > rec.maxWeightReps)) {
            rec.maxWeight = w;
            rec.maxWeightReps = r;
            rec.maxWeightDate = wo.date;
          }
          const e1rm = estimate1RM(w, r);
          if (e1rm > rec.bestEst1RM) {
            rec.bestEst1RM = e1rm;
            rec.bestEst1RMWeight = w;
            rec.bestEst1RMReps = r;
            rec.bestEst1RMDate = wo.date;
          }
        });
      });
    });

    return Object.values(records)
      .filter((r) => r.maxWeight > 0)
      .sort((a, b) => b.bestEst1RM - a.bestEst1RM);
  }

  function getPerformedExerciseOptions(workouts) {
    const exerciseMap = getExerciseMap();
    const seen = {};
    workouts.forEach((wo) => {
      (wo.exercises || []).forEach((item) => {
        const meta = resolveExerciseMeta(item, exerciseMap);
        if (!seen[meta.key]) {
          seen[meta.key] = {
            key: meta.key,
            label: `${meta.nameKo} / ${meta.nameZh}`
          };
        }
      });
    });
    return Object.values(seen);
  }

  function getExerciseProgression(workouts, exerciseKey) {
    const exerciseMap = getExerciseMap();
    const chronological = [...workouts].sort((a, b) => a.date.localeCompare(b.date));
    const points = [];

    chronological.forEach((wo) => {
      let maxW = -1;
      let max1RM = -1;
      let vol = 0;
      let matched = false;

      (wo.exercises || []).forEach((item) => {
        const meta = resolveExerciseMeta(item, exerciseMap);
        if (meta.key === exerciseKey) {
          matched = true;
          (item.sets || []).forEach((s) => {
            const w = Number(s.weight) || 0;
            const r = Number(s.reps) || 0;
            vol += w * r;
            if (w > maxW) maxW = w;
            const e1 = estimate1RM(w, r);
            if (e1 > max1RM) max1RM = e1;
          });
        }
      });

      if (matched) {
        points.push({
          date: wo.date,
          label: wo.date.slice(5),
          maxWeight: Math.max(0, maxW),
          est1RM: Math.max(0, max1RM),
          volume: vol
        });
      }
    });

    return points;
  }

  function getRecentExercises(workouts, limit) {
    const exerciseMap = getExerciseMap();
    const list = [];
    const seen = new Set();

    for (let i = 0; i < workouts.length; i++) {
      const wo = workouts[i];
      for (let j = 0; j < (wo.exercises || []).length; j++) {
        const item = wo.exercises[j];
        const meta = resolveExerciseMeta(item, exerciseMap);
        if (!seen.has(meta.key)) {
          seen.add(meta.key);
          let topWeight = 0;
          let topReps = 0;
          (item.sets || []).forEach((s) => {
            const w = Number(s.weight) || 0;
            const r = Number(s.reps) || 0;
            if (w > topWeight || (w === topWeight && r > topReps)) {
              topWeight = w;
              topReps = r;
            }
          });
          list.push({
            ...meta,
            date: wo.date,
            setsCount: (item.sets || []).length,
            topWeight,
            topReps,
            volume: calcExerciseVolume(item)
          });
          if (list.length >= (limit || 6)) return list;
        }
      }
    }
    return list;
  }

  /* ==================== SVG Chart Renderers ==================== */

  function renderBarChartSVG(items, valueKey, options) {
    const { escapeHtml } = global.WTStorage;
    const opts = Object.assign({ color: '#B6FF00', unit: 'kg', height: 220 }, options || {});
    const width = 560;
    const height = opts.height;
    const padL = 46;
    const padR = 16;
    const padT = 28;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const maxVal = Math.max(1, ...items.map((d) => Number(d[valueKey]) || 0));
    const slotW = plotW / Math.max(1, items.length);
    const barW = Math.min(36, Math.max(12, slotW * 0.52));

    const gridLines = [0, 0.5, 1]
      .map((ratio) => {
        const y = padT + plotH * (1 - ratio);
        const val = Math.round(maxVal * ratio);
        return `
          <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3 3" />
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#8B949E" font-size="11">${val}</text>
        `;
      })
      .join('');

    const bars = items
      .map((item, idx) => {
        const val = Number(item[valueKey]) || 0;
        const barH = maxVal > 0 ? (val / maxVal) * plotH : 0;
        const x = padL + idx * slotW + (slotW - barW) / 2;
        const y = padT + plotH - barH;
        const cx = x + barW / 2;
        return `
          <g class="svg-bar-group">
            <rect x="${x}" y="${padT}" width="${barW}" height="${plotH}" rx="6" fill="rgba(255,255,255,0.03)" />
            <rect x="${x}" y="${y}" width="${barW}" height="${Math.max(val > 0 ? 4 : 0, barH)}" rx="6" fill="${opts.color}" opacity="0.92">
              <title>${escapeHtml(item.label)}: ${formatNumber(val)} ${escapeHtml(opts.unit)}</title>
            </rect>
            ${
              val > 0
                ? `<text x="${cx}" y="${Math.max(14, y - 6)}" text-anchor="middle" fill="#E6EDF3" font-size="10.5" font-weight="600">${formatNumber(val)}</text>`
                : ''
            }
            <text x="${cx}" y="${height - 10}" text-anchor="middle" fill="#9BA3AE" font-size="11">${escapeHtml(item.shortLabel || item.label)}</text>
          </g>
        `;
      })
      .join('');

    return `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Bar Chart">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  function renderLineChartSVG(points, seriesConfig, options) {
    const { escapeHtml } = global.WTStorage;
    const opts = Object.assign({ height: 240, unit: 'kg', minZero: true }, options || {});
    const width = 620;
    const height = opts.height;
    const padL = 50;
    const padR = 22;
    const padT = 28;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    if (!points || points.length === 0) {
      return '';
    }

    let allVals = [];
    seriesConfig.forEach((s) => {
      points.forEach((p) => allVals.push(Number(p[s.key]) || 0));
    });

    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const minVal = opts.minZero ? 0 : Math.floor(Math.max(0, rawMin - (rawMax - rawMin || 4) * 0.25));
    const maxVal = Math.max(minVal + 1, Math.ceil(rawMax + (rawMax - minVal || 10) * 0.12));
    const range = maxVal - minVal || 1;

    const getX = (idx) => (points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW);
    const getY = (val) => padT + plotH - ((val - minVal) / range) * plotH;

    const gridLines = [0, 0.5, 1]
      .map((ratio) => {
        const y = padT + plotH * (1 - ratio);
        const val = Math.round((minVal + range * ratio) * 10) / 10;
        return `
          <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3 3" />
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#8B949E" font-size="11">${val}</text>
        `;
      })
      .join('');

    const step = Math.max(1, Math.ceil(points.length / 7));
    const xLabels = points
      .map((p, idx) => {
        if (idx % step !== 0 && idx !== points.length - 1) return '';
        return `<text x="${getX(idx)}" y="${height - 10}" text-anchor="middle" fill="#9BA3AE" font-size="11">${escapeHtml(p.label)}</text>`;
      })
      .join('');

    const seriesSvg = seriesConfig
      .map((s) => {
        const coords = points.map((p, idx) => ({
          x: getX(idx),
          y: getY(Number(p[s.key]) || 0),
          val: Number(p[s.key]) || 0,
          label: p.date || p.label
        }));

        const polyPts = coords.map((c) => `${c.x},${c.y}`).join(' ');
        const areaPath =
          s.area && coords.length > 1
            ? `<polygon points="${coords[0].x},${padT + plotH} ${polyPts} ${coords[coords.length - 1].x},${padT + plotH}" fill="${s.color}" opacity="0.12" />`
            : '';

        const lineSvg =
          coords.length > 1
            ? `<polyline fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" ${s.dashed ? 'stroke-dasharray="6 4"' : ''} points="${polyPts}" />`
            : '';

        const dots = coords
          .map(
            (c) => `
            <g>
              <circle cx="${c.x}" cy="${c.y}" r="4.5" fill="#13161B" stroke="${s.color}" stroke-width="2.5">
                <title>${escapeHtml(s.label)} (${escapeHtml(c.label)}): ${formatNumber(c.val)} ${escapeHtml(opts.unit)}</title>
              </circle>
              ${
                points.length <= 10
                  ? `<text x="${c.x}" y="${Math.max(13, c.y - 9)}" text-anchor="middle" fill="${s.color}" font-size="10.5" font-weight="600">${formatNumber(c.val)}</text>`
                  : ''
              }
            </g>
          `
          )
          .join('');

        return areaPath + lineSvg + dots;
      })
      .join('');

    return `
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Line Chart">
        ${gridLines}
        ${xLabels}
        ${seriesSvg}
      </svg>
    `;
  }

  function renderDistributionChart(distList) {
    const { escapeHtml } = global.WTStorage;
    if (!distList || distList.length === 0) {
      return `<div class="mini-empty">데이터가 없습니다 / 暂无数据</div>`;
    }
    const totalVol = distList.reduce((s, d) => s + d.volume, 0);
    const totalSets = distList.reduce((s, d) => s + d.sets, 0);
    const useSets = totalVol === 0;
    const baseTotal = useSets ? totalSets : totalVol;

    const r = 56;
    const cx = 75;
    const cy = 75;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const segments = distList
      .map((d) => {
        const val = useSets ? d.sets : d.volume;
        const frac = baseTotal > 0 ? val / baseTotal : 0;
        const dash = frac * circumference;
        const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${d.color}" stroke-width="18"
          stroke-dasharray="${dash} ${circumference - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})">
          <title>${escapeHtml(d.label)}: ${Math.round(frac * 100)}%</title>
        </circle>`;
        offset += dash;
        return seg;
      })
      .join('');

    const legend = distList
      .map((d) => {
        const val = useSets ? d.sets : d.volume;
        const pct = baseTotal > 0 ? Math.round((val / baseTotal) * 100) : 0;
        return `
          <div class="dist-row">
            <div class="dist-row-head">
              <span class="dist-dot" style="background:${d.color}"></span>
              <span class="dist-label">${escapeHtml(d.label)}</span>
              <span class="dist-pct">${pct}%</span>
            </div>
            <div class="dist-bar-track">
              <div class="dist-bar-fill" style="width:${pct}%; background:${d.color}"></div>
            </div>
            <div class="dist-meta">${formatNumber(d.volume)} kg · ${d.sets} 세트 / 组</div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="dist-layout">
        <div class="donut-wrap">
          <svg viewBox="0 0 150 150" class="donut-svg" role="img" aria-label="Muscle Group Distribution">
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="18"/>
            ${segments}
            <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="#F0F6FC" font-size="14" font-weight="700">${distList.length}</text>
            <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="#8B949E" font-size="10">부위 / 部位</text>
          </svg>
        </div>
        <div class="dist-legend">${legend}</div>
      </div>
    `;
  }

  /* ==================== Dashboard View ==================== */

  function renderDashboardView(container) {
    const { escapeHtml } = global.WTStorage;
    const workouts = global.WTStorage.getWorkouts();
    const totalWorkouts = workouts.length;
    const thisWeek = getThisWeekStats(workouts);
    const totalVolume = workouts.reduce((sum, wo) => sum + calcWorkoutVolume(wo), 0);
    const prs = getPersonalRecords(workouts);
    const dist = getMuscleGroupDistribution(workouts);
    const recentWorkouts = workouts.slice(0, 5);
    const recentExercises = getRecentExercises(workouts, 6);
    const topPr = prs[0];

    const emptyBanner =
      totalWorkouts === 0
        ? `
          <section class="card empty-hero">
            <div class="empty-hero-content">
              <div class="empty-badge">START TRAINING / 开始训练</div>
              <h2>아직 운동 기록이 없습니다 / 暂无训练记录</h2>
              <p>
                첫 번째 운동 세션을 기록하고 볼륨, 최고 기록(PR), 부위별 통계를 자동으로 추적해 보세요.<br/>
                记录您的第一次训练，系统将自动统计训练量、个人最佳成绩 (PR) 与部位分布图表。
              </p>
              <div class="empty-actions">
                <button type="button" class="btn btn-primary" id="dash-start-btn">+ 첫 운동 기록하기 / + 记录首次训练</button>
                <button type="button" class="btn btn-secondary" id="dash-sample-btn">샘플 데이터 불러오기 / 加载示例数据</button>
              </div>
            </div>
          </section>
        `
        : '';

    const recentWorkoutsHtml =
      recentWorkouts.length === 0
        ? `<div class="mini-empty">최근 운동 기록이 없습니다 / 暂无最近训练记录</div>`
        : `<div class="recent-list">
            ${recentWorkouts
              .map((wo) => {
                const vol = calcWorkoutVolume(wo);
                const totalSets = (wo.exercises || []).reduce((s, e) => s + (e.sets || []).length, 0);
                const tags = (wo.bodyParts || [])
                  .map((catId) => {
                    const cat = global.WTExercises.getCategoryInfo(catId);
                    return `<span class="badge badge-category" style="--cat-color:${cat.color}">${escapeHtml(cat.label)}</span>`;
                  })
                  .join('');
                return `
                  <div class="recent-item" data-view-wo="${escapeHtml(wo.id)}">
                    <div class="recent-item-main">
                      <div class="recent-date">${escapeHtml(wo.date)}</div>
                      <div class="tag-row">${tags || '<span class="badge">전신 / 全身</span>'}</div>
                      ${wo.notes ? `<div class="recent-note">${escapeHtml(wo.notes)}</div>` : ''}
                    </div>
                    <div class="recent-item-stats">
                      <div class="stat-strong">${formatNumber(vol)} kg</div>
                      <div class="stat-sub">${(wo.exercises || []).length} 종목 / 动作 · ${totalSets} 세트 / 组</div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>`;

    const recentExHtml =
      recentExercises.length === 0
        ? `<div class="mini-empty">최근 수행한 운동이 없습니다 / 暂无最近训练动作</div>`
        : `<div class="recent-ex-grid">
            ${recentExercises
              .map((item) => {
                const cat = global.WTExercises.getCategoryInfo(item.category);
                return `
                  <div class="recent-ex-card">
                    <div class="recent-ex-top">
                      <span class="badge badge-category" style="--cat-color:${cat.color}">${escapeHtml(cat.label)}</span>
                      <span class="recent-ex-date">${escapeHtml(item.date)}</span>
                    </div>
                    <div class="recent-ex-name">${escapeHtml(item.nameKo)} / ${escapeHtml(item.nameZh)}</div>
                    <div class="recent-ex-meta">
                      최고 세트 / 最高组: <strong>${formatNumber(item.topWeight)} kg × ${item.topReps} 회 / 次</strong>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>`;

    container.innerHTML = `
      <div class="view-stack">
        <!-- 4 KPI Cards -->
        <section class="kpi-grid">
          <article class="card kpi-card">
            <div class="kpi-label">총 운동 횟수 / 累计训练次数</div>
            <div class="kpi-value">${totalWorkouts} <span class="kpi-unit">회 / 次</span></div>
            <div class="kpi-foot">전체 누적 세션 / 历史总训练次数</div>
          </article>

          <article class="card kpi-card">
            <div class="kpi-label">이번 주 운동 / 本周训练次数</div>
            <div class="kpi-value accent">${thisWeek.workoutCount} <span class="kpi-unit">회 / 次</span></div>
            <div class="kpi-foot">이번 주 볼륨 / 本周训练量: ${formatNumber(thisWeek.totalVolume)} kg</div>
          </article>

          <article class="card kpi-card">
            <div class="kpi-label">총 운동 볼륨 / 总训练量</div>
            <div class="kpi-value">${formatNumber(totalVolume)} <span class="kpi-unit">kg</span></div>
            <div class="kpi-foot">무게 × 반복 횟수 합계 / 重量 × 次数总和</div>
          </article>

          <article class="card kpi-card">
            <div class="kpi-label">개인 최고 기록 / 个人最佳成绩 (PR)</div>
            <div class="kpi-value">${prs.length} <span class="kpi-unit">종목 / 项</span></div>
            <div class="kpi-foot">
              ${
                topPr
                  ? `${escapeHtml(topPr.nameKo)} / ${escapeHtml(topPr.nameZh)}: ${formatNumber(topPr.maxWeight)} kg`
                  : '기록 대기 중 / 暂无最高重量记录'
              }
            </div>
          </article>
        </section>

        ${emptyBanner}

        <!-- Charts Row -->
        <section class="dashboard-grid-2">
          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">이번 주 운동 통계 / 本周训练统计</h2>
                <p class="panel-sub">요일별 총 볼륨 (kg) / 每日总训练量 (kg)</p>
              </div>
              <span class="pill-accent">${thisWeek.workoutCount} 회 / 次</span>
            </div>
            <div class="chart-container">
              ${renderBarChartSVG(thisWeek.daily, 'volume', { color: '#B6FF00', unit: 'kg', height: 220 })}
            </div>
          </article>

          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">운동 부위 분포 / 训练部位分布</h2>
                <p class="panel-sub">누적 볼륨 및 세트 비중 / 累计训练量与组数占比</p>
              </div>
            </div>
            ${renderDistributionChart(dist)}
          </article>
        </section>

        <!-- Recent Workouts & Recent Exercises -->
        <section class="dashboard-grid-2">
          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">최근 운동 기록 / 最近训练记录</h2>
                <p class="panel-sub">클릭하여 상세 보기 또는 수정 / 点击查看详情或编辑</p>
              </div>
              <button type="button" class="btn btn-sm btn-secondary" id="dash-to-workout-btn">전체 보기 / 查看全部</button>
            </div>
            ${recentWorkoutsHtml}
          </article>

          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">최근 운동 종목 / 最近训练动作</h2>
                <p class="panel-sub">최근 수행한 종목별 최고 세트 / 最近执行的动作最高组</p>
              </div>
              <button type="button" class="btn btn-sm btn-secondary" id="dash-to-exercises-btn">종목 보기 / 查看动作</button>
            </div>
            ${recentExHtml}
          </article>
        </section>
      </div>
    `;

    const startBtn = document.getElementById('dash-start-btn');
    if (startBtn) startBtn.addEventListener('click', () => global.WTApp.navigate('workout'));

    const sampleBtn = document.getElementById('dash-sample-btn');
    if (sampleBtn) {
      sampleBtn.addEventListener('click', () => {
        global.WTStorage.loadSampleData();
        global.WTApp.showToast('샘플 훈련 데이터가 로드되었습니다! / 已加载示例训练数据！', 'success');
        global.WTApp.refreshSidebarProfile();
        global.WTApp.refreshCurrentView();
      });
    }

    document.getElementById('dash-to-workout-btn').addEventListener('click', () => global.WTApp.navigate('workout'));
    document.getElementById('dash-to-exercises-btn').addEventListener('click', () => global.WTApp.navigate('exercises'));

    container.querySelectorAll('[data-view-wo]').forEach((el) => {
      el.addEventListener('click', () => {
        global.WTWorkout.openWorkoutDetailModal(el.dataset.viewWo);
      });
    });
  }

  /* ==================== Progress View ==================== */

  function renderProgressView(container) {
    const { escapeHtml } = global.WTStorage;
    const workouts = global.WTStorage.getWorkouts();
    const bwHistory = global.WTStorage.getBodyWeightHistory();

    if (workouts.length === 0 && bwHistory.length === 0) {
      container.innerHTML = `
        <div class="empty-state card">
          <div class="empty-icon">📈</div>
          <h3>분석할 운동 데이터가 없습니다 / 暂无可用于分析的训练数据</h3>
          <p>운동 기록이나 체중을 먼저 저장하면 주간 변화와 PR을 분석해 드립니다.<br/>请先记录训练或体重数据，即可查看每周趋势与个人最佳成绩 (PR)。</p>
          <button type="button" class="btn btn-primary" id="progress-go-workout">운동 기록하러 가기 / 前往记录训练</button>
        </div>
      `;
      document.getElementById('progress-go-workout').addEventListener('click', () => global.WTApp.navigate('workout'));
      return;
    }

    const weeklySeries = getWeeklySeries(workouts, 8);
    const dist = getMuscleGroupDistribution(workouts);
    const prs = getPersonalRecords(workouts);
    const performedOpts = getPerformedExerciseOptions(workouts);

    if (performedOpts.length > 0 && !performedOpts.some((o) => o.key === progressState.selectedExerciseKey)) {
      progressState.selectedExerciseKey = performedOpts[0].key;
    }

    const selectedPoints = progressState.selectedExerciseKey
      ? getExerciseProgression(workouts, progressState.selectedExerciseKey)
      : [];

    const bwPoints = bwHistory.map((item) => ({
      date: item.date,
      label: item.date.slice(5),
      weight: Number(item.weight)
    }));

    const prRowsHtml =
      prs.length === 0
        ? `<div class="mini-empty">무게 기록이 있는 PR 데이터가 없습니다 / 暂无含重量数据的 PR 记录</div>`
        : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>운동 종목 / 训练动作</th>
                  <th>부위 / 部位</th>
                  <th>최대 훈련 무게 / 最大训练重量</th>
                  <th>추정 1RM (Epley 공식 참고치) / 估算 1RM (仅供参考)</th>
                </tr>
              </thead>
              <tbody>
                ${prs
                  .map((pr) => {
                    const cat = global.WTExercises.getCategoryInfo(pr.category);
                    return `
                      <tr>
                        <td><strong>${escapeHtml(pr.nameKo)} / ${escapeHtml(pr.nameZh)}</strong></td>
                        <td><span class="badge badge-category" style="--cat-color:${cat.color}">${escapeHtml(cat.label)}</span></td>
                        <td>
                          <span class="pr-val">${formatNumber(pr.maxWeight)} kg</span>
                          <span class="pr-sub">(${pr.maxWeightReps} 회 / 次 · ${escapeHtml(pr.maxWeightDate)})</span>
                        </td>
                        <td>
                          <span class="pr-val est">${formatNumber(pr.bestEst1RM)} kg</span>
                          <span class="pr-sub">(${formatNumber(pr.bestEst1RMWeight)} kg × ${pr.bestEst1RMReps} 회 · ${escapeHtml(pr.bestEst1RMDate)})</span>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        `;

    container.innerHTML = `
      <div class="view-stack">
        <!-- Row 1: Weekly Volume & Weekly Frequency -->
        <section class="dashboard-grid-2">
          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">주간 운동 볼륨 추이 / 每周训练量变化曲线</h2>
                <p class="panel-sub">최근 8주간 총 볼륨 (kg) / 近8周总训练量 (kg)</p>
              </div>
            </div>
            <div class="chart-container">
              ${
                workouts.length > 0
                  ? renderLineChartSVG(
                      weeklySeries,
                      [{ key: 'totalVolume', label: '볼륨 / 训练量', color: '#B6FF00', area: true }],
                      { unit: 'kg', height: 220 }
                    )
                  : '<div class="mini-empty">운동 기록이 없습니다 / 暂无训练记录</div>'
              }
            </div>
          </article>

          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">주간 운동 횟수 / 每周训练次数统计</h2>
                <p class="panel-sub">최근 8주간 세션 횟수 / 近8周训练频次</p>
              </div>
            </div>
            <div class="chart-container">
              ${
                workouts.length > 0
                  ? renderBarChartSVG(weeklySeries, 'workoutCount', { color: '#00E676', unit: '회 / 次', height: 220 })
                  : '<div class="mini-empty">운동 기록이 없습니다 / 暂无训练记录</div>'
              }
            </div>
          </article>
        </section>

        <!-- Row 2: Exercise Progression & Muscle Distribution -->
        <section class="dashboard-grid-2">
          <article class="card panel-card">
            <div class="panel-header wrap-header">
              <div>
                <h2 class="panel-title">종목별 무게 변화 / 动作重量变化曲线</h2>
                <p class="panel-sub">실선: 최대 사용 무게 / 점선: Epley 추정 1RM (참고치) · 实线：最大训练重量 / 虚线：Epley估算1RM</p>
              </div>
              ${
                performedOpts.length > 0
                  ? `<select id="progress-exercise-select" class="form-control compact-select">
                      ${performedOpts
                        .map(
                          (opt) =>
                            `<option value="${escapeHtml(opt.key)}" ${opt.key === progressState.selectedExerciseKey ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`
                        )
                        .join('')}
                    </select>`
                  : ''
              }
            </div>
            <div class="chart-legend-row">
              <span class="legend-chip"><i style="background:#B6FF00"></i> 최대 무게 / 最大训练重量</span>
              <span class="legend-chip"><i style="background:#38BDF8"></i> 추정 1RM (참고용) / 估算 1RM (仅供参考)</span>
            </div>
            <div class="chart-container">
              ${
                selectedPoints.length > 0
                  ? renderLineChartSVG(
                      selectedPoints,
                      [
                        { key: 'maxWeight', label: '최대 무게 / 最大重量', color: '#B6FF00', area: true },
                        { key: 'est1RM', label: '추정 1RM / 估算 1RM', color: '#38BDF8', dashed: true }
                      ],
                      { unit: 'kg', height: 230 }
                    )
                  : '<div class="mini-empty">선택한 종목의 기록이 없습니다 / 暂无该动作的训练记录</div>'
              }
            </div>
          </article>

          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">부위별 볼륨 분포 / 各部位训练量分布</h2>
                <p class="panel-sub">전체 기간 부위별 훈련 비중 / 全周期各部位训练占比</p>
              </div>
            </div>
            ${renderDistributionChart(dist)}
          </article>
        </section>

        <!-- Row 3: Personal Records & Body Weight Trend -->
        <section class="dashboard-grid-2">
          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">개인 최고 기록 (PR) / 个人最佳记录 (PR)</h2>
                <p class="panel-sub">Epley 공식: Weight × (1 + Reps / 30) 기반 추정치이며 실제 측정 1RM과 다를 수 있습니다 / 基于 Epley 公式估算，仅供参考，非实际极限测试值</p>
              </div>
            </div>
            ${prRowsHtml}
          </article>

          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">체중 변화 추이 / 体重变化曲线</h2>
                <p class="panel-sub">개인 설정에서 체중을 기록하면 변화가 표시됩니다 / 在个人设置中记录体重后可查看变化</p>
              </div>
              <button type="button" class="btn btn-sm btn-secondary" id="progress-to-profile">체중 기록 / 记录体重</button>
            </div>
            <div class="chart-container">
              ${
                bwPoints.length > 0
                  ? renderLineChartSVG(
                      bwPoints,
                      [{ key: 'weight', label: '체중 / 体重', color: '#A78BFA', area: true }],
                      { unit: 'kg', height: 220, minZero: false }
                    )
                  : '<div class="mini-empty">체중 기록이 없습니다. 개인 설정에서 체중을 추가해 보세요. / 暂无体重记录，请在个人设置中添加体重记录。</div>'
              }
            </div>
          </article>
        </section>
      </div>
    `;

    const exSelect = document.getElementById('progress-exercise-select');
    if (exSelect) {
      exSelect.addEventListener('change', (e) => {
        progressState.selectedExerciseKey = e.target.value;
        renderProgressView(container);
      });
    }

    document.getElementById('progress-to-profile').addEventListener('click', () => global.WTApp.navigate('profile'));
  }

  global.WTStatistics = {
    calcExerciseVolume,
    calcWorkoutVolume,
    formatNumber,
    estimate1RM,
    getThisWeekStats,
    getPersonalRecords,
    renderDashboardView,
    renderProgressView
  };
})(window);
