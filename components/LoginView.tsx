
import React, { useState } from 'react';
import { api } from '../src/api';

interface Props {
  onLoginSuccess: (data: any) => void;
}

const LoginView: React.FC<Props> = ({ onLoginSuccess }) => {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('请输入账号和密码');
      return;
    }
    setLoading(true);
    setError('');
    try {
      let data;
      if (isRegistering) {
        data = await api.auth.register({ email, password });
      } else {
        data = await api.auth.login({ email, password });
      }
      onLoginSuccess(data);
    } catch (err: any) {
      console.error(err);
      setError((isRegistering ? '注册失败：' : '登录失败：') + (err.message || ''));
    } finally {
      setLoading(false);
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
            &copy; 2026 KidoSport Analytics Engine
          </div>
        </div>

        {/* 右侧：登录表单区 */}
        <div className="p-12 flex flex-col justify-center">
          <div className="mb-10 text-center lg:text-left">
            <h2 className="text-3xl font-black text-slate-800 tracking-tight mb-2">
              {isRegistering ? '注册账号' : '系统登录'}
            </h2>
            <p className="text-slate-400 text-sm font-medium">
              {isRegistering ? '创建新账号以使用系统' : '使用账号或邮箱安全登录'}
            </p>
          </div>

          <div className="space-y-6">
            {error && (
              <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl text-xs font-bold border border-rose-100 animate-in fade-in slide-in-from-top-2">
                ⚠️ {error}
              </div>
            )}

            <form onSubmit={handleEmailAuth} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">账号 / 邮箱</label>
                <input 
                  type="text" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  placeholder="请输入登录账号"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">密码</label>
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  placeholder="••••••••"
                  required
                />
              </div>
              <button 
                type="submit"
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl font-black shadow-lg shadow-indigo-600/30 transition-all duration-300 transform hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : null}
                {loading ? '处理中...' : (isRegistering ? '注册' : '登录')}
              </button>
            </form>

            <div className="text-center mt-6">
              <button 
                onClick={() => setIsRegistering(!isRegistering)}
                className="text-indigo-600 hover:text-indigo-800 text-sm font-bold transition-colors"
              >
                {isRegistering ? '已有账号？返回登录' : '没有账号？点击注册'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginView;
