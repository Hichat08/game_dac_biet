import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { config as loadEnv } from 'dotenv';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.join(__dirname, '..', '.env.local') });

const PORT = Number(process.env.PORT || 5174);
const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
const aiClient = apiKey ? new GoogleGenAI({ apiKey }) : null;

const state = {
  players: new Map(),
  values: [1, 1, 1],
  isRolling: false,
  phase: 'BETTING',
  timer: 30,
  history: [],
  aiComment: '',
  isLoadingAi: false
};

const randomDice = () => Math.floor(Math.random() * 6) + 1;

const createHistoryEntry = (values, comment, players) => {
  const total = values.reduce((a, b) => a + b, 0);
  const resultType = total >= 11 ? 'big' : 'small';
  const results = players.map(p => ({
    playerName: p.name,
    isWin: p.prediction === resultType
  }));

  return {
    id: Math.random().toString(36).slice(2, 11),
    values,
    total,
    results,
    summary: total >= 11 ? 'TÀI' : 'XỈU',
    comment,
    timestamp: new Date().toISOString()
  };
};

const getGeminiCommentary = async (total, resultType, players) => {
  if (!aiClient) {
    return 'Cạn ly vì tình anh em!';
  }

  try {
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

    const response = await aiClient.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: { temperature: 1 }
    });

    return response.text || 'Thắng làm vua, thua làm... 1 chén!';
  } catch (error) {
    console.error('Gemini Error:', error);
    return 'Cạn ly vì tình anh em!';
  }
};

const snapshot = () => ({
  players: Array.from(state.players.values()),
  values: state.values,
  isRolling: state.isRolling,
  phase: state.phase,
  timer: state.timer,
  history: state.history,
  aiComment: state.aiComment,
  isLoadingAi: state.isLoadingAi
});

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Destiny Dice WS server is running.');
});

const wss = new WebSocketServer({ server });

const broadcast = () => {
  const message = JSON.stringify({ type: 'state', payload: snapshot() });
  wss.clients.forEach(client => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
};

const resetForBetting = () => {
  state.phase = 'BETTING';
  state.timer = 30;
  state.aiComment = '';
  state.isLoadingAi = false;
  state.players.forEach(player => {
    player.prediction = null;
  });
  broadcast();
};

const startRoll = async () => {
  if (state.isRolling) return;
  state.phase = 'RESULT';
  state.timer = 10;
  state.isRolling = true;
  state.aiComment = '';
  state.isLoadingAi = false;
  broadcast();

  const rollDuration = 1800;
  const interval = 100;
  const startTime = Date.now();
  const rollTicker = setInterval(() => {
    state.values = [randomDice(), randomDice(), randomDice()];
    broadcast();
    if (Date.now() - startTime > rollDuration) {
      clearInterval(rollTicker);
      state.values = [randomDice(), randomDice(), randomDice()];
      state.isRolling = false;

      const total = state.values.reduce((a, b) => a + b, 0);
      const resultType = total >= 11 ? 'TÀI' : 'XỈU';
      const results = Array.from(state.players.values()).map(p => ({
        name: p.name,
        prediction: p.prediction,
        isWin: p.prediction === (total >= 11 ? 'big' : 'small')
      }));

      state.isLoadingAi = true;
      broadcast();

      getGeminiCommentary(total, resultType, results).then(comment => {
        state.aiComment = comment;
        state.isLoadingAi = false;
        const entry = createHistoryEntry(state.values, comment, results);
        state.history = [entry, ...state.history].slice(0, 15);
        broadcast();
      });
    }
  }, interval);
};

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'state', payload: snapshot() }));

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data.toString());
      if (message.type === 'join') {
        const { id, name } = message.payload || {};
        if (!id || !name) return;
        ws.clientId = id;
        const existing = state.players.get(id);
        state.players.set(id, {
          id,
          name,
          prediction: state.phase === 'BETTING' ? (existing?.prediction ?? null) : null,
          isReady: false
        });
        broadcast();
      }

      if (message.type === 'prediction') {
        if (state.phase !== 'BETTING') return;
        const { id, prediction } = message.payload || {};
        const player = state.players.get(id);
        if (!player) return;
        player.prediction = prediction;
        broadcast();
      }
    } catch (error) {
      console.error('WS message error:', error);
    }
  });

  ws.on('close', () => {
    if (ws.clientId && state.players.has(ws.clientId)) {
      state.players.delete(ws.clientId);
      broadcast();
    }
  });
});

setInterval(() => {
  state.timer -= 1;
  if (state.timer <= 0) {
    if (state.phase === 'BETTING') {
      startRoll();
    } else {
      resetForBetting();
    }
  } else {
    broadcast();
  }
}, 1000);

server.listen(PORT, () => {
  console.log(`WS server listening on :${PORT}`);
});
