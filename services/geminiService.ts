import { AI_DISABLED_MESSAGE } from './aiAvailability';
import { GoogleGenAI, Type } from "@google/genai";
import { AIAnalysisResult } from "../types";

// Helper to convert blob URL to base64
const urlToBase64 = async (url: string): Promise<string> => {
  const response = await fetch(url);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export const analyzeImage = async (base64Image: string): Promise<AIAnalysisResult> => {
  if (!process.env.API_KEY) {
    // Offline upload remains available without making a network request.
    return {
      title: "未命名作品",
      description: "",
      tags: [],
      score: 0,
      detailedScore: { composition: 0, lighting: 0, details: 0, atmosphere: 0 }
    };
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
          {
            text: `你是一位专业的摄影策展人。请分析这张照片。
            请严格按照以下格式提供输出：
            Title: [一个充满创意和艺术感的中文标题，最多 6 个字]
            Description: [一段 2 句左右的中文艺术描述，评价构图、光影和氛围]
            Tags: [5 个用逗号分隔的中文标签]
            Scores: {"composition": [0-100], "lighting": [0-100], "details": [0-100], "atmosphere": [0-100]}
            不要包含任何其他文本或 markdown 格式。Scores 字段必须是合法的 JSON 对象。`
          }
        ]
      }
    });

    const text = response.text || "";
    const titleMatch = text.match(/Title:\s*(.+)/i);
    const descMatch = text.match(/Description:\s*(.+)/i);
    const tagsMatch = text.match(/Tags:\s*(.+)/i);
    const scoresMatch = text.match(/Scores:\s*(\{.*\})/i);

    const title = titleMatch ? titleMatch[1].trim() : "未命名瞬间";
    const description = descMatch ? descMatch[1].trim() : "一个美好的瞬间被定格。";
    const tagsString = tagsMatch ? tagsMatch[1].trim() : "摄影";
    
    let detailedScore = { composition: 80, lighting: 80, details: 80, atmosphere: 80 };
    if (scoresMatch) {
        try {
            detailedScore = JSON.parse(scoresMatch[1]);
        } catch (e) {
            console.error("Failed to parse scores JSON", e);
        }
    }
    
    // Calculate average score
    const totalScore = Math.round(
        (detailedScore.composition + detailedScore.lighting + detailedScore.details + detailedScore.atmosphere) / 4
    );

    const tags = tagsString.split(/,|，/).map(tag => tag.trim()).filter(tag => tag.length > 0);

    return { title, description, tags, score: totalScore, detailedScore };

  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return { 
        title: "已上传图片", 
        description: "一张上传的照片。", 
        tags: ["上传", "图片"], 
        score: 0,
        detailedScore: { composition: 0, lighting: 0, details: 0, atmosphere: 0 }
    };
  }
};

export const chatAboutPhoto = async (base64Image: string, prompt: string): Promise<string> => {
   if (!process.env.API_KEY) return AI_DISABLED_MESSAGE;
   const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
   try {
     const response = await ai.models.generateContent({
       model: 'gemini-2.5-flash-image',
       contents: {
         parts: [
            { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
            { text: `你是一位专业的摄影导师。请基于这张图片回答用户的问题。用户问题：${prompt}` }
         ]
       }
     });
     return response.text || "无法生成回复。";
   } catch (error) {
     console.error("Chat error", error);
     return "AI 服务暂时不可用。";
   }
}

export const generateStory = async (imageUrls: string[], genre: string = 'prose', length: string = 'medium'): Promise<{title: string, content: string}> => {
    if (!process.env.API_KEY || imageUrls.length === 0) return { title: "错误", content: "无法生成故事。" };
    
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // Define prompt style based on genre
    let styleInstruction = "";
    switch (genre) {
        case 'prose':
            styleInstruction = "请创作一篇情感细腻、文字优美、富有哲理的中文【散文】。";
            break;
        case 'fiction':
            styleInstruction = "请创作一个引人入胜、情节紧凑、具有画面感的中文【微小说】或短篇故事。";
            break;
        case 'poetry-cn':
            styleInstruction = "请创作一首意境深远、韵律优美的【中国现代诗】或【古风诗词】。";
            break;
        case 'poetry-western':
            styleInstruction = "请创作一首具有浪漫主义或象征主义色彩，风格类似【西方现代诗】（翻译腔风格）的诗歌。";
            break;
        case 'insights':
            styleInstruction = "请以摄影师的第一人称视角，撰写一篇专业的【摄影心得】。重点分享构图思路、光影分析、色彩运用以及拍摄时的创作意图。";
            break;
        case 'photo-story':
            styleInstruction = "请以第一人称口吻，讲述这组照片背后的【摄影故事】。侧重描述拍摄当下的环境氛围、捕捉瞬间的动机以及照片所记录的真实情感。";
            break;
        default:
            styleInstruction = "请创作一篇连贯的、充满诗意的短篇故事或摄影博文。";
    }

    let lengthInstruction = "";
    switch (length) {
        case 'short':
            lengthInstruction = "篇幅要求：非常精炼，字数限制在 50 字以内。";
            break;
        case 'medium':
            lengthInstruction = "篇幅要求：适中，字数控制在 100-150 字左右。";
            break;
        case 'long':
            lengthInstruction = "篇幅要求：丰富详实，字数在 300 字以上。";
            break;
        default:
            lengthInstruction = "篇幅要求：适中，100字左右。";
    }

    try {
        const parts = [];
        for (const url of imageUrls) {
            const base64 = await urlToBase64(url);
            parts.push({ inlineData: { mimeType: 'image/jpeg', data: base64 } });
        }
        
        parts.push({ 
            text: `你是一位杰出的文学创作者。请根据这一组照片，${styleInstruction}
            ${lengthInstruction}
            
            请严格只返回有效的 JSON 字符串，不要使用 Markdown 代码块（如 \`\`\`json）。
            格式要求：
            {
                "title": "文章标题",
                "content": "文章内容，请注意根据体裁调整分段和换行。只返回纯文本内容。"
            }` 
        });

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: parts }
        });
        
        let text = response.text || "{}";
        // Clean up markdown if the model returns it despite instructions
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();

        const json = JSON.parse(text);
        return {
            title: json.title || "光影故事",
            content: json.content || "无法生成内容。"
        };
    } catch (error) {
        console.error("Story gen error", error);
        return { title: "生成失败", content: "请稍后再试。" };
    }
};

export const analyzePortfolioStyle = async (tags: string[], titles: string[]): Promise<string> => {
    if (!process.env.API_KEY) return AI_DISABLED_MESSAGE;
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const prompt = `基于以下摄影作品的标签和标题，分析这位摄影师的艺术风格、擅长领域和情感基调。请用一段约 150 字的专业摄影评论风格的中文进行总结，态度鼓励且专业。
    
    标签: ${tags.slice(0, 50).join(', ')}
    标题: ${titles.slice(0, 20).join(', ')}`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt
        });
        return response.text || "无法分析风格。";
    } catch (error) {
        return "分析服务暂时不可用。";
    }
};