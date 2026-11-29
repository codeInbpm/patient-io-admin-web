import { reactive } from 'vue';
import axios from 'axios';

export interface DictOption {
  value: string;
  label: string;
  extra?: string;
  sortOrder?: number;
}

/**
 * 内置字典兜底值。
 * 与后端 DictDefaults / schema.sql 的种子数据保持一致：
 * 接口不可用（库表未建、网络异常）时页面仍能正常下拉，不会退化成手填。
 */
export const DICT_DEFAULTS: Record<string, DictOption[]> = {
  patient_type: [
    { value: 'ADULT', label: '成人' },
    { value: 'INFANT', label: '婴儿' }
  ],
  admission_type: [
    { value: 'ROUTINE', label: '平诊' },
    { value: 'EMERGENCY', label: '急诊' }
  ],
  nursing_level: [
    { value: 'SPECIAL', label: '特级护理' },
    { value: 'LEVEL_1', label: '一级护理' },
    { value: 'LEVEL_2', label: '二级护理' },
    { value: 'LEVEL_3', label: '三级护理' }
  ],
  drainage_tube: [
    { value: 'CATHER', label: '留置导尿管' },
    { value: 'GASTRIC', label: '胃肠减压管' },
    { value: 'DRAINAGE', label: '引流管(胸/腹腔)' },
    { value: 'PICC', label: 'PICC置管' },
    { value: 'CVC', label: '中心静脉导管' },
    { value: 'PORT', label: '输液港' },
    { value: 'NASOBILIARY', label: '鼻胆管' },
    { value: 'ABDOM_DRAIN', label: '腹腔引流管' },
    { value: 'OTHER', label: '其他管道' }
  ],
  nurse_role: [
    { value: 'HEAD_NURSE', label: '护士长' },
    { value: 'RESPONSIBLE', label: '责任制' },
    { value: 'NIGHT_ROTATION', label: '中夜班' },
    { value: 'PRIMARY_DUTY', label: '主班' },
    { value: 'OTHER', label: '其他' },
    { value: 'CARE_WORKER', label: '护理员' }
  ],
  nurse_level: [
    { value: 'N4', label: 'N4' },
    { value: 'N3', label: 'N3' },
    { value: 'N2', label: 'N2' },
    { value: 'N1', label: 'N1' },
    { value: 'N0', label: 'N0' },
    { value: '无', label: '无' }
  ],
  shift_type: [
    { value: 'DAY_7', label: '日七班', extra: '07:30-19:30 交接' },
    { value: 'NIGHT', label: '夜班', extra: '19:30-次日07:30 交接' },
    { value: 'DAY', label: '日班', extra: '07:30-11:30 交接；13:30-17:00 交接' },
    { value: 'SPLIT', label: '两头班', extra: '16:30-22:30 交接；次日05:30-07:30 交接' },
    { value: 'MORNING', label: '早班', extra: '07:30-15:30' },
    { value: 'ELEVEN_7', label: '十一七', extra: '11:30-19:30' },
    { value: 'REST', label: '休', extra: '休息' },
    { value: 'ANNUAL_LEAVE', label: '年休', extra: '年休假' },
    { value: 'SICK_LEAVE', label: '病假', extra: '病假' }
  ],
  infusion_usage: [
    { value: 'ivg', label: '静滴' },
    { value: 'ibn', label: '静推' },
    { value: 'ivdrip', label: '静脉滴注' },
    { value: 'iv', label: '静脉注射' },
    { value: 'im', label: '肌注' },
    { value: 'sc', label: '皮下注射' },
    { value: 'po', label: '口服' }
  ],
  blood_sugar_type: [
    { value: '空腹', label: '空腹' },
    { value: '餐后2h', label: '餐后2h' },
    { value: '随机', label: '随机' },
    { value: '睡前', label: '睡前' },
    { value: '凌晨', label: '凌晨3点' }
  ],
  laxative_drug: [
    { value: '复方聚乙二醇电解质散', label: '复方聚乙二醇电解质散' },
    { value: '聚乙二醇4000散', label: '聚乙二醇4000散' },
    { value: '乳果糖口服溶液', label: '乳果糖口服溶液' },
    { value: '硫酸镁', label: '硫酸镁' },
    { value: '番泻叶', label: '番泻叶' },
    { value: '开塞露', label: '开塞露' },
    { value: '甘油灌肠剂', label: '甘油灌肠剂' }
  ],
  drug_dosage_form: [
    { value: '注射剂', label: '注射剂' },
    { value: '粉针剂', label: '粉针剂' },
    { value: '片剂', label: '片剂' },
    { value: '胶囊剂', label: '胶囊剂' },
    { value: '颗粒剂', label: '颗粒剂' },
    { value: '口服溶液', label: '口服溶液' },
    { value: '乳膏剂', label: '乳膏剂' },
    { value: '滴眼液', label: '滴眼液' },
    { value: '栓剂', label: '栓剂' }
  ],
  drug_unit: [
    { value: 'ml', label: 'ml' },
    { value: 'g', label: 'g' },
    { value: 'mg', label: 'mg' },
    { value: '支', label: '支' },
    { value: '瓶', label: '瓶' },
    { value: '袋', label: '袋' },
    { value: '片', label: '片' },
    { value: '粒', label: '粒' },
    { value: 'IU', label: 'IU' }
  ],
  drug_route: [
    { value: 'ivg', label: '静滴' },
    { value: 'ibn', label: '静推' },
    { value: 'ivdrip', label: '静脉滴注' },
    { value: 'iv', label: '静脉注射' },
    { value: 'im', label: '肌注' },
    { value: 'sc', label: '皮下注射' },
    { value: 'po', label: '口服' },
    { value: '外用', label: '外用' }
  ],
  diagnosis: [
    { value: '胃癌术后', label: '胃癌术后' },
    { value: '胆囊结石伴急性胆囊炎', label: '胆囊结石伴急性胆囊炎' },
    { value: '急性心肌梗死合并心力衰竭', label: '急性心肌梗死合并心力衰竭' },
    { value: '高血压脑出血恢复期', label: '高血压脑出血恢复期' },
    { value: '2型糖尿病', label: '2型糖尿病' },
    { value: '慢性阻塞性肺疾病急性加重', label: '慢性阻塞性肺疾病急性加重' },
    { value: '急性胰腺炎', label: '急性胰腺炎' },
    { value: '肠梗阻', label: '肠梗阻' },
    { value: '肝硬化失代偿期', label: '肝硬化失代偿期' },
    { value: '泌尿系结石', label: '泌尿系结石' },
    { value: '肺部感染', label: '肺部感染' },
    { value: '脑梗死', label: '脑梗死' }
  ]
};

