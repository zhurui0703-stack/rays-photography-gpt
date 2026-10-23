export interface DetailedScore {
  composition: number; // 构图设计
  lighting: number;    // 光影运用
  details: number;     // 细节质感
  atmosphere: number;  // 氛围营造
}

export interface Comment {
  id: string;
  text: string;
  timestamp: number;
  userId: string; // To identify the author for deletion
  userName: string;
}

export interface Photo {
  id: string;
  url: string;
  title: string;
  description: string;
  userDescription?: string; // 摄影师自述
  tags: string[];
  timestamp: number;
  fileSize?: string;
  mimeType?: string;
  dimensions?: string;
  score?: number; // 总分 (保持兼容)
  detailedScore?: DetailedScore; // 详细评分
  comments: Comment[]; // 评论列表
}

export type UploadStatus = 'idle' | 'analyzing' | 'complete' | 'error';

export interface AIAnalysisResult {
  title: string;
  description: string;
  tags: string[];
  score: number;
  detailedScore: DetailedScore;
}

export interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
}