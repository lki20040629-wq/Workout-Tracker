/**
 * storage.js
 * LocalStorage persistence, validation, import/export, and shared utilities.
 */
(function (global) {
  'use strict';

  const KEYS = {
    PROFILE: 'wt_profile',
    EXERCISES: 'wt_exercises',
    WORKOUTS: 'wt_workouts',
    BODY_WEIGHT: 'wt_bodyWeightHistory'
  };

  const VALID_CATEGORIES = ['chest', 'back', 'shoulders', 'legs', 'arms', 'abs'];

  const DEFAULT_PROFILE = {
    nickname: '피트니스 멤버 / 健身会员',
    height: '',
    weight: '',
    goal: '근비대 및 기초 체력 향상 / 增肌与基础体能提升',
    notes: ''
  };

  const DEFAULT_EXERCISES = [
    // Chest / 가슴 / 胸部
    { id: 'ex_bench_press', category: 'chest', nameKo: '벤치 프레스', nameZh: '平板卧推', nameEn: 'Bench Press', isCustom: false, notes: '바벨 기본 가슴 운동 / 杠铃基础胸部训练' },
    { id: 'ex_incline_bench', category: 'chest', nameKo: '인클라인 벤치 프레스', nameZh: '上斜卧推', nameEn: 'Incline Bench Press', isCustom: false, notes: '상부 가슴 타겟 / 针对上胸肌' },
    { id: 'ex_dumbbell_fly', category: 'chest', nameKo: '덤벨 플라이', nameZh: '哑铃飞鸟', nameEn: 'Dumbbell Fly', isCustom: false, notes: '가슴 고립 및 스트레칭 / 胸部孤立与拉伸' },
    { id: 'ex_chest_press', category: 'chest', nameKo: '체스트 프레스', nameZh: '坐姿推胸', nameEn: 'Chest Press', isCustom: false, notes: '머신 가슴 프레스 / 器械推胸' },

    // Back / 등 / 背部
    { id: 'ex_lat_pulldown', category: 'back', nameKo: '랫 풀다운', nameZh: '高位下拉', nameEn: 'Lat Pulldown', isCustom: false, notes: '광배근 너비 발달 / 锻炼背阔肌宽度' },
    { id: 'ex_seated_cable_row', category: 'back', nameKo: '시티드 케이블 로우', nameZh: '坐姿绳索划船', nameEn: 'Seated Cable Row', isCustom: false, notes: '등 중앙부 두께 강화 / 强化背部厚度' },
    { id: 'ex_barbell_row', category: 'back', nameKo: '바벨 로우', nameZh: '杠铃划船', nameEn: 'Barbell Row', isCustom: false, notes: '복합 등 근력 운동 / 复合背部力量训练' },
    { id: 'ex_pull_up', category: 'back', nameKo: '풀업', nameZh: '引体向上', nameEn: 'Pull Up', isCustom: false, notes: '맨몸 상체 당기기 / 自重上肢拉类训练' },

    // Shoulders / 어깨 / 肩部
    { id: 'ex_shoulder_press', category: 'shoulders', nameKo: '숄더 프레스', nameZh: '肩部推举', nameEn: 'Shoulder Press', isCustom: false, notes: '전면 및 측면 삼각근 / 锻炼前束与中束' },
    { id: 'ex_lateral_raise', category: 'shoulders', nameKo: '사이드 레터럴 레이즈', nameZh: '哑铃侧平举', nameEn: 'Lateral Raise', isCustom: false, notes: '측면 삼각근 고립 / 孤立训练三角肌中束' },
    { id: 'ex_front_raise', category: 'shoulders', nameKo: '프론트 레이즈', nameZh: '哑铃前平举', nameEn: 'Front Raise', isCustom: false, notes: '전면 삼각근 집중 / 集中训练三角肌前束' },
    { id: 'ex_rear_delt_fly', category: 'shoulders', nameKo: '리어 델트 플라이', nameZh: '俯身飞鸟', nameEn: 'Rear Delt Fly', isCustom: false, notes: '후면 삼각근 강화 / 强化三角肌后束' },

    // Legs / 하체 / 腿部
    { id: 'ex_squat', category: 'legs', nameKo: '스쿼트', nameZh: '深蹲', nameEn: 'Squat', isCustom: false, notes: '하체 대표 복합 운동 / 下肢核心复合动作' },
    { id: 'ex_leg_press', category: 'legs', nameKo: '레그 프레스', nameZh: '倒蹬机腿举', nameEn: 'Leg Press', isCustom: false, notes: '대퇴사두근 및 둔근 / 锻炼股四头肌与臀肌' },
    { id: 'ex_leg_extension', category: 'legs', nameKo: '레그 익스텐션', nameZh: '坐姿腿屈伸', nameEn: 'Leg Extension', isCustom: false, notes: '대퇴사두근 고립 / 股四头肌孤立训练' },
    { id: 'ex_leg_curl', category: 'legs', nameKo: '레그 컬', nameZh: '俯卧腿弯举', nameEn: 'Leg Curl', isCustom: false, notes: '햄스트링 타겟 / 针对腘绳肌' },

    // Arms / 팔 / 手臂
    { id: 'ex_biceps_curl', category: 'arms', nameKo: '바이셉스 컬', nameZh: '二头肌弯举', nameEn: 'Biceps Curl', isCustom: false, notes: '상완이두근 기본 운동 / 肱二头肌基础动作' },
    { id: 'ex_hammer_curl', category: 'arms', nameKo: '해머 컬', nameZh: '锤式弯举', nameEn: 'Hammer Curl', isCustom: false, notes: '상완근 및 전완근 / 锻炼肱肌与前臂' },
    { id: 'ex_triceps_pushdown', category: 'arms', nameKo: '트라이셉스 푸시다운', nameZh: '绳索下压', nameEn: 'Triceps Pushdown', isCustom: false, notes: '상완삼두근 고립 / 肱三头肌孤立动作' },

    // Abs / 복근 / 腹部
    { id: 'ex_crunch', category: 'abs', nameKo: '크런치', nameZh: '卷腹', nameEn: 'Crunch', isCustom: false, notes: '상복부 집중 운동 / 上腹部集中训练' },
    { id: 'ex_plank', category: 'abs', nameKo: '플랭크', nameZh: '平板支撑', nameEn: 'Plank', isCustom: false, notes: '코어 안정성 강화 / 强化核心稳定性' },
    { id: 'ex_leg_raise', category: 'abs', nameKo: '레그 레이즈', nameZh: '仰卧举腿', nameEn: 'Leg Raise', isCustom: false, notes: '하복부 코어 강화 / 下腹部核心强化' }
  ];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateYMD(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTodayStr() {
    return formatDateYMD(new Date());
  }

  function parseYMD(dateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
    const parts = dateStr.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (d.getFullYear() !== parts[0] || d.getMonth() !== parts[1] - 1 || d.getDate() !== parts[2]) {
      return null;
    }
    return d;
  }

  function getWeekdayBilingual(dateObj) {
    const days = [
      '일요일 / 周日',
      '월요일 / 周一',
      '화요일 / 周二',
      '수요일 / 周三',
      '목요일 / 周四',
      '금요일 / 周五',
      '토요일 / 周六'
    ];
    return days[dateObj.getDay()];
  }

  function getMondayOfWeek(dateObj) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function readJSON(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw === null) return clone(fallback);
      return JSON.parse(raw);
    } catch (err) {
      console.error(`Failed to read ${key} from localStorage:`, err);
      return clone(fallback);
    }
  }

  function writeJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error(`Failed to write ${key} to localStorage:`, err);
      return false;
    }
  }

  function initStorage() {
    if (global.localStorage.getItem(KEYS.PROFILE) === null) {
      writeJSON(KEYS.PROFILE, DEFAULT_PROFILE);
    }
    if (global.localStorage.getItem(KEYS.EXERCISES) === null) {
      writeJSON(KEYS.EXERCISES, DEFAULT_EXERCISES);
    }
    if (global.localStorage.getItem(KEYS.WORKOUTS) === null) {
      writeJSON(KEYS.WORKOUTS, []);
    }
    if (global.localStorage.getItem(KEYS.BODY_WEIGHT) === null) {
      writeJSON(KEYS.BODY_WEIGHT, []);
    }
  }

  function getProfile() {
    const data = readJSON(KEYS.PROFILE, DEFAULT_PROFILE);
    return Object.assign({}, DEFAULT_PROFILE, data && typeof data === 'object' ? data : {});
  }

  function saveProfile(profile) {
    const clean = {
      nickname: String(profile.nickname || '').trim() || DEFAULT_PROFILE.nickname,
      height: profile.height === '' || profile.height === null || profile.height === undefined ? '' : Number(profile.height),
      weight: profile.weight === '' || profile.weight === null || profile.weight === undefined ? '' : Number(profile.weight),
      goal: String(profile.goal || '').trim(),
      notes: String(profile.notes || '').trim()
    };
    writeJSON(KEYS.PROFILE, clean);
    return clean;
  }

  function getExercises() {
    const list = readJSON(KEYS.EXERCISES, DEFAULT_EXERCISES);
    return Array.isArray(list) ? list : clone(DEFAULT_EXERCISES);
  }

  function saveExercises(list) {
    writeJSON(KEYS.EXERCISES, list);
  }

  function getWorkouts() {
    const list = readJSON(KEYS.WORKOUTS, []);
    if (!Array.isArray(list)) return [];
    return list.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
  }

  function saveWorkouts(list) {
    writeJSON(KEYS.WORKOUTS, list);
  }

  function getBodyWeightHistory() {
    const list = readJSON(KEYS.BODY_WEIGHT, []);
    if (!Array.isArray(list)) return [];
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }

  function saveBodyWeightHistory(list) {
    writeJSON(KEYS.BODY_WEIGHT, list);
  }

  function exportAllData() {
    return {
      app: 'WorkoutTracker',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: getProfile(),
      exercises: getExercises(),
      workouts: getWorkouts(),
      bodyWeightHistory: getBodyWeightHistory()
    };
  }

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function validateAndImportData(raw) {
    if (!isPlainObject(raw)) {
      return { ok: false, message: '올바른 JSON 객체 형식이 아닙니다. / 不是有效的 JSON 对象格式。' };
    }
    if (!isPlainObject(raw.profile) || !Array.isArray(raw.exercises) || !Array.isArray(raw.workouts)) {
      return {
        ok: false,
        message: '필수 데이터(profile, exercises, workouts)가 누락되었습니다. / 缺少必要的数据字段（profile、exercises、workouts）。'
      };
    }

    // Validate profile numbers
    if (raw.profile.height !== '' && raw.profile.height !== undefined && raw.profile.height !== null) {
      const h = Number(raw.profile.height);
      if (!Number.isFinite(h) || h < 0 || h > 300) {
        return { ok: false, message: '프로필 신장 값이 유효하지 않습니다. / 个人资料中的身高数值无效。' };
      }
    }
    if (raw.profile.weight !== '' && raw.profile.weight !== undefined && raw.profile.weight !== null) {
      const w = Number(raw.profile.weight);
      if (!Number.isFinite(w) || w < 0 || w > 500) {
        return { ok: false, message: '프로필 체중 값이 유효하지 않습니다. / 个人资料中的体重数值无效。' };
      }
    }

    // Validate exercises
    for (let i = 0; i < raw.exercises.length; i++) {
      const ex = raw.exercises[i];
      if (!isPlainObject(ex) || !ex.id || !VALID_CATEGORIES.includes(ex.category) || (!ex.nameKo && !ex.nameZh && !ex.nameEn)) {
        return { ok: false, message: '운동 종목 데이터 구조가 올바르지 않습니다. / 训练动作数据结构不正确。' };
      }
    }

    // Validate workouts
    for (let i = 0; i < raw.workouts.length; i++) {
      const w = raw.workouts[i];
      if (!isPlainObject(w) || !w.id || !parseYMD(w.date) || !Array.isArray(w.exercises) || w.exercises.length === 0) {
        return { ok: false, message: '운동 기록 데이터 구조가 올바르지 않습니다. / 训练记录数据结构不正确。' };
      }
      for (let j = 0; j < w.exercises.length; j++) {
        const item = w.exercises[j];
        if (!isPlainObject(item) || !Array.isArray(item.sets) || item.sets.length === 0) {
          return { ok: false, message: '운동 세트 데이터 구조가 올바르지 않습니다. / 训练组数据结构不正确。' };
        }
        for (let k = 0; k < item.sets.length; k++) {
          const s = item.sets[k];
          const weight = Number(s.weight);
          const reps = Number(s.reps);
          if (!isPlainObject(s) || !Number.isFinite(weight) || weight < 0 || !Number.isFinite(reps) || reps <= 0) {
            return { ok: false, message: '유효하지 않은 무게 또는 반복 횟수가 포함되어 있습니다. / 包含无效的重量或次数数据。' };
          }
        }
      }
    }

    // Validate bodyWeightHistory if present
    const bw = Array.isArray(raw.bodyWeightHistory) ? raw.bodyWeightHistory : [];
    for (let i = 0; i < bw.length; i++) {
      const entry = bw[i];
      const weight = Number(entry && entry.weight);
      if (!isPlainObject(entry) || !parseYMD(entry.date) || !Number.isFinite(weight) || weight <= 0 || weight > 500) {
        return { ok: false, message: '체중 기록 데이터 형식이 올바르지 않습니다. / 体重记录数据格式不正确。' };
      }
    }

    // Save atomically
    saveProfile(raw.profile);
    saveExercises(raw.exercises);
    saveWorkouts(raw.workouts);
    saveBodyWeightHistory(bw);

    return { ok: true, message: '데이터를 성공적으로 가져왔습니다! / 数据导入成功！' };
  }

  function resetAllData() {
    writeJSON(KEYS.PROFILE, DEFAULT_PROFILE);
    writeJSON(KEYS.EXERCISES, DEFAULT_EXERCISES);
    writeJSON(KEYS.WORKOUTS, []);
    writeJSON(KEYS.BODY_WEIGHT, []);
  }

  function loadSampleData() {
    const today = new Date();
    const dOffset = (daysAgo) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo);
      return formatDateYMD(d);
    };

    const sampleWorkouts = [
      {
        id: generateId('wo'),
        date: dOffset(12),
        bodyParts: ['chest', 'arms'],
        notes: '가슴 & 삼두 볼륨 훈련 / 胸部与三头肌容量训练',
        createdAt: Date.now() - 12 * 86400000,
        updatedAt: Date.now() - 12 * 86400000,
        exercises: [
          {
            exerciseId: 'ex_bench_press',
            nameKo: '벤치 프레스',
            nameZh: '平板卧推',
            nameEn: 'Bench Press',
            category: 'chest',
            sets: [
              { weight: 50, reps: 12 },
              { weight: 60, reps: 10 },
              { weight: 65, reps: 8 }
            ]
          },
          {
            exerciseId: 'ex_incline_bench',
            nameKo: '인클라인 벤치 프레스',
            nameZh: '上斜卧推',
            nameEn: 'Incline Bench Press',
            category: 'chest',
            sets: [
              { weight: 45, reps: 10 },
              { weight: 50, reps: 10 }
            ]
          },
          {
            exerciseId: 'ex_triceps_pushdown',
            nameKo: '트라이셉스 푸시다운',
            nameZh: '绳索下压',
            nameEn: 'Triceps Pushdown',
            category: 'arms',
            sets: [
              { weight: 25, reps: 12 },
              { weight: 30, reps: 10 }
            ]
          }
        ]
      },
      {
        id: generateId('wo'),
        date: dOffset(9),
        bodyParts: ['back', 'arms'],
        notes: '등 수직/수평 당기기 루틴 / 背部垂直与水平拉训练',
        createdAt: Date.now() - 9 * 86400000,
        updatedAt: Date.now() - 9 * 86400000,
        exercises: [
          {
            exerciseId: 'ex_lat_pulldown',
            nameKo: '랫 풀다운',
            nameZh: '高位下拉',
            nameEn: 'Lat Pulldown',
            category: 'back',
            sets: [
              { weight: 45, reps: 12 },
              { weight: 50, reps: 10 },
              { weight: 55, reps: 8 }
            ]
          },
          {
            exerciseId: 'ex_seated_cable_row',
            nameKo: '시티드 케이블 로우',
            nameZh: '坐姿绳索划船',
            nameEn: 'Seated Cable Row',
            category: 'back',
            sets: [
              { weight: 40, reps: 12 },
              { weight: 45, reps: 10 }
            ]
          },
          {
            exerciseId: 'ex_biceps_curl',
            nameKo: '바이셉스 컬',
            nameZh: '二头肌弯举',
            nameEn: 'Biceps Curl',
            category: 'arms',
            sets: [
              { weight: 12, reps: 12 },
              { weight: 14, reps: 10 }
            ]
          }
        ]
      },
      {
        id: generateId('wo'),
        date: dOffset(5),
        bodyParts: ['legs', 'abs'],
        notes: '하체 집중 트레이닝 / 下肢集中训练',
        createdAt: Date.now() - 5 * 86400000,
        updatedAt: Date.now() - 5 * 86400000,
        exercises: [
          {
            exerciseId: 'ex_squat',
            nameKo: '스쿼트',
            nameZh: '深蹲',
            nameEn: 'Squat',
            category: 'legs',
            sets: [
              { weight: 70, reps: 10 },
              { weight: 80, reps: 8 },
              { weight: 90, reps: 6 }
            ]
          },
          {
            exerciseId: 'ex_leg_press',
            nameKo: '레그 프레스',
            nameZh: '倒蹬机腿举',
            nameEn: 'Leg Press',
            category: 'legs',
            sets: [
              { weight: 120, reps: 12 },
              { weight: 140, reps: 10 }
            ]
          },
          {
            exerciseId: 'ex_crunch',
            nameKo: '크런치',
            nameZh: '卷腹',
            nameEn: 'Crunch',
            category: 'abs',
            sets: [
              { weight: 0, reps: 20 },
              { weight: 0, reps: 20 }
            ]
          }
        ]
      },
      {
        id: generateId('wo'),
        date: dOffset(0),
        bodyParts: ['chest', 'shoulders'],
        notes: '벤치 프레스 무게 증량 성공! / 卧推重量提升成功！',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        exercises: [
          {
            exerciseId: 'ex_bench_press',
            nameKo: '벤치 프레스',
            nameZh: '平板卧推',
            nameEn: 'Bench Press',
            category: 'chest',
            sets: [
              { weight: 55, reps: 12 },
              { weight: 65, reps: 10 },
              { weight: 72.5, reps: 6 }
            ]
          },
          {
            exerciseId: 'ex_shoulder_press',
            nameKo: '숄더 프레스',
            nameZh: '肩部推举',
            nameEn: 'Shoulder Press',
            category: 'shoulders',
            sets: [
              { weight: 30, reps: 12 },
              { weight: 35, reps: 10 },
              { weight: 35, reps: 8 }
            ]
          },
          {
            exerciseId: 'ex_lateral_raise',
            nameKo: '사이드 레터럴 레이즈',
            nameZh: '哑铃侧平举',
            nameEn: 'Lateral Raise',
            category: 'shoulders',
            sets: [
              { weight: 8, reps: 15 },
              { weight: 10, reps: 12 }
            ]
          }
        ]
      }
    ];

    const sampleWeights = [
      { id: generateId('bw'), date: dOffset(21), weight: 73.4 },
      { id: generateId('bw'), date: dOffset(14), weight: 72.9 },
      { id: generateId('bw'), date: dOffset(7), weight: 72.5 },
      { id: generateId('bw'), date: dOffset(1), weight: 72.1 }
    ];

    saveProfile({
      nickname: '알렉스 / 亚历克斯',
      height: 176,
      weight: 72.1,
      goal: '3대 운동 중량 향상 및 체지방 감량 / 提升三大项重量并减脂',
      notes: '주 4회 분할 운동 진행 중 / 每周进行4次分化训练'
    });
    saveWorkouts(sampleWorkouts);
    saveBodyWeightHistory(sampleWeights);
  }

  initStorage();

  global.WTStorage = {
    KEYS,
    VALID_CATEGORIES,
    DEFAULT_PROFILE,
    DEFAULT_EXERCISES,
    escapeHtml,
    formatDateYMD,
    getTodayStr,
    parseYMD,
    getWeekdayBilingual,
    getMondayOfWeek,
    generateId,
    getProfile,
    saveProfile,
    getExercises,
    saveExercises,
    getWorkouts,
    saveWorkouts,
    getBodyWeightHistory,
    saveBodyWeightHistory,
    exportAllData,
    validateAndImportData,
    resetAllData,
    loadSampleData
  };
})(window);
