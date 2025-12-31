
import React from 'react';
import { EvaluationStandard } from './types';

export const DEFAULT_STANDARD: EvaluationStandard = {
  id: 'std-36-guide-health-v2',
  name: '3-6岁指南-健康领域标准(2024)',
  version: '2.0',
  metrics: [
    // 粗大动作 (Gross Motor)
    { key: 'walk', label: '走(协调/姿态)', unit: '分', icon: '🚶', description: '评估行走时的步态稳健度与上下肢协调性', thresholds: { excellent: 5, pass: 3 } },
    { key: 'run', label: '跑(10米/20米)', unit: '秒', icon: '🏃', description: '评估位移速度与爆发力（用时越短越好）', thresholds: { excellent: 3.5, pass: 5.5 } },
    { key: 'jump', label: '跳(立定跳远)', unit: '厘米', icon: '🚀', description: '评估下肢爆发力与动作协调', thresholds: { excellent: 130, pass: 80 } },
    { key: 'balance', label: '平衡(单脚站立)', unit: '秒', icon: '⚖️', description: '评估前庭平衡机能与身体稳定性', thresholds: { excellent: 20, pass: 5 } },
    { key: 'throw', label: '投掷(网球远投)', unit: '米', icon: '⚾', description: '评估上肢力量与投掷动作规范', thresholds: { excellent: 8, pass: 4 } },
    { key: 'climb', label: '攀爬(综合表现)', unit: '分', icon: '🧗', description: '评估全身协调与克服重力的能力', thresholds: { excellent: 5, pass: 3 } },
    
    // 精细动作 (Fine Motor)
    { key: 'handEye', label: '手眼协调(穿珠/投准)', unit: '分', icon: '🎯', description: '评估视觉与手部动作的精准配合', thresholds: { excellent: 5, pass: 3 } },
    { key: 'grip', label: '抓握能力(握力)', unit: '公斤', icon: '✊', description: '评估手部小肌肉群力量', thresholds: { excellent: 12, pass: 6 } },
    { key: 'toolUse', label: '工具使用(剪纸/筷子)', unit: '分', icon: '✂️', description: '评估精细肌肉控制与工具操作技巧', thresholds: { excellent: 5, pass: 3 } },

    // 身体素质 (Physical Fitness)
    { key: 'strength', label: '力量(仰卧起坐)', unit: '个', icon: '🏋️', description: '评估躯干核心肌肉耐力', thresholds: { excellent: 15, pass: 5 } },
    { key: 'speed', label: '速度(折返跑)', unit: '秒', icon: '⚡', description: '评估身体变向与神经反射速度', thresholds: { excellent: 12, pass: 18 } },
    { key: 'endurance', label: '耐力(持久跑)', unit: '分', icon: '💓', description: '评估心肺功能与意志品质', thresholds: { excellent: 5, pass: 3 } },
    { key: 'flexibility', label: '柔韧性(体前屈)', unit: '厘米', icon: '🧘', description: '评估肌肉、韧带及关节的伸展性', thresholds: { excellent: 15, pass: 5 } }
  ]
};

export const ICONS = {
  Dashboard: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>
  ),
  Users: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
  ),
  FileUp: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 16.2A4.5 4.5 0 0 0 17.5 8h-1.8A7 7 0 1 0 4 14.9"/><polyline points="12 12 12 21"/><polyline points="9 15 12 12 15 15"/></svg>
  ),
  Settings: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
  ),
  Activity: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
  ),
  BookOpen: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
  )
};
