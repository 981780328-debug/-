
import React from 'react';
import { EvaluationStandard } from './types';

export const DEFAULT_STANDARD: EvaluationStandard = {
  id: 'std-outdoor-loop-v1',
  name: '户外大循环（体能）分层评估标准',
  version: '1.0',
  metrics: [
    // 平衡能力
    { key: 'balance_5m', label: '5M平衡木行走', unit: '秒', icon: '⚖️', description: '评估在5M平衡木上行走的用时（用时越短越好）', thresholds: { excellent: 10, pass: 20 } },
    
    // 协调能力
    { key: 'throw_sandbag', label: '沙包投掷(向前)', unit: '米', icon: '⚾', description: '评估上肢力量与投掷动作协调性', thresholds: { excellent: 4, pass: 2 } },
    { key: 'climb_2m', label: '2M高攀爬架上下', unit: '秒', icon: '🧗', description: '评估全身协调与克服重力的能力（用时越短越好）', thresholds: { excellent: 15, pass: 30 } },
    
    // 灵敏度
    { key: 'shuttle_run_10m', label: '10M折返跑', unit: '秒', icon: '⚡', description: '评估身体变向与神经反射速度（用时越短越好）', thresholds: { excellent: 7.5, pass: 12 } },
    { key: 'jump_obstacle_5m', label: '5M障碍物跳跃', unit: '秒', icon: '🚀', description: '评估连续跳跃与躲避障碍的灵敏度（用时越短越好）', thresholds: { excellent: 10, pass: 20 } },
    
    // 肌肉力量
    { key: 'standing_jump', label: '立定跳远', unit: '米', icon: '🦘', description: '评估下肢爆发力与动作协调', thresholds: { excellent: 0.8, pass: 0.4 } },
    { key: 'hang_time', label: '悬垂时长', unit: '秒', icon: '✊', description: '评估上肢及手部握力持久度', thresholds: { excellent: 20, pass: 10 } },
    { key: 'plank_time', label: '平板撑时长', unit: '秒', icon: '🏋️', description: '评估躯干核心肌肉耐力', thresholds: { excellent: 15, pass: 5 } },
    { key: 'grip_strength', label: '握力', unit: 'kg', icon: '💪', description: '评估手部小肌肉群绝对力量', thresholds: { excellent: 10, pass: 5 } }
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
