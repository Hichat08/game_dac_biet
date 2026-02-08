
import { GoogleGenAI } from "@google/genai";

export const getGeminiCommentary = async (
  total: number,
  resultType: string,
  players: { name: string; prediction: string | null; isWin: boolean }[]
): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });
    
    const winners = players.filter(p => p.isWin).map(p => p.name);
    const losers = players.filter(p => !p.isWin).map(p => p.name);
    
    const context = `
      Kết quả: ${resultType} (${total} điểm).
      Người thắng (An toàn): ${winners.join(", ") || "Không có ai"}.
      Người thua (Uống 1 chén): ${losers.join(", ") || "Không có ai"}.
    `;

    const prompt = `
      Bạn là một Dealer (người chia bài) lầy lội trong sòng bài nhậu "Tài Xỉu Online".
      Hãy bình luận về kết quả này bằng tiếng Việt, cực kỳ ngắn gọn (dưới 15 từ).
      Nếu có người thua, hãy gọi tên họ ra và "cà khịa" bắt họ uống.
      Nếu ai cũng thắng, hãy tỏ vẻ thất vọng vì không được thấy ai uống.
      Sử dụng ngôn ngữ gen Z, hài hước, mỉa mai.
      ${context}
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        temperature: 1,
      }
    });

    return response.text || "Thắng làm vua, thua làm... 1 chén!";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Cạn ly vì tình anh em!";
  }
};
