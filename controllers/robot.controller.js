const util = require('util');
const cloudinary = require('../config/cloudinary');
const RobotData = require('../models/RobotData');

const determineRisk = (waterLogging, pothole) => {
  if (waterLogging && pothole) return 'high';
  if (waterLogging || pothole) return 'medium';
  return 'low';
};

const serializeError = (err) => {
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  try {
    return JSON.stringify(err, Object.getOwnPropertyNames(err), 2);
  } catch (_err) {
    try {
      return util.inspect(err, { depth: null, colors: false });
    } catch (__err) {
      return String(err);
    }
  }
};

const ensureDataUri = (imageData) => {
  if (!imageData || typeof imageData !== 'string') return null;
  if (imageData.startsWith('data:image/')) return imageData;
  return `data:image/jpeg;base64,${imageData}`;
};

const uploadBase64ToCloudinary = async (imageData) => {
  const dataUri = ensureDataUri(imageData.trim());
  return await cloudinary.uploader.upload(dataUri, {
    folder: 'smartroadsense',
    resource_type: 'image'
  });
};

const parseBool = (text, pattern, fallback = false) => {
  if (!text) return fallback;
  const match = text.match(pattern);
  if (!match) return fallback;
  const value = match[1].toLowerCase();
  return value === 'true' || value === 'yes' || value === '1';
};

const parseNumber = (text, pattern, fallback = 0) => {
  if (!text) return fallback;
  const match = text.match(pattern);
  if (!match) return fallback;
  const value = parseFloat(match[1]);
  return Number.isFinite(value) ? value : fallback;
};

const tryParseJson = (text) => {
  if (!text || typeof text !== 'string') return null;
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    return JSON.parse(jsonMatch[0]);
  } catch (_err) {
    return null;
  }
};

