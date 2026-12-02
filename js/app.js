/**
 * app.js
 * Application router, Calendar view, Profile & Data Management view, Modal & Toast system.
 */
(function (global) {
  'use strict';

  const VIEW_META = {
    dashboard: {
      title: '대시보드 / 首页仪表盘',
      subtitle: '오늘의 트레이닝 현황과 핵심 지표를 확인하세요 / 查看今日训练概览与核心指标'
    },
    workout: {
      title: '운동 기록 / 训练记录',
      subtitle: '운동 세트, 무게, 반복 횟수를 기록하고 관리하세요 / 记录与管理训练组数、重量与次数'
    },
    exercises: {
      title: '운동 종목 / 训练动作',
      subtitle: '부위별 운동 동작을 검색하고 커스텀 종목을 추가하세요 / 按部位筛选动作并管理自定义动作库'
    },
    progress: {
      title: '운동 분석 / 训练进步',
      subtitle: '주간 볼륨, 무게 변화, 추정 1RM 및 PR을 분석합니다 / 分析每周训练量、重量变化、估算 1RM 与个人最佳'
    },
    calendar: {
      title: '운동 캘린더 / 训练日历',
      subtitle: '월간 운동 일정과 날짜별 기록을 한눈에 확인하세요 / 按月查看训练日程与每日训练详情'
    },
    profile: {
      title: '개인 설정 / 个人设置',
      subtitle: '신체 정보, 체중 변화, 데이터 백업 및 초기화를 관리합니다 / 管理个人资料、体重记录与数据备份重置'
    }
  };

  const now = new Date();
  const appState = {
    currentView: 'dashboard',
    calendarYear: now.getFullYear(),
    calendarMonth: now.getMonth(), // 0-11
    selectedDate: global.WTStorage.getTodayStr()
  };

  /* ==================== Toast & Modal ==================== */

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type || 'info'}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-leave');
      setTimeout(() => toast.remove(), 260);
    }, 3400);
  }

  function openModal(title, bodyHtml, footerHtml) {
    const overlay = document.getElementById('modal-overlay');
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml || '';
    document.getElementById('modal-footer').innerHTML = footerHtml || '';
    overlay.hidden = false;
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
  }

  /* ==================== Calendar View ==================== */

  function renderCalendarView(container) {
    const { escapeHtml, formatDateYMD, getTodayStr } = global.WTStorage;
    const workouts = global.WTStorage.getWorkouts();
    const todayStr = getTodayStr();

    const year = appState.calendarYear;
    const month = appState.calendarMonth; // 0-11
    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

    // Build workout lookup by date
    const byDate = {};
    let monthlyCount = 0;
    let monthlyVolume = 0;

    workouts.forEach((wo) => {
      if (!byDate[wo.date]) byDate[wo.date] = [];
      byDate[wo.date].push(wo);
      if (wo.date.startsWith(monthPrefix)) {
        monthlyCount += 1;
        monthlyVolume += global.WTStatistics.calcWorkoutVolume(wo);
      }
    });

    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay(); // 0 (Sun) - 6 (Sat)
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const weekdays = ['일 / 日', '월 / 一', '화 / 二', '수 / 三', '목 / 四', '금 / 五', '토 / 六'];

    const cells = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push('<div class="cal-cell cal-empty"></div>');
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = formatDateYMD(new Date(year, month, day));
      const dayWorkouts = byDate[dateStr] || [];
      const isToday = dateStr === todayStr;
      const isSelected = dateStr === appState.selectedDate;
      const hasWorkout = dayWorkouts.length > 0;

      const dayVol = dayWorkouts.reduce((s, w) => s + global.WTStatistics.calcWorkoutVolume(w), 0);

      cells.push(`
        <button type="button" class="cal-cell cal-day ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''} ${hasWorkout ? 'has-workout' : ''}" data-cal-date="${dateStr}">
          <span class="cal-num">${day}</span>
          ${
            hasWorkout
              ? `<span class="cal-badge">${dayWorkouts.length}회 / 次</span>
                 <span class="cal-vol">${global.WTStatistics.formatNumber(dayVol)}kg</span>`
              : ''
          }
          ${isToday ? '<span class="cal-today-tag">오늘 / 今</span>' : ''}
        </button>
      `);
    }

    const selectedWorkouts = byDate[appState.selectedDate] || [];
    const selectedPanelHtml =
      selectedWorkouts.length === 0
        ? `
          <div class="empty-state compact-empty">
            <div class="empty-icon">📅</div>
            <h4>${escapeHtml(appState.selectedDate)} 운동 기록 없음 / 当日暂无训练记录</h4>
            <p>이 날짜에 새로운 운동 기록을 추가할 수 있습니다.<br/>您可以为这一天添加一条新的训练记录。</p>
            <button type="button" class="btn btn-primary btn-sm" id="cal-add-for-date-btn">+ 이 날짜에 기록하기 / + 记录该日训练</button>
          </div>
        `
        : `
          <div class="cal-day-list">
            ${selectedWorkouts
              .map((wo) => {
                const vol = global.WTStatistics.calcWorkoutVolume(wo);
                const tags = (wo.bodyParts || [])
                  .map((catId) => {
                    const cat = global.WTExercises.getCategoryInfo(catId);
                    return `<span class="badge badge-category" style="--cat-color:${cat.color}">${escapeHtml(cat.label)}</span>`;
                  })
                  .join('');

                const exList = (wo.exercises || [])
                  .map(
                    (ex) => `
                    <div class="cal-ex-row">
                      <span>${escapeHtml(ex.nameKo)} / ${escapeHtml(ex.nameZh)}</span>
                      <strong>${(ex.sets || []).length} 세트 / 组 · ${global.WTStatistics.formatNumber(global.WTStatistics.calcExerciseVolume(ex))} kg</strong>
                    </div>
                  `
                  )
                  .join('');

                return `
                  <div class="cal-wo-card">
                    <div class="cal-wo-head">
                      <div class="tag-row">${tags}</div>
                      <span class="pill-accent">${global.WTStatistics.formatNumber(vol)} kg</span>
                    </div>
                    <div class="cal-ex-list">${exList}</div>
                    ${wo.notes ? `<div class="history-notes">📝 ${escapeHtml(wo.notes)}</div>` : ''}
                    <div class="card-actions mt-8">
                      <button type="button" class="btn btn-sm btn-ghost" data-cal-detail="${escapeHtml(wo.id)}">상세 / 详情</button>
                      <button type="button" class="btn btn-sm btn-secondary" data-cal-edit="${escapeHtml(wo.id)}">수정 / 编辑</button>
                      <button type="button" class="btn btn-sm btn-danger-ghost" data-cal-del="${escapeHtml(wo.id)}">삭제 / 删除</button>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;

    container.innerHTML = `
      <div class="view-stack">
        <section class="kpi-grid kpi-grid-2">
          <article class="card kpi-card">
            <div class="kpi-label">이번 달 운동 횟수 / 当月训练次数 (${year}-${String(month + 1).padStart(2, '0')})</div>
            <div class="kpi-value accent">${monthlyCount} <span class="kpi-unit">회 / 次</span></div>
          </article>
          <article class="card kpi-card">
            <div class="kpi-label">이번 달 누적 볼륨 / 当月累计训练量</div>
            <div class="kpi-value">${global.WTStatistics.formatNumber(monthlyVolume)} <span class="kpi-unit">kg</span></div>
          </article>
        </section>

        <section class="calendar-layout">
          <article class="card calendar-card">
            <div class="cal-toolbar">
              <h2 class="cal-month-title">${year}년 ${month + 1}월 / ${year}年${month + 1}月</h2>
              <div class="cal-nav-btns">
                <button type="button" class="btn btn-sm btn-secondary" id="cal-prev-btn">◀ 이전 달 / 上个月</button>
                <button type="button" class="btn btn-sm btn-ghost" id="cal-today-btn">오늘 / 今天</button>
                <button type="button" class="btn btn-sm btn-secondary" id="cal-next-btn">다음 달 / 下个月 ▶</button>
              </div>
            </div>

            <div class="cal-weekdays">
              ${weekdays.map((w) => `<div class="cal-weekday">${w}</div>`).join('')}
            </div>

            <div class="cal-grid">
              ${cells.join('')}
            </div>
          </article>

          <article class="card cal-detail-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">선택 날짜 기록 / 选中日期训练</h2>
                <p class="panel-sub">${escapeHtml(appState.selectedDate)}</p>
              </div>
              <button type="button" class="btn btn-sm btn-primary" id="cal-header-add-btn">+ 추가 / + 添加</button>
            </div>
            ${selectedPanelHtml}
          </article>
        </section>
      </div>
    `;

    document.getElementById('cal-prev-btn').addEventListener('click', () => {
      if (appState.calendarMonth === 0) {
        appState.calendarMonth = 11;
        appState.calendarYear -= 1;
      } else {
        appState.calendarMonth -= 1;
      }
      renderCalendarView(container);
    });

    document.getElementById('cal-next-btn').addEventListener('click', () => {
      if (appState.calendarMonth === 11) {
        appState.calendarMonth = 0;
        appState.calendarYear += 1;
      } else {
        appState.calendarMonth += 1;
      }
      renderCalendarView(container);
    });

    document.getElementById('cal-today-btn').addEventListener('click', () => {
      const t = new Date();
      appState.calendarYear = t.getFullYear();
      appState.calendarMonth = t.getMonth();
      appState.selectedDate = getTodayStr();
      renderCalendarView(container);
    });

    container.querySelectorAll('[data-cal-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.selectedDate = btn.dataset.calDate;
        renderCalendarView(container);
      });
    });

    const addForDate = () => global.WTWorkout.startWorkoutWithDate(appState.selectedDate);
    document.getElementById('cal-header-add-btn').addEventListener('click', addForDate);
    const emptyAdd = document.getElementById('cal-add-for-date-btn');
    if (emptyAdd) emptyAdd.addEventListener('click', addForDate);

    container.querySelectorAll('[data-cal-detail]').forEach((btn) => {
      btn.addEventListener('click', () => global.WTWorkout.openWorkoutDetailModal(btn.dataset.calDetail));
    });
    container.querySelectorAll('[data-cal-edit]').forEach((btn) => {
      btn.addEventListener('click', () => global.WTWorkout.loadWorkoutIntoEditor(btn.dataset.calEdit));
    });
    container.querySelectorAll('[data-cal-del]').forEach((btn) => {
      btn.addEventListener('click', () =>
        global.WTWorkout.confirmDeleteWorkout(btn.dataset.calDel, () => renderCalendarView(container))
      );
    });
  }

  /* ==================== Profile View ==================== */

  function renderProfileView(container) {
    const { escapeHtml, getTodayStr } = global.WTStorage;
    const profile = global.WTStorage.getProfile();
    const bwHistory = global.WTStorage.getBodyWeightHistory();
    const reversedBw = [...bwHistory].reverse();

    const bwRowsHtml =
      reversedBw.length === 0
        ? `<div class="mini-empty">아직 체중 기록이 없습니다 / 暂无体重记录</div>`
        : `<div class="bw-list">
            ${reversedBw
              .map(
                (entry) => `
                <div class="bw-row">
                  <span class="bw-date">${escapeHtml(entry.date)}</span>
                  <strong class="bw-val">${global.WTStatistics.formatNumber(entry.weight)} kg</strong>
                  <button type="button" class="btn btn-sm btn-danger-ghost" data-del-bw="${escapeHtml(entry.id)}">삭제 / 删除</button>
                </div>
              `
              )
              .join('')}
          </div>`;

    container.innerHTML = `
      <div class="view-stack">
        <section class="dashboard-grid-2">
          <!-- Profile Settings Form -->
          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">개인 프로필 설정 / 个人资料设置</h2>
                <p class="panel-sub">기본 신체 정보와 운동 목표를 저장하세요 / 保存基础身体信息与训练目标</p>
              </div>
            </div>

            <form id="profile-form" class="form-stack" novalidate>
              <div class="form-group">
                <label class="form-label" for="prof-nickname">닉네임 / 昵称</label>
                <input id="prof-nickname" type="text" class="form-control" maxlength="50"
                  value="${escapeHtml(profile.nickname)}"
                  placeholder="닉네임을 입력하세요 / 请输入昵称" />
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label class="form-label" for="prof-height">키 (cm) / 身高 (cm)</label>
                  <input id="prof-height" type="number" class="form-control" min="50" max="260" step="0.1"
                    value="${profile.height === '' ? '' : escapeHtml(profile.height)}"
                    placeholder="예: 175 / 例如：175" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="prof-weight">현재 체중 (kg) / 当前体重 (kg)</label>
                  <input id="prof-weight" type="number" class="form-control" min="20" max="400" step="0.1"
                    value="${profile.weight === '' ? '' : escapeHtml(profile.weight)}"
                    placeholder="예: 70.5 / 例如：70.5" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="prof-goal">운동 목표 / 训练目标</label>
                <input id="prof-goal" type="text" class="form-control" maxlength="100"
                  value="${escapeHtml(profile.goal)}"
                  placeholder="예: 근비대, 체지방 감량 / 例如：增肌、减脂" />
              </div>

              <div class="form-group">
                <label class="form-label" for="prof-notes">개인 메모 / 个人备注</label>
                <textarea id="prof-notes" class="form-control" rows="3" maxlength="250"
                  placeholder="운동 루틴이나 컨디션 메모를 입력하세요 / 请输入个人训练备注或注意事项">${escapeHtml(profile.notes)}</textarea>
              </div>

              <div class="form-actions-right">
                <button type="submit" class="btn btn-primary">저장 / 保存</button>
              </div>
            </form>
          </article>

          <!-- Body Weight History -->
          <article class="card panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">체중 변화 기록 / 体重变化记录</h2>
                <p class="panel-sub">날짜별 체중을 기록하면 운동 분석 페이지에 그래프로 표시됩니다 / 按日期记录体重后可在训练进步页面查看曲线</p>
              </div>
            </div>

            <form id="bw-form" class="bw-add-form" novalidate>
              <div class="form-group">
                <label class="form-label" for="bw-date-input">날짜 / 日期</label>
                <input id="bw-date-input" type="date" class="form-control" value="${getTodayStr()}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="bw-weight-input">체중 (kg) / 体重 (kg)</label>
                <input id="bw-weight-input" type="number" class="form-control" min="20" max="400" step="0.1"
                  placeholder="예: 70.2 / 例如：70.2" required />
              </div>
              <button type="submit" class="btn btn-primary bw-add-btn">추가 / 添加</button>
            </form>

            <div class="mt-16">
              ${bwRowsHtml}
            </div>
          </article>
        </section>

        <!-- Data Management -->
        <section class="card panel-card">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">데이터 관리 / 数据管理</h2>
              <p class="panel-sub">모든 데이터는 브라우저 LocalStorage에 저장됩니다. JSON 파일로 백업하거나 복원할 수 있습니다. / 所有数据保存在本地 LocalStorage，可导出或导入 JSON 备份。</p>
            </div>
          </div>

          <div class="data-mgmt-grid">
            <div class="data-mgmt-box">
              <h3>데이터 내보내기 / 导出数据</h3>
              <p>프로필, 커스텀 종목, 운동 기록, 체중 기록을 JSON 파일로 다운로드합니다. / 将个人资料、动作库、训练记录和体重记录导出为 JSON 文件。</p>
              <button type="button" class="btn btn-primary" id="export-data-btn">데이터 내보내기 / 导出数据 (JSON)</button>
            </div>

            <div class="data-mgmt-box">
              <h3>데이터 가져오기 / 导入数据</h3>
              <p>이전에 내보낸 JSON 백업 파일을 불러옵니다. 파일 형식을 자동 검증합니다. / 选择之前导出的 JSON 备份文件导入，系统将自动校验文件格式。</p>
              <input id="import-file-input" type="file" accept=".json,application/json" hidden />
              <button type="button" class="btn btn-secondary" id="import-data-btn">데이터 가져오기 / 导入数据 (JSON)</button>
            </div>

            <div class="data-mgmt-box danger-box">
              <h3>데이터 초기화 / 重置数据</h3>
              <p>저장된 모든 운동 기록과 개인 설정을 초기 상태로 되돌립니다. / 清空所有训练记录和个人设置并恢复初始状态。</p>
              <button type="button" class="btn btn-danger" id="reset-data-btn">데이터 초기화 / 重置数据</button>
            </div>
          </div>
        </section>
      </div>
    `;

    // Profile Save
    document.getElementById('profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const nickname = document.getElementById('prof-nickname').value.trim();
      const hRaw = document.getElementById('prof-height').value.trim();
      const wRaw = document.getElementById('prof-weight').value.trim();
      const goal = document.getElementById('prof-goal').value.trim();
      const notes = document.getElementById('prof-notes').value.trim();

      if (hRaw !== '') {
        const h = Number(hRaw);
        if (!Number.isFinite(h) || h <= 0 || h > 280) {
          showToast('유효한 키(1~280 cm)를 입력해 주세요. / 请输入有效的身高（1~280 cm）。', 'error');
          return;
        }
      }
      if (wRaw !== '') {
        const w = Number(wRaw);
        if (!Number.isFinite(w) || w <= 0 || w > 400) {
          showToast('유효한 체중(1~400 kg)을 입력해 주세요. / 请输入有效的体重（1~400 kg）。', 'error');
          return;
        }
      }

      global.WTStorage.saveProfile({
        nickname,
        height: hRaw === '' ? '' : Number(hRaw),
        weight: wRaw === '' ? '' : Number(wRaw),
        goal,
        notes
      });
      refreshSidebarProfile();
      showToast('개인 프로필이 저장되었습니다! / 个人资料已保存！', 'success');
    });

    // Add Body Weight Entry
    document.getElementById('bw-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const dateStr = document.getElementById('bw-date-input').value;
      const wRaw = document.getElementById('bw-weight-input').value.trim();
      const weight = Number(wRaw);

      if (!global.WTStorage.parseYMD(dateStr)) {
        showToast('올바른 날짜를 선택해 주세요. / 请选择有效的日期。', 'error');
        return;
      }
      if (wRaw === '' || !Number.isFinite(weight) || weight <= 0 || weight > 400) {
        showToast('체중은 0보다 큰 올바른 숫자여야 합니다. / 体重必须为大于 0 的有效数字。', 'error');
        return;
      }

      const list = global.WTStorage.getBodyWeightHistory();
      const existingIdx = list.findIndex((item) => item.date === dateStr);
      const roundedW = Math.round(weight * 10) / 10;

      if (existingIdx !== -1) {
        list[existingIdx].weight = roundedW;
      } else {
        list.push({
          id: global.WTStorage.generateId('bw'),
          date: dateStr,
          weight: roundedW
        });
      }
      global.WTStorage.saveBodyWeightHistory(list);

      // Sync latest weight to profile
      const sorted = global.WTStorage.getBodyWeightHistory();
      if (sorted.length > 0) {
        const currentProf = global.WTStorage.getProfile();
        currentProf.weight = sorted[sorted.length - 1].weight;
        global.WTStorage.saveProfile(currentProf);
      }

      showToast('체중 기록이 저장되었습니다. / 体重记录已保存。', 'success');
      renderProfileView(container);
    });

    // Delete Body Weight Entry
    container.querySelectorAll('[data-del-bw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const updated = global.WTStorage.getBodyWeightHistory().filter((item) => item.id !== btn.dataset.delBw);
        global.WTStorage.saveBodyWeightHistory(updated);
        showToast('체중 기록이 삭제되었습니다. / 体重记录已删除。', 'success');
        renderProfileView(container);
      });
    });

    // Export JSON
    document.getElementById('export-data-btn').addEventListener('click', () => {
      const payload = global.WTStorage.exportAllData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `workout-tracker-backup-${global.WTStorage.getTodayStr()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('데이터 파일이 내보내졌습니다. / 数据文件已导出。', 'success');
    });

    // Import JSON
    const fileInput = document.getElementById('import-file-input');
    document.getElementById('import-data-btn').addEventListener('click', () => {
      fileInput.value = '';
      fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          const result = global.WTStorage.validateAndImportData(parsed);
          if (result.ok) {
            refreshSidebarProfile();
            showToast(result.message, 'success');
            renderProfileView(container);
          } else {
            showToast(result.message, 'error');
          }
        } catch (err) {
          showToast('JSON 파일을 읽을 수 없습니다. 올바른 백업 파일인지 확인하세요. / 无法解析 JSON 文件，请确认备份文件是否有效。', 'error');
        }
      };
      reader.readAsText(file);
    });

    // Reset Data with bilingual confirmation
    document.getElementById('reset-data-btn').addEventListener('click', () => {
      const bodyHtml = `
        <p class="confirm-text">
          <strong>모든 데이터를 초기화하시겠습니까?</strong><br/>
          <span class="text-muted">저장된 모든 운동 기록, 커스텀 종목, 체중 기록 및 프로필 설정이 영구적으로 삭제됩니다.</span>
        </p>
        <p class="confirm-text mt-8">
          <strong>确定要重置所有数据吗？</strong><br/>
          <span class="text-muted">所有已保存的训练记录、自定义动作、体重记录和个人设置将被永久清空。</span>
        </p>
      `;
      const footerHtml = `
        <button type="button" class="btn btn-secondary" id="reset-cancel-btn">취소 / 取消</button>
        <button type="button" class="btn btn-danger" id="reset-confirm-btn">초기화 확인 / 确认重置</button>
      `;
      openModal('데이터 초기화 경고 / 数据重置警告', bodyHtml, footerHtml);

      document.getElementById('reset-cancel-btn').addEventListener('click', closeModal);
      document.getElementById('reset-confirm-btn').addEventListener('click', () => {
        global.WTStorage.resetAllData();
        closeModal();
        refreshSidebarProfile();
        showToast('모든 데이터가 초기화되었습니다. / 所有数据已重置。', 'info');
        renderProfileView(container);
      });
    });
  }

  /* ==================== Navigation & Init ==================== */

  function refreshSidebarProfile() {
    const profile = global.WTStorage.getProfile();
    const workouts = global.WTStorage.getWorkouts();
    const nameEl = document.getElementById('sidebar-user-name');
    const statEl = document.getElementById('sidebar-user-stat');
    const avatarEl = document.getElementById('sidebar-avatar');

    if (nameEl) nameEl.textContent = profile.nickname || '피트니스 멤버 / 健身会员';
    if (statEl) statEl.textContent = `총 ${workouts.length}회 / 累计 ${workouts.length} 次`;
    if (avatarEl) avatarEl.textContent = (profile.nickname || 'W').trim().charAt(0).toUpperCase();
  }

  function updateTopbarDate() {
    const d = new Date();
    const dateStr = global.WTStorage.formatDateYMD(d);
    const weekday = global.WTStorage.getWeekdayBilingual(d);
    const el = document.getElementById('current-date-text');
    if (el) el.textContent = `${dateStr} · ${weekday}`;
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  }

  function renderView(viewName) {
    const container = document.getElementById(`view-${viewName}`);
    if (!container) return;

    if (viewName === 'dashboard') global.WTStatistics.renderDashboardView(container);
    else if (viewName === 'workout') global.WTWorkout.renderWorkoutView(container);
    else if (viewName === 'exercises') global.WTExercises.renderExercisesView(container);
    else if (viewName === 'progress') global.WTStatistics.renderProgressView(container);
    else if (viewName === 'calendar') renderCalendarView(container);
    else if (viewName === 'profile') renderProfileView(container);
  }

  function navigate(viewName) {
    if (!VIEW_META[viewName]) return;
    appState.currentView = viewName;

    // Update nav items
    document.querySelectorAll('#sidebar-nav .nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    // Update topbar title
    document.getElementById('page-title').textContent = VIEW_META[viewName].title;
    document.getElementById('page-subtitle').textContent = VIEW_META[viewName].subtitle;

    // Switch visible view section
    Object.keys(VIEW_META).forEach((name) => {
      const sec = document.getElementById(`view-${name}`);
      if (sec) {
        const active = name === viewName;
        sec.hidden = !active;
        sec.classList.toggle('active', active);
      }
    });

    renderView(viewName);
    closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function refreshCurrentView() {
    renderView(appState.currentView);
  }

  function init() {
    updateTopbarDate();
    refreshSidebarProfile();

    // Sidebar nav clicks
    document.querySelectorAll('#sidebar-nav .nav-item').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.view));
    });

    // Quick start button
    document.getElementById('quick-start-btn').addEventListener('click', () => {
      global.WTWorkout.startWorkoutWithDate(global.WTStorage.getTodayStr());
    });

    // Mobile drawer controls
    document.getElementById('menu-toggle-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebar-backdrop').classList.add('open');
    });
    document.getElementById('sidebar-close-btn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

    // Modal close events
    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'modal-overlay') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    navigate('dashboard');
  }

  document.addEventListener('DOMContentLoaded', init);

  global.WTApp = {
    navigate,
    refreshCurrentView,
    refreshSidebarProfile,
    openModal,
    closeModal,
    showToast
  };
})(window);
