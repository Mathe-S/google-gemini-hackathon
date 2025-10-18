import React from 'react';
import type { Insight } from '~/types/meeting';
import { ChartBarIcon, FaceSmileIcon, LightBulbIcon } from './IconComponents';

interface InsightsPanelProps {
  insights: Insight | null;
}

const sentimentStyles = {
  Positive: 'bg-green-500/20 text-green-300 border-green-500',
  Neutral: 'bg-gray-500/20 text-gray-300 border-gray-500',
  Negative: 'bg-red-500/20 text-red-300 border-red-500',
  Mixed: 'bg-yellow-500/20 text-yellow-300 border-yellow-500',
};

const attentionStyles = {
    High: { width: '100%', color: 'bg-green-400' },
    Medium: { width: '66%', color: 'bg-yellow-400' },
    Low: { width: '33%', color: 'bg-red-400' },
}

const InsightCard: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({ icon, title, children }) => (
    <div className="flex items-start gap-4">
      <div className="bg-gray-700 p-2 rounded-full text-cyan-400">{icon}</div>
      <div>
        <h4 className="font-semibold text-gray-400">{title}</h4>
        <div className="text-lg font-medium text-white">{children}</div>
      </div>
    </div>
);

export const InsightsPanel: React.FC<InsightsPanelProps> = ({ insights }) => {
  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <h3 className="text-xl font-semibold mb-4 text-cyan-400">Real-time Insights</h3>
      {insights ? (
        <div className="space-y-6">
          <InsightCard icon={<ChartBarIcon />} title="Overall Sentiment">
            <span className={`px-3 py-1 text-sm font-bold rounded-full border ${sentimentStyles[insights.sentiment] || sentimentStyles.Neutral}`}>
                {insights.sentiment}
            </span>
          </InsightCard>

          <InsightCard icon={<FaceSmileIcon />} title="Detected Emotions">
            <div className="flex flex-wrap gap-2">
              {insights.emotions.length > 0 ? insights.emotions.map((emotion, i) => (
                <span key={i} className="px-3 py-1 text-sm bg-gray-700 rounded-full capitalize">{emotion}</span>
              )) : <span className="text-gray-400">None detected</span>}
            </div>
          </InsightCard>

          <InsightCard icon={<LightBulbIcon />} title="Attention Level">
            <div className="w-full bg-gray-700 rounded-full h-4 mt-1">
                <div
                    className={`h-4 rounded-full transition-all duration-500 ${attentionStyles[insights.attention]?.color || 'bg-gray-500'}`}
                    style={{ width: attentionStyles[insights.attention]?.width || '0%' }}
                ></div>
            </div>
          </InsightCard>

        </div>
      ) : (
        <div className="text-center py-8 text-gray-500">
          <p>Awaiting data to generate insights...</p>
        </div>
      )}
    </div>
  );
};