// Fetch a remote image (e.g. a Cloudinary URL) and convert it to base64
// so it can be sent to Gemini as inline_data.
const fetchImageAsBase64 = async (imageUrl) => {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to download image for analysis: ${response.status} ${response.statusText}`);
  }
  const contentType = response.headers.get('content-type') || 'image/jpeg';
  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  return { base64, mimeType: contentType.split(';')[0] };
};

// Correct response shape for Gemini's generateContent endpoint:
// result.candidates[0].content.parts[].text
const extractGeminiText = (result) => {
  if (!result) return null;
  const candidates = result.candidates;
  if (Array.isArray(candidates)) {
    for (const candidate of candidates) {
      const parts = candidate?.content?.parts;
      if (Array.isArray(parts)) {
        for (const part of parts) {
          if (typeof part.text === 'string' && part.text.trim()) return part.text;
        }
      }
    }
  }
  return null;
};

const geminiAnalyzeImage = async ({ imageUrl, location, lat, lng }) => {
  const apiKey = process.env.GOOGLE_API_KEY;
  const model = process.env.GOOGLE_GEMINI_MODEL || 'gemini-1.5-flash';
  if (!apiKey) {
    throw new Error('Google Gemini API key is required. Set GOOGLE_API_KEY.');
  }

  const baseUrl = process.env.GOOGLE_GEMINI_URL || 'https://generativelanguage.googleapis.com';
  const endpoint = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = `You are a street-hazard inspector. Analyze the attached image and answer with JSON only. Do not include any explanation. Return fields: waterLogging (true/false), pothole (true/false), waterLevel (cm), potholeDepth (cm), confidence (0-1).`;

  // Gemini's generateContent needs the actual image bytes (inline_data), not a remote URL.
  const { base64, mimeType } = await fetchImageAsBase64(imageUrl);

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          { text: `Location: ${location || 'Unknown'}. Coordinates: ${lat != null ? lat : 'N/A'}, ${lng != null ? lng : 'N/A'}.` },
          { inline_data: { mime_type: mimeType, data: base64 } }
        ]
      }
    ],
    generationConfig: {
      responseMimeType: 'application/json'
    }
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const responseText = await response.text();
  if (!response.ok) {
    console.error('Gemini request failed', { endpoint, status: response.status, responseText });
    throw new Error(`Gemini API error ${response.status}: ${responseText}`);
  }

  let result;
  try {
    result = JSON.parse(responseText);
  } catch (err) {
    throw new Error(`Gemini response parse failed: ${err.message}. Response: ${responseText}`);
  }

  const rawText = extractGeminiText(result) || JSON.stringify(result);
  const parsed = tryParseJson(rawText) || {
    waterLogging: parseBool(rawText, /water\s*logging[^\S\r\n]*[:=]?\s*(true|false|yes|no|1|0)/i, false),
    pothole: parseBool(rawText, /pothole[^\S\r\n]*[:=]?\s*(true|false|yes|no|1|0)/i, false),
    waterLevel: parseNumber(rawText, /water\s*level[^\S\r\n]*[:=]?\s*(\d+(?:\.\d+)?)/i, 0),
    potholeDepth: parseNumber(rawText, /pothole[^\S\r\n]*(?:depth)?[^\S\r\n]*[:=]?\s*(\d+(?:\.\d+)?)/i, 0),
    confidence: parseNumber(rawText, /confidence[^\S\r\n]*[:=]?\s*(\d+(?:\.\d+)?)/i, 0.8)
  };

  return {
    waterLogging: !!parsed.waterLogging,
    pothole: !!parsed.pothole,
    waterLevel: Number(parsed.waterLevel) || (parsed.waterLogging ? 10 : 0),
    potholeDepth: Number(parsed.potholeDepth) || (parsed.pothole ? 8 : 0),
    confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.8)),
    source: 'gemini'
  };
};

const analyzeImageWithAi = async ({ imageUrl, location, lat, lng }) => {
  if (process.env.GOOGLE_API_KEY) {
    return geminiAnalyzeImage({ imageUrl, location, lat, lng });
  }

  if (process.env.IMAGE_AI_API_URL) {
    const payload = {
      imageUrl,
      location,
      lat,
      lng
    };

    const response = await fetch(process.env.IMAGE_AI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.IMAGE_AI_API_KEY ? { Authorization: `Bearer ${process.env.IMAGE_AI_API_KEY}` } : {})
      },
      body: JSON.stringify(payload)
    });

    const text = await response.text();
    let result;

    try {
      result = JSON.parse(text);
    } catch (parseErr) {
      throw new Error(`AI response is not valid JSON: ${text}`);
    }

    if (!response.ok) {
      const errPayload = result && result.error !== undefined ? result.error : result;
      throw new Error(`AI detect error ${response.status}: ${serializeError(errPayload)}`);
    }

    return {
      waterLogging: !!result.waterLogging,
      pothole: !!result.pothole,
      waterLevel: typeof result.waterLevel === 'number' ? result.waterLevel : (result.waterLogging ? 10 : 0),
      potholeDepth: typeof result.potholeDepth === 'number' ? result.potholeDepth : (result.pothole ? 8 : 0),
      confidence: typeof result.confidence === 'number' ? result.confidence : 0.8,
      source: 'ai'
    };
  }

  const waterLogging = imageUrl.toLowerCase().includes('water') || Math.random() < 0.45;
  const pothole = imageUrl.toLowerCase().includes('pothole') || Math.random() < 0.45;
  return {
    waterLogging,
    pothole,
    waterLevel: waterLogging ? Math.floor(Math.random() * 18) + 6 : 0,
    potholeDepth: pothole ? Math.floor(Math.random() * 15) + 2 : 0,
    confidence: 0.82,
    source: 'stub'
  };
};

exports.addRobotData = async (req, res) => {
  try {
    const d = await RobotData.create(req.body);
    res.json({ success: true, d });
  } catch (err) {
    res.json({ success: false, error: err.message });
  }
};

// Decides whether a detection counts as "hazardous" and therefore worth saving.
// Currently: either waterLogging OR pothole is enough to count as a hazard
// (this matches determineRisk's medium/high tiers). If you instead want to
// require BOTH water AND a pothole in the same shot before saving, change
// the '||' below to '&&'.
const isHazardous = (aiResult) => !!(aiResult.waterLogging || aiResult.pothole);

// Best-effort cleanup: removes an image from Cloudinary when we decide not
// to keep it, so non-hazard uploads don't pile up in storage either.
const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (err) {
    console.error('Failed to clean up non-hazard image from Cloudinary:', serializeError(err));
  }
};

exports.detectImage = async (req, res) => {
  try {
    const location = req.body.location || 'Unknown location';
    const lat = parseFloat(req.body.lat) || null;
    const lng = parseFloat(req.body.lng) || null;
    const description = req.body.description || 'AI image detection upload';

    let imageUrl = req.file ? req.file.path : null;
    // public_id is needed later if we decide to delete a non-hazard image.
    let cloudinaryPublicId = req.file ? (req.file.filename || req.file.public_id || null) : null;

    if (!imageUrl && req.body.imageData) {
      const uploadResult = await uploadBase64ToCloudinary(req.body.imageData);
      imageUrl = uploadResult.secure_url || uploadResult.url;
      cloudinaryPublicId = uploadResult.public_id || null;
    }

    if (!imageUrl) {
      return res.status(400).json({ success: false, error: 'Image file or imageData is required.' });
    }

    const aiResult = await analyzeImageWithAi({ imageUrl, location, lat, lng });
    const risk = determineRisk(aiResult.waterLogging, aiResult.pothole);
    const hazardous = isHazardous(aiResult);

    if (!hazardous) {
      // Not a hazard: don't write a RobotData record, and don't keep the
      // image around either, so storage doesn't fill up with routine footage.
      await deleteFromCloudinary(cloudinaryPublicId);

      return res.json({
        success: true,
        detected: false,
        aiResult,
        risk,
        saved: false,
        message: 'Data does not contain hazardous situation.'
      });
    }

    const saved = await RobotData.create({
      source: 'ai-image',
      location,
      lat,
      lng,
      description,
      image: imageUrl,
      potholeDepth: aiResult.pothole ? aiResult.potholeDepth : 0,
      waterLevel: aiResult.waterLogging ? aiResult.waterLevel : 0,
      risk,
      verified: true
    });

    res.json({
      success: true,
      detected: true,
      aiResult,
      risk,
      saved: true,
      record: { id: saved._id, location: saved.location },
      message: 'Robot image processed and saved.'
    });
  } catch (err) {
    console.error(err);
    const errorMessage = serializeError(err);
    res.status(500).json({ success: false, error: errorMessage });
  }
};

exports.getRobotData = async (req, res) => {
  const data = await RobotData.find().sort({ timestamp: -1 });
  res.json(data);
};