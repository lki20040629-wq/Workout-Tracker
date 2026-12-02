/**
 * workout.js
 * Core Workout logging, editing, deleting, validation, and history management.
 */
(function (global) {
  'use strict';

  const editorState = {
    editingId: null,
    date: global.WTStorage.getTodayStr(),
    bodyParts: ['chest'],
    notes: '',
    items: [], // [{ exerciseId, nameKo, nameZh, nameEn, category, sets: [{ weight, reps }] }]
    historyFilterCat: 'all',
    historySearch: ''
  };

  function resetEditor(customDate) {
    editorState.editingId = null;
    editorState.date = customDate || global.WTStorage.getTodayStr();
    editorState.bodyParts = ['chest'];
    editorState.notes = '';
    editorState.items = [];
  }

  function addExerciseToEditor(exerciseId) {
    const all = global.WTStorage.getExercises();
    const ex = all.find((item) => item.id === exerciseId);
    if (!ex) return;

    if (!editorState.bodyParts.includes(ex.category)) {
      editorState.bodyParts.push(ex.category);
    }

    editorState.items.push({
      exerciseId: ex.id,
      nameKo: ex.nameKo,
      nameZh: ex.nameZh,
      nameEn: ex.nameEn || '',
      category: ex.category,
      sets: [
        { weight: 20, reps: 12 },
        { weight: 20, reps: 10 }
      ]
    });
  }

  function syncInputsFromDOM(container) {
    const dateInput = container.querySelector('#wo-date-input');
    const notesInput = container.querySelector('#wo-notes-input');
    if (dateInput) editorState.date = dateInput.value;
    if (notesInput) editorState.notes = notesInput.value;

    container.querySelectorAll('.wo-exercise-block').forEach((block, exIdx) => {
      if (!editorState.items[exIdx]) return;
      const sets = [];
      block.querySelectorAll('.wo-set-row').forEach((row) => {
        const wRaw = row.querySelector('.set-weight-input').value;
        const rRaw = row.querySelector('.set-reps-input').value;
        sets.push({
          weight: wRaw === '' ? '' : Number(wRaw),
          reps: rRaw === '' ? '' : Number(rRaw)
        });
      });
      editorState.items[exIdx].sets = sets;
    });
  }

  function computeEditorTotalVolume() {
    return editorState.items.reduce((sum, item) => {
      return (
        sum +
        (item.sets || []).reduce((sSum, s) => {
          const w = Number(s.weight);
          const r = Number(s.reps);
          if (Number.isFinite(w) && w >= 0 && Number.isFinite(r) && r > 0) {
            return sSum + w * r;
          }
          return sSum;
        }, 0)
      );
    }, 0);
  }

  function validateEditorWorkout() {
    const { parseYMD } = global.WTStorage;
    if (!editorState.date || !parseYMD(editorState.date)) {
      return { ok: false, message: '올바른 운동 날짜를 선택해 주세요. / 请选择有效的训练日期。' };
    }
    if (editorState.bodyParts.length === 0) {
      return { ok: false, message: '최소 1개 이상의 운동 부위를 선택해 주세요. / 请至少选择一个训练部位。' };
    }
    if (editorState.items.length === 0) {
      return { ok: false, message: '빈 운동 기록은 저장할 수 없습니다. 운동 종목을 추가해 주세요. / 不能保存空训练记录，请至少添加一个训练动作。' };
    }

    for (let i = 0; i < editorState.items.length; i++) {
      const item = editorState.items[i];
      if (!item.sets || item.sets.length === 0) {
        return {
          ok: false,
          message: `[${item.nameKo} / ${item.nameZh}] 최소 1세트가 필요합니다. / 至少需要保留 1 组。`
        };
      }
      for (let j = 0; j < item.sets.length; j++) {
        const s = item.sets[j];
        const w = s.weight === '' ? NaN : Number(s.weight);
        const r = s.reps === '' ? NaN : Number(s.reps);
        if (!Number.isFinite(w) || w < 0) {
          return {
            ok: false,
            message: `[${item.nameKo} / ${item.nameZh}] Set ${j + 1}: 무게는 0 이상의 숫자여야 합니다. / 重量必须为大于或等于 0 的数字。`
          };
        }
        if (!Number.isFinite(r) || r <= 0 || !Number.isInteger(r)) {
          return {
            ok: false,
            message: `[${item.nameKo} / ${item.nameZh}] Set ${j + 1}: 반복 횟수는 1 이상의 정수여야 합니다. / 次数必须为大于或等于 1 的整数。`
          };
        }
      }
    }

    return { ok: true };
  }

  function saveCurrentWorkout(container) {
    syncInputsFromDOM(container);
    const check = validateEditorWorkout();
    if (!check.ok) {
      global.WTApp.showToast(check.message, 'error');
      return;
    }

    const cleanExercises = editorState.items.map((item) => ({
      exerciseId: item.exerciseId,
      nameKo: item.nameKo,
      nameZh: item.nameZh,
      nameEn: item.nameEn || '',
      category: item.category,
      sets: item.sets.map((s) => ({
        weight: Math.round(Number(s.weight) * 100) / 100,
        reps: Math.round(Number(s.reps))
      }))
    }));

    const workouts = global.WTStorage.getWorkouts();
    const now = Date.now();

    if (editorState.editingId) {
      const idx = workouts.findIndex((w) => w.id === editorState.editingId);
      if (idx !== -1) {
        workouts[idx] = {
          ...workouts[idx],
          date: editorState.date,
          bodyParts: [...editorState.bodyParts],
          notes: editorState.notes.trim(),
          exercises: cleanExercises,
          updatedAt: now
        };
      }
      global.WTStorage.saveWorkouts(workouts);
      global.WTApp.showToast('운동 기록이 수정되었습니다! / 训练记录已更新！', 'success');
    } else {
      workouts.unshift({
        id: global.WTStorage.generateId('wo'),
        date: editorState.date,
        bodyParts: [...editorState.bodyParts],
        notes: editorState.notes.trim(),
        exercises: cleanExercises,
        createdAt: now,
        updatedAt: now
      });
      global.WTStorage.saveWorkouts(workouts);
      global.WTApp.showToast('새 운동 기록이 저장되었습니다! / 新训练记录已保存！', 'success');
    }

    resetEditor();
    global.WTApp.refreshSidebarProfile();
    renderWorkoutView(container);
  }

  function loadWorkoutIntoEditor(workoutId) {
    const wo = global.WTStorage.getWorkouts().find((w) => w.id === workoutId);
    if (!wo) return;
    editorState.editingId = wo.id;
    editorState.date = wo.date;
    editorState.bodyParts = Array.isArray(wo.bodyParts) && wo.bodyParts.length ? [...wo.bodyParts] : ['chest'];
    editorState.notes = wo.notes || '';
    editorState.items = JSON.parse(JSON.stringify(wo.exercises || []));
    global.WTApp.navigate('workout');
  }

  function confirmDeleteWorkout(workoutId, onDeleted) {
    const wo = global.WTStorage.getWorkouts().find((w) => w.id === workoutId);
    if (!wo) return;
    const { escapeHtml } = global.WTStorage;

    const bodyHtml = `
      <p class="confirm-text">
        <strong>${escapeHtml(wo.date)}</strong> 운동 기록을 삭제하시겠습니까?<br/>
        <span class="text-muted">삭제 후에는 복구할 수 없으며, 모든 통계에 즉시 반영됩니다.</span>
      </p>
      <p class="confirm-text mt-8">
        确定要删除 <strong>${escapeHtml(wo.date)}</strong> 的训练记录吗？<br/>
        <span class="text-muted">删除后无法恢复，所有统计数据将同步更新。</span>
      </p>
    `;
    const footerHtml = `
      <button type="button" class="btn btn-secondary" id="wo-del-cancel">취소 / 取消</button>
      <button type="button" class="btn btn-danger" id="wo-del-confirm">삭제 / 删除</button>
    `;

    global.WTApp.openModal('운동 기록 삭제 확인 / 确认删除训练记录', bodyHtml, footerHtml);

    document.getElementById('wo-del-cancel').addEventListener('click', () => global.WTApp.closeModal());
    document.getElementById('wo-del-confirm').addEventListener('click', () => {
      const updated = global.WTStorage.getWorkouts().filter((w) => w.id !== workoutId);
      global.WTStorage.saveWorkouts(updated);
      if (editorState.editingId === workoutId) {
        resetEditor();
      }
      global.WTApp.closeModal();
      global.WTApp.showToast('운동 기록이 삭제되었습니다. / 训练记录已删除。', 'success');
      global.WTApp.refreshSidebarProfile();
      if (typeof onDeleted === 'function') {
        onDeleted();
      } else {
        global.WTApp.refreshCurrentView();
      }
    });
  }

  function openWorkoutDetailModal(workoutId) {
    const wo = global.WTStorage.getWorkouts().find((w) => w.id === workoutId);
    if (!wo) return;
    const { escapeHtml } = global.WTStorage;
    const totalVol = global.WTStatistics.calcWorkoutVolume(wo);

    const tags = (wo.bodyParts || [])
      .map((catId) => {
        const cat = global.WTExercises.getCategoryInfo(catId);
        return `<span class="badge badge-category" style="--cat-color:${cat.color}">${escapeHtml(cat.label)}</span>`;
      })
      .join('');

    const itemsHtml = (wo.exercises || [])
      .map((item) => {
        const exVol = global.WTStatistics.calcExerciseVolume(item);
        const setsHtml = (item.sets || [])
          .map(
            (s, i) => `
            <div class="detail-set-pill">
              <span>Set ${i + 1}:</span>
              <strong>${global.WTStatistics.formatNumber(s.weight)} kg × ${s.reps} reps</strong>
              <span class="text-muted">(${global.WTStatistics.formatNumber((Number(s.weight) || 0) * (Number(s.reps) || 0))} kg)</span>
            </div>
          `
          )
          .join('');
        return `
          <div class="detail-ex-block">
            <div class="detail-ex-head">
              <strong>${escapeHtml(item.nameKo)} / ${escapeHtml(item.nameZh)}</strong>
              <span class="pill-accent">${global.WTStatistics.formatNumber(exVol)} kg</span>
            </div>
            <div class="detail-sets-list">${setsHtml}</div>
          </div>
        `;
      })
      .join('');

    const bodyHtml = `
      <div class="detail-modal-wrap">
        <div class="detail-summary-bar">
          <div>
            <div class="detail-date">${escapeHtml(wo.date)}</div>
            <div class="tag-row mt-4">${tags}</div>
          </div>
          <div class="detail-total-box">
            <span class="text-muted">총 볼륨 / 总训练量</span>
            <strong>${global.WTStatistics.formatNumber(totalVol)} kg</strong>
          </div>
        </div>
        ${wo.notes ? `<div class="detail-notes">📝 ${escapeHtml(wo.notes)}</div>` : ''}
        <div class="detail-ex-list">${itemsHtml}</div>
      </div>
    `;

    const footerHtml = `
      <button type="button" class="btn btn-danger-ghost" id="detail-delete-btn">삭제 / 删除</button>
      <button type="button" class="btn btn-secondary" id="detail-close-btn">닫기 / 关闭</button>
      <button type="button" class="btn btn-primary" id="detail-edit-btn">수정 / 编辑</button>
    `;

    global.WTApp.openModal('운동 기록 상세 / 训练记录详情', bodyHtml, footerHtml);

    document.getElementById('detail-close-btn').addEventListener('click', () => global.WTApp.closeModal());
    document.getElementById('detail-edit-btn').addEventListener('click', () => {
      global.WTApp.closeModal();
      loadWorkoutIntoEditor(wo.id);
    });
    document.getElementById('detail-delete-btn').addEventListener('click', () => {
      confirmDeleteWorkout(wo.id);
    });
  }

  function renderWorkoutView(container) {
    const { escapeHtml } = global.WTStorage;
    const { CATEGORIES, getCategoryInfo, formatExerciseDisplay } = global.WTExercises;
    const allExercises = global.WTStorage.getExercises();
    const workouts = global.WTStorage.getWorkouts();

    const bodyPartChipsHtml = Object.values(CATEGORIES)
      .map((cat) => {
        const selected = editorState.bodyParts.includes(cat.id);
        return `<button type="button" class="chip ${selected ? 'active' : ''}" data-wo-part="${cat.id}">${escapeHtml(cat.label)}</button>`;
      })
      .join('');

    // Sort exercise options so exercises matching selected body parts come first
    const sortedExercises = [...allExercises].sort((a, b) => {
      const aMatch = editorState.bodyParts.includes(a.category) ? 0 : 1;
      const bMatch = editorState.bodyParts.includes(b.category) ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.category.localeCompare(b.category);
    });

    const exerciseSelectOptions = sortedExercises
      .map((ex) => {
        const cat = getCategoryInfo(ex.category);
        return `<option value="${escapeHtml(ex.id)}">[${escapeHtml(cat.label)}] ${escapeHtml(formatExerciseDisplay(ex))}${ex.nameEn ? ` (${escapeHtml(ex.nameEn)})` : ''}</option>`;
      })
      .join('');

    const editorItemsHtml =
      editorState.items.length === 0
        ? `
          <div class="editor-empty-box">
            <p>아직 추가된 운동 종목이 없습니다. 위에서 운동 종목을 선택하고 추가해 주세요.<br/>尚未添加训练动作，请在上方选择动作并点击添加。</p>
          </div>
        `
        : editorState.items
            .map((item, exIdx) => {
              const cat = getCategoryInfo(item.category);
              const exVol = global.WTStatistics.calcExerciseVolume(item);
              const setsRowsHtml = (item.sets || [])
                .map((s, sIdx) => {
                  const wNum = Number(s.weight) || 0;
                  const rNum = Number(s.reps) || 0;
                  const setVol = wNum >= 0 && rNum > 0 ? wNum * rNum : 0;
                  return `
                    <div class="wo-set-row" data-set-idx="${sIdx}">
                      <span class="set-badge">Set ${sIdx + 1}</span>
                      <div class="set-input-wrap">
                        <label>무게 (kg) / 重量</label>
                        <input type="number" class="form-control set-weight-input" min="0" step="0.5"
                          value="${s.weight === '' ? '' : escapeHtml(s.weight)}" placeholder="0" />
                      </div>
                      <span class="set-times">×</span>
                      <div class="set-input-wrap">
                        <label>반복 횟수 / 次数</label>
                        <input type="number" class="form-control set-reps-input" min="1" step="1"
                          value="${s.reps === '' ? '' : escapeHtml(s.reps)}" placeholder="10" />
                      </div>
                      <div class="set-vol-preview">
                        <span>볼륨 / 训练量</span>
                        <strong class="set-vol-val">${global.WTStatistics.formatNumber(setVol)} kg</strong>
                      </div>
                      <button type="button" class="btn btn-sm btn-danger-ghost remove-set-btn" data-ex-idx="${exIdx}" data-set-idx="${sIdx}" title="세트 삭제 / 删除组">
                        삭제 / 删除
                      </button>
                    </div>
                  `;
                })
                .join('');

              return `
                <div class="wo-exercise-block" data-ex-idx="${exIdx}">
                  <div class="wo-ex-header">
                    <div class="wo-ex-title">
                      <span class="badge badge-category" style="--cat-color:${cat.color}">${escapeHtml(cat.label)}</span>
                      <h4>${escapeHtml(item.nameKo)} / ${escapeHtml(item.nameZh)}</h4>
                    </div>
                    <div class="wo-ex-actions">
                      <span class="pill-accent ex-vol-badge">${global.WTStatistics.formatNumber(exVol)} kg</span>
                      <button type="button" class="btn btn-sm btn-secondary add-set-btn" data-ex-idx="${exIdx}">+ 세트 추가 / + 添加组</button>
                      <button type="button" class="btn btn-sm btn-danger-ghost remove-ex-btn" data-ex-idx="${exIdx}">종목 제거 / 移除</button>
                    </div>
                  </div>
                  <div class="wo-sets-list">
                    ${setsRowsHtml}
                  </div>
                </div>
              `;
            })
            .join('');

    // Filter history
    const filteredHistory = workouts.filter((wo) => {
      if (editorState.historyFilterCat !== 'all') {
        const hasPart = (wo.bodyParts || []).includes(editorState.historyFilterCat);
        const hasExCat = (wo.exercises || []).some((e) => e.category === editorState.historyFilterCat);
        if (!hasPart && !hasExCat) return false;
      }
      const q = editorState.historySearch.trim().toLowerCase();
      if (q) {
        const text = `${wo.date} ${wo.notes || ''} ${(wo.exercises || []).map((e) => `${e.nameKo} ${e.nameZh} ${e.nameEn || ''}`).join(' ')}`.toLowerCase();
        return text.includes(q);
      }
      return true;
    });

    const historyHtml =
      filteredHistory.length === 0
        ? `
          <div class="empty-state card">
            <div class="empty-icon">📋</div>
            <h3>저장된 운동 기록이 없습니다 / 暂无训练记录</h3>
            <p>왼쪽 또는 상단의 입력 폼에서 오늘의 운동을 기록해 보세요.<br/>请在训练表单中添加动作并保存您的训练记录。</p>
          </div>
        `
        : `<div class="history-list">
            ${filteredHistory
              .map((wo) => {
                const vol = global.WTStatistics.calcWorkoutVolume(wo);
                const tags = (wo.bodyParts || [])
                  .map((catId) => {
                    const cat = getCategoryInfo(catId);
                    return `<span class="badge badge-category" style="--cat-color:${cat.color}">${escapeHtml(cat.label)}</span>`;
                  })
                  .join('');
                const exSummary = (wo.exercises || [])
                  .map(
                    (item) => `
                    <div class="hist-ex-line">
                      <span class="hist-ex-name">${escapeHtml(item.nameKo)} / ${escapeHtml(item.nameZh)}</span>
                      <span class="hist-ex-sets">
                        ${(item.sets || []).map((s, idx) => `Set ${idx + 1}: ${s.weight}kg×${s.reps}`).join(' · ')}
                      </span>
                    </div>
                  `
                  )
                  .join('');

                return `
                  <article class="card history-card ${editorState.editingId === wo.id ? 'is-editing' : ''}">
                    <div class="history-card-top">
                      <div>
                        <div class="history-date">${escapeHtml(wo.date)}</div>
                        <div class="tag-row mt-4">${tags}</div>
                      </div>
                      <div class="history-vol-box">
                        <span class="text-muted">총 볼륨 / 总训练量</span>
                        <strong>${global.WTStatistics.formatNumber(vol)} kg</strong>
                      </div>
                    </div>
                    <div class="history-ex-summary">${exSummary}</div>
                    ${wo.notes ? `<div class="history-notes">📝 ${escapeHtml(wo.notes)}</div>` : ''}
                    <div class="history-card-footer">
                      <button type="button" class="btn btn-sm btn-ghost" data-wo-detail="${escapeHtml(wo.id)}">상세 보기 / 详情</button>
                      <div class="card-actions">
                        <button type="button" class="btn btn-sm btn-secondary" data-wo-edit="${escapeHtml(wo.id)}">수정 / 编辑</button>
                        <button type="button" class="btn btn-sm btn-danger-ghost" data-wo-del="${escapeHtml(wo.id)}">삭제 / 删除</button>
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>`;

    const historyFilterChips = [
      `<button type="button" class="chip ${editorState.historyFilterCat === 'all' ? 'active' : ''}" data-hist-cat="all">전체 / 全部</button>`,
      ...Object.values(CATEGORIES).map(
        (cat) =>
          `<button type="button" class="chip ${editorState.historyFilterCat === cat.id ? 'active' : ''}" data-hist-cat="${cat.id}">${escapeHtml(cat.label)}</button>`
      )
    ].join('');

    const totalEditorVol = computeEditorTotalVolume();

    container.innerHTML = `
      <div class="workout-layout">
        <!-- Left / Top: Workout Form -->
        <section class="card workout-editor-card">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">
                ${editorState.editingId ? '운동 기록 수정 / 编辑训练记录' : '새 운동 기록 작성 / 新建训练记录'}
              </h2>
              <p class="panel-sub">날짜, 부위, 종목과 세트(무게 × 횟수)를 입력하세요 / 请选择日期、部位并录入动作组数</p>
            </div>
            <div class="total-vol-pill">
              <span>예상 총 볼륨 / 预计总训练量</span>
              <strong id="editor-total-volume">${global.WTStatistics.formatNumber(totalEditorVol)} kg</strong>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label" for="wo-date-input">운동 날짜 / 训练日期 <span class="req">*</span></label>
              <input id="wo-date-input" type="date" class="form-control" value="${escapeHtml(editorState.date)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="wo-notes-input">운동 메모 / 训练备注</label>
              <input id="wo-notes-input" type="text" class="form-control" maxlength="160"
                value="${escapeHtml(editorState.notes)}"
                placeholder="컨디션, 주의사항 등을 기록하세요 / 记录状态或训练心得..." />
            </div>
          </div>

          <div class="form-group mt-12">
            <label class="form-label">운동 부위 선택 (복수 선택 가능) / 选择训练部位（可多选） <span class="req">*</span></label>
            <div class="chip-group" id="wo-bodypart-chips">
              ${bodyPartChipsHtml}
            </div>
          </div>

          <div class="add-exercise-bar mt-16">
            <select id="wo-exercise-picker" class="form-control" aria-label="운동 종목 선택 / 选择训练动作">
              ${exerciseSelectOptions}
            </select>
            <button type="button" class="btn btn-secondary" id="wo-add-exercise-btn">+ 종목 추가 / + 添加动作</button>
          </div>

          <div class="wo-exercises-container mt-16">
            ${editorItemsHtml}
          </div>

          <div class="editor-footer-actions mt-16">
            ${
              editorState.editingId
                ? `<button type="button" class="btn btn-secondary" id="wo-cancel-edit-btn">수정 취소 / 取消编辑</button>`
                : `<button type="button" class="btn btn-ghost" id="wo-clear-btn">초기화 / 清空表单</button>`
            }
            <button type="button" class="btn btn-primary" id="wo-save-btn">
              ${editorState.editingId ? '수정 저장 / 保存修改' : '운동 저장 / 保存训练'}
            </button>
          </div>
        </section>

        <!-- Right / Bottom: Workout History -->
        <section class="workout-history-panel">
          <div class="card toolbar-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">운동 히스토리 / 训练历史记录 (${workouts.length})</h2>
                <p class="panel-sub">저장된 훈련 세션을 검색, 수정 또는 삭제할 수 있습니다 / 搜索、编辑或删除已保存的训练记录</p>
              </div>
            </div>
            <div class="toolbar-controls mt-8">
              <div class="search-box">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35" stroke-linecap="round"/>
                </svg>
                <input id="wo-history-search" type="search" class="search-input"
                  value="${escapeHtml(editorState.historySearch)}"
                  placeholder="날짜, 종목명, 메모 검색 / 搜索日期、动作或备注..." />
              </div>
              <div class="chip-group" id="wo-history-chips">
                ${historyFilterChips}
              </div>
            </div>
          </div>

          ${historyHtml}
        </section>
      </div>
    `;

    // Bind body part toggle
    container.querySelectorAll('#wo-bodypart-chips .chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncInputsFromDOM(container);
        const part = btn.dataset.woPart;
        if (editorState.bodyParts.includes(part)) {
          editorState.bodyParts = editorState.bodyParts.filter((p) => p !== part);
        } else {
          editorState.bodyParts.push(part);
        }
        renderWorkoutView(container);
      });
    });

    // Add exercise to editor
    document.getElementById('wo-add-exercise-btn').addEventListener('click', () => {
      syncInputsFromDOM(container);
      const picker = document.getElementById('wo-exercise-picker');
      if (picker && picker.value) {
        addExerciseToEditor(picker.value);
        renderWorkoutView(container);
      }
    });

    // Live volume update on input
    container.querySelectorAll('.set-weight-input, .set-reps-input').forEach((inp) => {
      inp.addEventListener('input', () => {
        syncInputsFromDOM(container);
        const row = inp.closest('.wo-set-row');
        const block = inp.closest('.wo-exercise-block');
        if (row && block) {
          const exIdx = Number(block.dataset.exIdx);
          const sIdx = Number(row.dataset.setIdx);
          const s = editorState.items[exIdx] && editorState.items[exIdx].sets[sIdx];
          if (s) {
            const w = Number(s.weight);
            const r = Number(s.reps);
            const setVol = Number.isFinite(w) && w >= 0 && Number.isFinite(r) && r > 0 ? w * r : 0;
            row.querySelector('.set-vol-val').textContent = `${global.WTStatistics.formatNumber(setVol)} kg`;
            const exVol = global.WTStatistics.calcExerciseVolume(editorState.items[exIdx]);
            block.querySelector('.ex-vol-badge').textContent = `${global.WTStatistics.formatNumber(exVol)} kg`;
          }
        }
        const totalEl = document.getElementById('editor-total-volume');
        if (totalEl) totalEl.textContent = `${global.WTStatistics.formatNumber(computeEditorTotalVolume())} kg`;
      });
    });

    // Add set
    container.querySelectorAll('.add-set-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncInputsFromDOM(container);
        const exIdx = Number(btn.dataset.exIdx);
        const item = editorState.items[exIdx];
        if (item) {
          const lastSet = item.sets[item.sets.length - 1] || { weight: 20, reps: 10 };
          item.sets.push({ weight: lastSet.weight, reps: lastSet.reps });
          renderWorkoutView(container);
        }
      });
    });

    // Remove set
    container.querySelectorAll('.remove-set-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncInputsFromDOM(container);
        const exIdx = Number(btn.dataset.exIdx);
        const setIdx = Number(btn.dataset.setIdx);
        const item = editorState.items[exIdx];
        if (item) {
          if (item.sets.length <= 1) {
            global.WTApp.showToast('최소 1세트는 유지해야 합니다. 종목 자체를 제거하려면 "종목 제거"를 누르세요. / 至少保留 1 组；如需删除动作请点击“移除”。', 'error');
            return;
          }
          item.sets.splice(setIdx, 1);
          renderWorkoutView(container);
        }
      });
    });

    // Remove exercise
    container.querySelectorAll('.remove-ex-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncInputsFromDOM(container);
        const exIdx = Number(btn.dataset.exIdx);
        editorState.items.splice(exIdx, 1);
        renderWorkoutView(container);
      });
    });

    // Save / Clear / Cancel
    document.getElementById('wo-save-btn').addEventListener('click', () => saveCurrentWorkout(container));

    const cancelEditBtn = document.getElementById('wo-cancel-edit-btn');
    if (cancelEditBtn) {
      cancelEditBtn.addEventListener('click', () => {
        resetEditor();
        renderWorkoutView(container);
      });
    }

    const clearBtn = document.getElementById('wo-clear-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        resetEditor();
        renderWorkoutView(container);
      });
    }

    // History search & filters
    const histSearch = document.getElementById('wo-history-search');
    histSearch.addEventListener('input', (e) => {
      syncInputsFromDOM(container);
      editorState.historySearch = e.target.value;
      const pos = e.target.selectionStart;
      renderWorkoutView(container);
      const next = document.getElementById('wo-history-search');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });

    container.querySelectorAll('#wo-history-chips .chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncInputsFromDOM(container);
        editorState.historyFilterCat = btn.dataset.histCat;
        renderWorkoutView(container);
      });
    });

    // History card actions
    container.querySelectorAll('[data-wo-detail]').forEach((btn) => {
      btn.addEventListener('click', () => openWorkoutDetailModal(btn.dataset.woDetail));
    });
    container.querySelectorAll('[data-wo-edit]').forEach((btn) => {
      btn.addEventListener('click', () => loadWorkoutIntoEditor(btn.dataset.woEdit));
    });
    container.querySelectorAll('[data-wo-del]').forEach((btn) => {
      btn.addEventListener('click', () => confirmDeleteWorkout(btn.dataset.woDel, () => renderWorkoutView(container)));
    });
  }

  function startWorkoutWithDate(dateStr) {
    resetEditor(dateStr);
    global.WTApp.navigate('workout');
  }

  function startWorkoutWithExercise(exerciseId) {
    resetEditor();
    addExerciseToEditor(exerciseId);
    global.WTApp.navigate('workout');
  }

  global.WTWorkout = {
    renderWorkoutView,
    openWorkoutDetailModal,
    loadWorkoutIntoEditor,
    confirmDeleteWorkout,
    startWorkoutWithDate,
    startWorkoutWithExercise
  };
})(window);