/** 已加载到内存的字典（含接口返回结果） */
const cache = reactive<Record<string, DictOption[]>>({});
const inflight = new Map<string, Promise<void>>();

// 独立实例：字典读取失败时静默回退默认值，不触发全局错误提示
const http = axios.create({ baseURL: '/api/v1', timeout: 8000 });

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token');
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  const activeHospitalId = localStorage.getItem('active_hospital_id');
  if (activeHospitalId && activeHospitalId !== '0') {
    config.headers['X-Hospital-Id'] = activeHospitalId;
  }
  return config;
});

export function dictOptions(code: string): DictOption[] {
  const cached = cache[code];
  if (cached && cached.length) {
    return cached;
  }
  return DICT_DEFAULTS[code] || [];
}

export function dictLabel(code: string, value?: string | number | null, fallback = '-'): string {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }
  const key = String(value);
  const hit = dictOptions(code).find(o => String(o.value) === key);
  return hit ? hit.label : key;
}

/** 某些字典的存储值是数字（如 1/0），按值匹配时统一转字符串 */
export function dictLabelOf(code: string, value: string | number | null | undefined, fallback = '-'): string {
  return dictLabel(code, value, fallback);
}

/**
 * 批量拉取字典，只请求尚未缓存的编码
 */
export function loadDicts(codes: string[], force = false): Promise<void> {
  const need = Array.from(new Set(codes)).filter(code => {
    if (!code) return false;
    return force || !(cache[code] && cache[code].length);
  });
  if (!need.length) {
    // 全部命中缓存时补一次默认值，避免空字典永远拉不到
    codes.forEach(code => {
      if (!cache[code]) cache[code] = DICT_DEFAULTS[code] || [];
    });
    return Promise.resolve();
  }

  const key = need.slice().sort().join(',');
  const running = inflight.get(key);
  if (running) {
    return running;
  }

  const task = (async () => {
    try {
      const res = await http.get('/dict/batch', { params: { codes: need.join(',') } });
      const payload = (res.data && res.data.data) || {};
      need.forEach(code => {
        const items = payload[code];
        cache[code] = items && items.length ? items : (DICT_DEFAULTS[code] || []);
      });
    } catch (e) {
      // 后端字典表未初始化 / 网络异常：用内置默认值兜底，页面不受影响
      need.forEach(code => {
        if (!cache[code] || !cache[code].length) {
          cache[code] = DICT_DEFAULTS[code] || [];
        }
      });
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, task);
  return task;
}

/**
 * 页面级字典钩子：const { options, label, reload } = useDict('nursing_level')
 * options(code) 直接用于 v-for 渲染下拉项
 */
export function useDict(...codes: string[]) {
  const state = reactive<Record<string, DictOption[]>>({});
  const sync = () => {
    codes.forEach(code => {
      state[code] = dictOptions(code);
    });
  };
  sync();

  const reload = () => loadDicts(codes, true).then(() => {
    codes.forEach(code => {
      state[code] = dictOptions(code);
    });
  });

  loadDicts(codes).then(() => {
    codes.forEach(code => {
      state[code] = dictOptions(code);
    });
  });

  const options = (code?: string): DictOption[] => {
    const key = code || codes[0];
    return state[key] || dictOptions(key);
  };

  const label = (code: string, value?: string | number | null, fallback = '-') => {
    if (value === null || value === undefined || value === '') return fallback;
    const key = String(value);
    const hit = options(code).find(o => String(o.value) === key);
    return hit ? hit.label : key;
  };

  return { dicts: state, options, label, reload };
}
