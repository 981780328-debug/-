
export type Gender = '男' | '女';
export type Role = 'MANAGER' | 'TEACHER';
export type Grade = '小班' | '中班' | '大班';

export interface User {
  id: string;
  username: string;
  password?: string;
  role: Role;
  assignedClass?: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  headTeacherId?: string;
  grade: Grade; // 新增年级字段
}

export interface MetricDefinition {
  key: string;
  label: string;
  unit: string;
  icon: string;
  description: string;
  thresholds: {
    excellent: number;
    pass: number;
  };
}

export interface EvaluationStandard {
  id: string;
  name: string;
  version: string;
  metrics: MetricDefinition[];
}

export interface Student {
  id: string;
  name: string;
  gender: Gender;
  birthDate: string;
  className: string;
  grade: Grade; // 新增年级字段，用于匹配指南要求
}

export interface ObservationRecord {
  id: string;
  studentId: string;
  date: string;
  standardId: string;
  metrics: Record<string, number>;
}

export interface GameScheme {
  id: string;
  title: string;
  targetSkill: string;
  gameplay: string;
  materials: string[];
  differentiation: string;
  curriculumSource: string;
}
