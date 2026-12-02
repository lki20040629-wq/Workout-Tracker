/**
 * exercises.js
 * Exercise library management: categories, search, filter, custom CRUD.
 */
(function (global) {
  'use strict';

  const CATEGORIES = {
    chest: { id: 'chest', label: '가슴 / 胸部', shortKo: '가슴', shortZh: '胸部', color: '#B6FF00' },
    back: { id: 'back', label: '등 / 背部', shortKo: '등', shortZh: '背部', color: '#00E676' },
    shoulders: { id: 'shoulders', label: '어깨 / 肩部', shortKo: '어깨', shortZh: '肩部', color: '#38BDF8' },
    legs: { id: 'legs', label: '하체 / 腿部', shortKo: '하체', shortZh: '腿部', color: '#A78BFA' },
    arms: { id: 'arms', label: '팔 / 手臂', shortKo: '팔', shortZh: '手臂', color: '#FB923C' },
    abs: { id: 'abs', label: '복근 / 腹部', shortKo: '복근', shortZh: '腹部', color: '#F472B6' }
  };

  const state = {
    selectedCategory: 'all',
    searchQuery: ''
  };

  function getCategoryInfo(categoryId) {
    return CATEGORIES[categoryId] || { id: categoryId, label: '기타 / 其他', color: '#94A3B8' };
  }

  function formatExerciseDisplay(ex) {
    if (!ex) return '알 수 없는 종목 / 未知动作';
    const ko = ex.nameKo || ex.nameEn || ex.nameZh || '';
    const zh = ex.nameZh || ex.nameEn || ex.nameKo || '';
    if (ko === zh) return ko;
    return `${ko} / ${zh}`;
  }

  function getExerciseUsageMap() {
    const workouts = global.WTStorage.getWorkouts();
    const map = {};
    workouts.forEach((wo) => {
      const seenInWorkout = new Set();
      (wo.exercises || []).forEach((item) => {
        if (item.exerciseId && !seenInWorkout.has(item.exerciseId)) {
          map[item.exerciseId] = (map[item.exerciseId] || 0) + 1;
          seenInWorkout.add(item.exerciseId);
        }
      });
    });
    return map;
  }

  function getFilteredExercises() {
    const all = global.WTStorage.getExercises();
    const q = state.searchQuery.trim().toLowerCase();
    return all.filter((ex) => {
      if (state.selectedCategory !== 'all' && ex.category !== state.selectedCategory) {
        return false;
      }
      if (q) {
        const hay = `${ex.nameKo || ''} ${ex.nameZh || ''} ${ex.nameEn || ''} ${ex.notes || ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }

  function openExerciseModal(editingExercise) {
    const isEdit = Boolean(editingExercise);
    const { escapeHtml } = global.WTStorage;

    const categoryOptions = Object.values(CATEGORIES)
      .map(
        (cat) =>
          `<option value="${cat.id}" ${editingExercise && editingExercise.category === cat.id ? 'selected' : ''}>${escapeHtml(cat.label)}</option>`
      )
      .join('');

    const bodyHtml = `
      <form id="exercise-modal-form" class="form-stack" novalidate>
        <div class="form-group">
          <label class="form-label" for="ex-category-input">운동 부위 / 训练部位 <span class="req">*</span></label>
          <select id="ex-category-input" class="form-control" required>
            ${categoryOptions}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="ex-ko-input">한국어 이름 / 韩语名称 <span class="req">*</span></label>
          <input id="ex-ko-input" class="form-control" type="text" maxlength="60"
            value="${escapeHtml(editingExercise ? editingExercise.nameKo : '')}"
            placeholder="예: 케이블 크로스오버 / 例如：绳索夹胸 (韩语名)" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="ex-zh-input">중국어 이름 / 中文名称 <span class="req">*</span></label>
          <input id="ex-zh-input" class="form-control" type="text" maxlength="60"
            value="${escapeHtml(editingExercise ? editingExercise.nameZh : '')}"
            placeholder="예: 绳索夹胸 / 例如：绳索夹胸 (中文名)" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="ex-en-input">영문 이름 (선택) / 英文名称（选填）</label>
          <input id="ex-en-input" class="form-control" type="text" maxlength="60"
            value="${escapeHtml(editingExercise ? editingExercise.nameEn || '' : '')}"
            placeholder="예: Cable Crossover / 例如：Cable Crossover" />
        </div>
        <div class="form-group">
          <label class="form-label" for="ex-notes-input">설명 / 动作说明</label>
          <textarea id="ex-notes-input" class="form-control" rows="2" maxlength="140"
            placeholder="운동 팁이나 기구 정보를 입력하세요 / 请输入动作要点或器械说明">${escapeHtml(editingExercise ? editingExercise.notes || '' : '')}</textarea>
        </div>
      </form>
    `;

    const footerHtml = `
      <button type="button" class="btn btn-secondary" id="ex-modal-cancel">취소 / 取消</button>
      <button type="button" class="btn btn-primary" id="ex-modal-save">${isEdit ? '수정 저장 / 保存修改' : '추가 / 添加'}</button>
    `;

    global.WTApp.openModal(
      isEdit ? '커스텀 운동 수정 / 编辑自定义动作' : '커스텀 운동 추가 / 添加自定义动作',
      bodyHtml,
      footerHtml
    );

    document.getElementById('ex-modal-cancel').addEventListener('click', () => global.WTApp.closeModal());
    document.getElementById('ex-modal-save').addEventListener('click', () => {
      const category = document.getElementById('ex-category-input').value;
      const nameKo = document.getElementById('ex-ko-input').value.trim();
      const nameZh = document.getElementById('ex-zh-input').value.trim();
      const nameEn = document.getElementById('ex-en-input').value.trim();
      const notes = document.getElementById('ex-notes-input').value.trim();

      if (!nameKo || !nameZh) {
        global.WTApp.showToast('한국어와 중국어 운동명을 모두 입력해 주세요. / 请同时输入韩语和中文动作名称。', 'error');
        return;
      }

      const list = global.WTStorage.getExercises();
      if (isEdit) {
        const idx = list.findIndex((item) => item.id === editingExercise.id);
        if (idx !== -1) {
          list[idx] = {
            ...list[idx],
            category,
            nameKo,
            nameZh,
            nameEn,
            notes
          };
        }
        global.WTStorage.saveExercises(list);
        global.WTApp.closeModal();
        global.WTApp.showToast('운동 종목이 수정되었습니다. / 训练动作已更新。', 'success');
      } else {
        const newExercise = {
          id: global.WTStorage.generateId('ex_custom'),
          category,
          nameKo,
          nameZh,
          nameEn,
          isCustom: true,
          notes
        };
        list.unshift(newExercise);
        global.WTStorage.saveExercises(list);
        global.WTApp.closeModal();
        global.WTApp.showToast('새 커스텀 운동이 추가되었습니다. / 已添加新的自定义动作。', 'success');
      }

      global.WTApp.refreshCurrentView();
    });
  }

  function confirmDeleteExercise(exercise) {
    const { escapeHtml } = global.WTStorage;
    const bodyHtml = `
      <p class="confirm-text">
        <strong>${escapeHtml(formatExerciseDisplay(exercise))}</strong> 종목을 삭제하시겠습니까?<br/>
        <span class="text-muted">기존에 저장된 운동 기록과 통계는 안전하게 유지됩니다.</span>
      </p>
      <p class="confirm-text mt-8">
        确定要删除 <strong>${escapeHtml(formatExerciseDisplay(exercise))}</strong> 吗？<br/>
        <span class="text-muted">已保存的历史训练记录与统计数据不会被删除。</span>
      </p>
    `;
    const footerHtml = `
      <button type="button" class="btn btn-secondary" id="ex-del-cancel">취소 / 取消</button>
      <button type="button" class="btn btn-danger" id="ex-del-confirm">삭제 / 删除</button>
    `;
    global.WTApp.openModal('운동 종목 삭제 확인 / 确认删除动作', bodyHtml, footerHtml);

    document.getElementById('ex-del-cancel').addEventListener('click', () => global.WTApp.closeModal());
    document.getElementById('ex-del-confirm').addEventListener('click', () => {
      const list = global.WTStorage.getExercises().filter((item) => item.id !== exercise.id);
      global.WTStorage.saveExercises(list);
      global.WTApp.closeModal();
      global.WTApp.showToast('운동 종목이 삭제되었습니다. (기록 유지됨) / 动作已删除（历史记录已保留）。', 'success');
      global.WTApp.refreshCurrentView();
    });
  }

  function renderExercisesView(container) {
    const { escapeHtml } = global.WTStorage;
    const allExercises = global.WTStorage.getExercises();
    const filtered = getFilteredExercises();
    const usageMap = getExerciseUsageMap();

    const customCount = allExercises.filter((e) => e.isCustom).length;

    const filterChipsHtml = [
      `<button type="button" class="chip ${state.selectedCategory === 'all' ? 'active' : ''}" data-cat="all">전체 / 全部 (${allExercises.length})</button>`,
      ...Object.values(CATEGORIES).map((cat) => {
        const cnt = allExercises.filter((e) => e.category === cat.id).length;
        return `<button type="button" class="chip ${state.selectedCategory === cat.id ? 'active' : ''}" data-cat="${cat.id}">${escapeHtml(cat.label)} (${cnt})</button>`;
      })
    ].join('');

    const cardsHtml =
      filtered.length === 0
        ? `
          <div class="empty-state card">
            <div class="empty-icon">🏋️</div>
            <h3>검색 결과가 없습니다 / 未找到匹配的动作</h3>
            <p>다른 검색어를 입력하거나 새 커스텀 운동을 추가해 보세요.<br/>请尝试其他关键词或添加新的自定义动作。</p>
            <button type="button" class="btn btn-primary" id="empty-add-exercise-btn">+ 커스텀 운동 추가 / + 添加自定义动作</button>
          </div>
        `
        : `<div class="exercise-grid">
            ${filtered
              .map((ex) => {
                const cat = getCategoryInfo(ex.category);
                const usedCount = usageMap[ex.id] || 0;
                return `
                  <article class="card exercise-card">
                    <div class="exercise-card-top">
                      <span class="badge badge-category" style="--cat-color: ${cat.color}">${escapeHtml(cat.label)}</span>
                      <span class="badge ${ex.isCustom ? 'badge-custom' : 'badge-builtin'}">
                        ${ex.isCustom ? '커스텀 / 自定义' : '기본 / 内置'}
                      </span>
                    </div>
                    <h3 class="exercise-name">${escapeHtml(formatExerciseDisplay(ex))}</h3>
                    ${ex.nameEn ? `<div class="exercise-en">${escapeHtml(ex.nameEn)}</div>` : ''}
                    <p class="exercise-notes">${escapeHtml(ex.notes || '설명 없음 / 暂无说明')}</p>
                    <div class="exercise-card-footer">
                      <span class="usage-pill">수행 횟수 / 训练次数: <strong>${usedCount}</strong></span>
                      <div class="card-actions">
                        ${
                          ex.isCustom
                            ? `<button type="button" class="btn btn-sm btn-secondary" data-edit-ex="${escapeHtml(ex.id)}">수정 / 编辑</button>
                               <button type="button" class="btn btn-sm btn-danger-ghost" data-del-ex="${escapeHtml(ex.id)}">삭제 / 删除</button>`
                            : `<button type="button" class="btn btn-sm btn-ghost" data-use-ex="${escapeHtml(ex.id)}">기록하기 / 去记录</button>`
                        }
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>`;

    container.innerHTML = `
      <div class="view-stack">
        <section class="card toolbar-card">
          <div class="toolbar-top">
            <div class="toolbar-summary">
              <span class="summary-pill">총 종목 / 总动作数: <strong>${allExercises.length}</strong></span>
              <span class="summary-pill">커스텀 / 自定义: <strong>${customCount}</strong></span>
            </div>
            <button type="button" class="btn btn-primary" id="add-custom-exercise-btn">
              + 커스텀 운동 추가 / + 添加自定义动作
            </button>
          </div>
          <div class="toolbar-controls">
            <div class="search-box">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35" stroke-linecap="round"/>
              </svg>
              <input id="exercise-search-input" type="search" class="search-input"
                value="${escapeHtml(state.searchQuery)}"
                placeholder="운동명 검색 (한국어/中文/English) / 搜索动作名称..." />
            </div>
            <div class="chip-group" id="exercise-category-chips">
              ${filterChipsHtml}
            </div>
          </div>
        </section>

        ${cardsHtml}
      </div>
    `;

    document.getElementById('add-custom-exercise-btn').addEventListener('click', () => openExerciseModal(null));
    const emptyAddBtn = document.getElementById('empty-add-exercise-btn');
    if (emptyAddBtn) emptyAddBtn.addEventListener('click', () => openExerciseModal(null));

    const searchInput = document.getElementById('exercise-search-input');
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      const cursorPos = e.target.selectionStart;
      renderExercisesView(container);
      const nextInput = document.getElementById('exercise-search-input');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(cursorPos, cursorPos);
      }
    });

    container.querySelectorAll('#exercise-category-chips .chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedCategory = btn.dataset.cat;
        renderExercisesView(container);
      });
    });

    container.querySelectorAll('[data-edit-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = global.WTStorage.getExercises().find((item) => item.id === btn.dataset.editEx);
        if (ex) openExerciseModal(ex);
      });
    });

    container.querySelectorAll('[data-del-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = global.WTStorage.getExercises().find((item) => item.id === btn.dataset.delEx);
        if (ex) confirmDeleteExercise(ex);
      });
    });

    container.querySelectorAll('[data-use-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        global.WTWorkout.startWorkoutWithExercise(btn.dataset.useEx);
      });
    });
  }

  global.WTExercises = {
    CATEGORIES,
    getCategoryInfo,
    formatExerciseDisplay,
    renderExercisesView
  };
})(window);
