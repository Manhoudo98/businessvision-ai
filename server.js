import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import OpenAI from 'openai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini';
const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '20kb' }));
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use(express.static(__dirname));

const sectors = ['Tous les secteurs','Commerce','Agriculture','Services','Transformation','Immobilier et BTP','Numérique'];
const allowed = (value, list) => typeof value === 'string' && list.includes(value);
function validateProfile(p) {
  if (!p || typeof p !== 'object') return 'Profil manquant.';
  if (typeof p.country !== 'string' || p.country.length > 80 || !p.country.trim()) return 'Pays invalide.';
  if (typeof p.city !== 'string' || p.city.trim().length < 2 || p.city.length > 100) return 'Ville invalide.';
  if (!Number.isFinite(p.budget) || p.budget < 10000 || p.budget > 1_000_000_000) return 'Budget invalide.';
  if (!allowed(p.sector, sectors)) return 'Secteur invalide.';
  for (const key of ['experience','availability','workMode','goal']) {
    if (typeof p[key] !== 'string' || p[key].length > 100) return `Champ ${key} invalide.`;
  }
  return null;
}

const opportunitySchema = {
  type: 'object', additionalProperties: false,
  properties: {
    recommendations: { type: 'array', items: {
      type: 'object', additionalProperties: false,
      properties: {
        name: { type: 'string' }, sector: { type: 'string' }, min: { type: 'number' },
        estimated: { type: 'number' }, score: { type: 'number' }, desc: { type: 'string' },
        skills: { type: 'string' },
        costs: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { label: { type: 'string' }, share: { type: 'number' } }, required: ['label','share'] } },
        steps: { type: 'array', items: { type: 'string' } },
        risks: { type: 'array', items: { type: 'string' } }
      },
      required: ['name','sector','min','estimated','score','desc','skills','costs','steps','risks']
    } }
  }, required: ['recommendations']
};

app.get('/api/health', (_req, res) => res.json({ ok: true, aiConfigured: Boolean(openai), model: openai ? model : null }));

app.post('/api/analyze', async (req, res) => {
  const profile = req.body?.profile;
  const error = validateProfile(profile);
  if (error) return res.status(400).json({ error });
  if (!openai) return res.status(503).json({ error: 'L’IA n’est pas encore configurée. Ajoutez OPENAI_API_KEY dans le fichier .env, puis redémarrez le serveur.' });

  const system = `Tu es BusinessVision AI, un analyste prudent de création de petites entreprises en Afrique francophone. Réponds en français. Propose exactement cinq opportunités cohérentes avec le profil. N'invente jamais de prix fournisseurs, de statistiques de marché, de réglementation ou de demande locale vérifiée. Les montants sont des hypothèses de pré-étude en FCFA, pas des cotations actuelles : précise-le dans desc ou risks. Adapte les coûts au budget et garde une réserve réaliste. Les pourcentages de costs doivent totaliser exactement 1.0. min est le capital minimal estimé pour tester à petite échelle; estimated doit être inférieur ou égal au budget. score est un indice de compatibilité de 0 à 100, jamais une probabilité de réussite. Si le budget ne permet pas une activité, propose une version test plus petite ou une autre activité. N'affirme jamais qu'un investissement est garanti rentable. Inclue au moins une étape de validation terrain et les vérifications administratives/sanitaires/techniques utiles. Évite les activités illégales ou dangereuses.`;
  const user = `Profil de l'utilisateur : ${JSON.stringify(profile)}. Fournis cinq opportunités adaptées à ce budget, à cette ville et à cette disponibilité. Ne présente pas les hypothèses comme des données de marché vérifiées.`;
  try {
    const response = await openai.responses.create({
      model,
      input: [{ role: 'system', content: system }, { role: 'user', content: user }],
      text: { format: { type: 'json_schema', name: 'business_opportunities', strict: true, schema: opportunitySchema } },
      max_output_tokens: 5000
    });
    const raw = response.output_text;
    if (!raw) return res.status(502).json({ error: 'La réponse de l’IA est vide. Réessayez.' });
    const data = JSON.parse(raw);
    const recommendations = data.recommendations.slice(0, 5).map((idea) => {
      const sum = idea.costs.reduce((a, row) => a + Number(row.share), 0);
      if (Math.abs(sum - 1) > 0.03) throw new Error('Répartition budgétaire invalide');
      return {
        ...idea,
        costs: idea.costs.map(row => [row.label, row.share]),
        min: Math.max(10000, Math.round(Number(idea.min) || 10000)),
        estimated: Math.min(profile.budget, Math.max(10000, Math.round(Number(idea.estimated) || profile.budget))),
        score: Math.max(0, Math.min(100, Math.round(Number(idea.score) || 50)))
      };
    });
    if (recommendations.length !== 5) return res.status(502).json({ error: 'L’IA n’a pas produit cinq propositions. Réessayez.' });
    res.json({ recommendations, source: 'openai', model });
  } catch (err) {
    console.error('Erreur analyse IA:', err.message);
    res.status(502).json({ error: 'Impossible de générer les recommandations pour le moment. Vérifiez la configuration API et réessayez.' });
  }
});

app.post('/api/coach', async (req, res) => {
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  const profile = req.body?.profile;
  if (question.length < 2 || question.length > 2000) return res.status(400).json({ error: 'Votre question doit contenir entre 2 et 2 000 caractères.' });
  if (!openai) return res.status(503).json({ error: 'Le coach IA n’est pas configuré. Ajoutez votre clé OpenAI dans .env.' });
  try {
    const response = await openai.responses.create({
      model,
      input: [
        { role: 'system', content: 'Tu es le coach entrepreneurial de BusinessVision AI. Réponds en français, de façon claire, pratique et structurée. Pose une question de clarification si nécessaire. Distingue les faits des hypothèses. Ne prétends pas connaître les prix actuels, les fournisseurs ou la réglementation sans source. Ne garantis jamais de bénéfice et rappelle de tester la demande avant d’engager un capital important.' },
        { role: 'user', content: `Contexte utilisateur : ${JSON.stringify(profile || {})}\nQuestion : ${question}` }
      ],
      max_output_tokens: 900
    });
    res.json({ answer: response.output_text || 'Je n’ai pas pu formuler une réponse. Pouvez-vous reformuler ?' });
  } catch (err) {
    console.error('Erreur coach IA:', err.message);
    res.status(502).json({ error: 'Le coach IA est momentanément indisponible. Réessayez.' });
  }
});

app.listen(port, () => console.log(`BusinessVision AI disponible sur http://localhost:${port} | IA ${openai ? 'configurée' : 'non configurée'}`));
