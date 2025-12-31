
import React, { useState } from 'react';
import { User } from '../types';

interface Props {
  users: User[];
  onLogin: (user: User) => void;
}

const LoginView: React.FC<Props> = ({ users, onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const user = users.find(u => u.username === username && u.password === password);
    if (user) {
      onLogin(user);
    } else {
      setError('账号或密码错误，请联系系统管理员。');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-50 flex items-center justify-center z-[100] p-6">
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-2 bg-white rounded-[48px] shadow-2xl overflow-hidden border border-slate-100">
        {/* 左侧：欢迎区 */}
        <div className="bg-slate-900 p-12 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
            <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M0 100 C 20 0 50 0 100 100" stroke="white" fill="transparent" strokeWidth="0.5" />
            </svg>
          </div>
          <div className="relative z-10">
            <div className="w-16 h-16 bg-indigo-500 rounded-2xl flex items-center justify-center text-3xl font-black mb-8 shadow-xl shadow-indigo-500/20">K</div>
            <h1 className="text-4xl font-black tracking-tighter leading-tight mb-4">
              KidoSport<br />
              <span className="text-indigo-400">幼儿运动分析系统</span>
            </h1>
            <p className="text-slate-400 font-medium leading-relaxed">
              基于《3-6岁儿童发展指南》的科学测评体系，为每一位幼儿生成个性化运动成长路径。
            </p>
          </div>
          <div className="relative z-10 text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">
            &copy; 2024 KidoSport Analytics Engine
          </div>
        </div>

        {/* 右侧：登录表单区 */}
        <div className="p-12 flex flex-col justify-center">
          <div className="mb-10 text-center lg:text-left">
            <h2 className="text-3xl font-black text-slate-800 tracking-tight mb-2">管理员/教师登录</h2>
            <p className="text-slate-400 text-sm font-medium">输入账号密码开启数字化评估之旅</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">登录账号</label>
              <input 
                type="text" 
                autoComplete="username"
                className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-transparent focus:border-indigo-500 focus:bg-white outline-none transition font-medium"
                placeholder="请输入用户名"
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError(''); }}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">访问密码</label>
              <input 
                type="password" 
                autoComplete="current-password"
                className="w-full p-4 bg-slate-50 rounded-2xl border-2 border-transparent focus:border-indigo-500 focus:bg-white outline-none transition font-medium"
                placeholder="请输入密码"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                required
              />
            </div>

            {error && (
              <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl text-xs font-bold border border-rose-100 animate-in fade-in slide-in-from-top-2">
                ⚠️ {error}
              </div>
            )}

            <button 
              type="submit"
              className="w-full bg-slate-900 hover:bg-indigo-600 text-white py-5 rounded-3xl font-black shadow-xl shadow-indigo-100 transition-all duration-300 transform hover:-translate-y-1 active:scale-95"
            >
              立即进入系统
            </button>
          </form>

          <div className="mt-12 pt-8 border-t border-slate-100 flex flex-col items-center gap-2">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">测试预览账号 (用户名/密码)</p>
            <div className="flex gap-2">
              <span className="text-[9px] bg-slate-100 px-2 py-1 rounded-full font-mono text-slate-600">系统总管 / 123456</span>
              <span className="text-[9px] bg-slate-100 px-2 py-1 rounded-full font-mono text-slate-600">张老师 / 123456</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginView;
