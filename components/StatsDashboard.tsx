import React, { useMemo, useState } from 'react';
import { Photo } from '../types';
import { analyzePortfolioStyle, confirmAITransfer } from '../services/deepseekService';
import { BarChart3, PieChart, TrendingUp, Sparkles, Hash, Award, Camera } from 'lucide-react';

interface StatsDashboardProps {
  photos: Photo[];
}

export const StatsDashboard: React.FC<StatsDashboardProps> = ({ photos }) => {
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const stats = useMemo(() => {
    const total = photos.length;
    const avgScore = total > 0 ? (photos.reduce((acc, p) => acc + (p.score || 0), 0) / total).toFixed(1) : 0;
    
    const tagCounts = new Map<string, number>();
    photos.forEach(p => p.tags.forEach(t => tagCounts.set(t, (tagCounts.get(t) || 0) + 1)));
    const topTags = Array.from(tagCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    return { total, avgScore, topTags, tagList: Array.from(tagCounts.keys()), titles: photos.map(p => p.title) };
  }, [photos]);

  const handleAnalyze = async () => {
    if (loading || photos.length === 0 || !(await confirmAITransfer('作品的标题和标签（不发送照片）'))) return;
    setLoading(true); setError('');
    try { setAnalysis(await analyzePortfolioStyle(stats.tagList, stats.titles)); }
    catch (e) { setError(e instanceof Error ? e.message : '分析失败'); }
    finally { setLoading(false); }
  };

  if (photos.length === 0) {
    return (
       <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
           <BarChart3 size={48} className="text-skin-muted mb-4" />
           <h2 className="text-2xl font-bold text-skin-text mb-2">暂无数据</h2>
           <p className="text-skin-muted">上传照片后查看分析报告。</p>
       </div>
    );
 }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in pb-12">
        <h2 className="text-2xl font-bold text-skin-text mb-6 flex items-center gap-2">
            <TrendingUp className="text-orange-500" /> 数据洞察
        </h2>

        {/* Key Metrics Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-skin-card border border-skin-border p-6 rounded-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                    <Camera size={64} className="text-skin-text" />
                </div>
                <p className="text-skin-muted text-sm font-medium uppercase tracking-wider">总作品数</p>
                <p className="text-4xl font-bold text-skin-text mt-2">{stats.total}</p>
            </div>

            <div className="bg-skin-card border border-skin-border p-6 rounded-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                    <Award size={64} className="text-skin-text" />
                </div>
                <p className="text-skin-muted text-sm font-medium uppercase tracking-wider">平均 AI 评分</p>
                <div className="flex items-end gap-2 mt-2">
                    <p className="text-4xl font-bold text-orange-500">{stats.avgScore}</p>
                    <p className="text-skin-muted mb-1">/ 100</p>
                </div>
            </div>

            <div className="bg-skin-card border border-skin-border p-6 rounded-2xl relative overflow-hidden group">
                 <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                    <Hash size={64} className="text-skin-text" />
                </div>
                <p className="text-skin-muted text-sm font-medium uppercase tracking-wider">热门标签 TOP 1</p>
                <p className="text-4xl font-bold text-skin-text mt-2 truncate">
                    #{stats.topTags[0]?.[0] || '无'}
                </p>
            </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Tags Chart */}
            <div className="bg-skin-card border border-skin-border p-6 rounded-2xl">
                <h3 className="text-lg font-semibold text-skin-text mb-6 flex items-center gap-2">
                    <PieChart size={18} /> 常用题材分布
                </h3>
                <div className="space-y-4">
                    {stats.topTags.map(([tag, count], idx) => (
                        <div key={tag} className="flex items-center gap-4">
                            <span className="w-8 text-skin-muted font-mono text-sm">0{idx + 1}</span>
                            <div className="flex-1">
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="text-skin-text">#{tag}</span>
                                    <span className="text-skin-muted">{count} 张</span>
                                </div>
                                <div className="h-2 bg-skin-element rounded-full overflow-hidden">
                                    <div 
                                        className="h-full bg-gradient-to-r from-orange-500 to-rose-500 rounded-full"
                                        style={{ width: `${(count / stats.topTags[0][1]) * 100}%` }}
                                    ></div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* AI Style Analysis */}
            <div className="bg-skin-card border border-skin-border p-6 rounded-2xl flex flex-col">
                <div className="flex justify-between items-start mb-6">
                    <h3 className="text-lg font-semibold text-skin-text flex items-center gap-2">
                        <Sparkles size={18} className="text-orange-500" /> AI 风格报告
                    </h3>
                    <button 
                        onClick={handleAnalyze}
                        disabled={loading}
                        className="text-xs bg-skin-element hover:bg-skin-border px-3 py-1.5 rounded-full text-skin-text transition-colors"
                    >
                        {analysis ? '重新分析' : '开始分析'}
                    </button>
                </div>
                
                <div className="flex-1 rounded-xl bg-skin-base/50 border border-skin-border/50 p-6 flex items-center justify-center">
                    {error && <p role="alert" className="text-red-500">{error}</p>}
                    {loading ? (
                        <div className="flex flex-col items-center gap-3">
                            <div className="w-8 h-8 border-2 border-skin-border border-t-orange-500 rounded-full animate-spin"></div>
                            <span className="text-skin-muted text-sm">DeepSeek 正在分析标题与标签…</span>
                        </div>
                    ) : analysis ? (
                        <div className="prose prose-sm prose-stone text-skin-text">
                            <p className="leading-relaxed">{analysis}</p>
                        </div>
                    ) : (
                        <div className="text-center text-skin-muted">
                            <p>点击分析按钮</p>
                            <p className="text-sm mt-1">根据标题与标签总结题材倾向（不看原图）</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    </div>
  );
};