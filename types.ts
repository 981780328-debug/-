
export type Gender = '男' | '女';
export type Role = 'MANAGER' | 'TEACHER' | 'PARENT';
export type Grade = '小班' | '中班' | '大班';

export interface User {
  id: string;
  username: string;
  email?: string;
  role: Role;
  assignedClass?: string;
  assignedStudentIds?: string[]; // For parents to link to their children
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
  age?: number;
  height?: number;
  weight?: number;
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

export interface FitnessRecord {
  id: string;
  studentId: string;
  date: string;
  evaluatorId: string;
  // 平衡能力
  balanceBeam: number; // 5M平衡木 (S)
  // 协调能力
  sandbagThrow: number; // 沙包投掷 (M)
  climbingFrame: number; // 2M高攀爬架 (S)
  // 灵敏度
  shuttleRun: number; // 10M折返跑 (S)
  obstacleJump: number; // 5M障碍物跳跃 (S)
  // 肌肉力量
  standingLongJump: number; // 立定跳远 (M)
  hangingTime: number; // 悬垂时长 (S)
  plankTime: number; // 平板撑时长 (S)
  gripStrength: number; // 握力 (kg)
  // 定性评价
  dataAnalysis: string;
  teacherEvaluation: string;
  childSelfEval: string;
  parentFeedback: string;
}

export interface HomeExerciseLog {
  id: string;
  studentId: string;
  date: string;
  activityName: string;
  duration: number; // minutes
  notes?: string;
  mediaUrl?: string; // photo or video link
}

export interface LessonPlanSession {
  day: string;
  theme: string;
  warmUp: string;
  coreActivities: string[];
  coolDown: string;
  duration: string;
  equipment: string;
}

export interface WeeklyLessonPlan {
  title: string;
  targetWeakness: string;
  sessions: LessonPlanSession[];
}
