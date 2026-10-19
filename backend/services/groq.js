let currentKeyIndex = 0;

/**
 * Rotates through the configured GROQ_API_KEYS or GROQ_API_KEY (comma-separated list) to distribute request loads.
 */
export const getNextApiKey = () => {
  const keysStr = process.env.GROQ_API_KEYS || process.env.GROQ_API_KEY || '';
  const keys = keysStr.split(',').map(k => k.trim()).filter(Boolean);
  if (keys.length === 0) {
    throw new Error('No Groq API keys configured. Please add GROQ_API_KEYS or GROQ_API_KEY to your env/variables');
  }
  const key = keys[currentKeyIndex];
  currentKeyIndex = (currentKeyIndex + 1) % keys.length;
  return key;
};

/**
 * Call the Groq chat completions API with a rotated API key.
 */
const callGroqAPI = async (payload) => {
  const apiKey = getNextApiKey();
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq API error (status ${res.status}): ${errText}`);
  }

  return res.json();
};

/**
 * Suggest hashtags and topics from text caption only.
 */
export const suggestFromText = async (caption) => {
  if (!caption || !caption.trim()) {
    return { hashtags: [], topics: [] };
  }

  const payload = {
    model: process.env.GROQ_TEXT_MODEL || 'qwen/qwen3.8-27b',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `You are an AI assistant analyzing social media captions. Extract the primary system topics (suggest 5 to 8 topics, lowercase, alphanumeric or hyphens, no special characters, e.g. web3, blockchain, account-abstraction) and suggest relevant user-facing hashtags (suggest 5 to 8 hashtags, must start with #, e.g. #web3, #ethereum). Output MUST be a valid JSON object matching this schema:
{
  "topics": ["topic1", "topic2"],
  "hashtags": ["#tag1", "#tag2"]
}`
      },
      {
        role: 'user',
        content: caption
      }
    ],
    temperature: 0.2
  };

  try {
    const data = await callGroqAPI(payload);
    const content = data.choices[0].message.content;
    const parsed = JSON.parse(content);
    return {
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.map(t => String(t).trim()) : [],
      topics: Array.isArray(parsed.topics) ? parsed.topics.map(t => String(t).toLowerCase().trim()) : []
    };
  } catch (err) {
    console.error('[Groq Service] suggestFromText failed:', err.message);
    return { hashtags: [], topics: [] };
  }
};

/**
 * Suggest caption, hashtags, topics, and altText from image and optional caption.
 */
export const suggestFromImage = async (imageUrl, caption = '') => {
  if (!imageUrl && !caption) {
    return { description: '', hashtags: [], topics: [], altText: '' };
  }

  // If imageUrl is present, attempt vision model first
  if (imageUrl) {
    const payload = {
      model: process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You are an AI vision assistant analyzing social media images. Provide a description (suggested caption, under 20 words), extract topics (suggest 5 to 8 system-facing topics, lowercase, alphanumeric/hyphens, e.g. web3, events, design), suggest hashtags (suggest 5 to 8 hashtags, must start with #, e.g. #blockchain), and generate a detailed altText for image accessibility. Output MUST be a valid JSON object matching this schema:
{
  "description": "suggested caption text",
  "topics": ["topic1", "topic2"],
  "hashtags": ["#tag1", "#tag2"],
  "altText": "alt text for accessibility"
}`
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Analyze this image. User provided caption: "${caption || 'none'}"`
            },
            {
              type: 'image_url',
              image_url: {
                url: imageUrl
              }
            }
          ]
        }
      ],
      temperature: 0.2
    };

    try {
      const data = await callGroqAPI(payload);
      const content = data.choices[0].message.content;
      const parsed = JSON.parse(content);
      return {
        description: String(parsed.description || '').trim(),
        hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.map(t => String(t).trim()) : [],
        topics: Array.isArray(parsed.topics) ? parsed.topics.map(t => String(t).toLowerCase().trim()) : [],
        altText: String(parsed.altText || '').trim()
      };
    } catch (err) {
      console.warn('[Groq Service] Vision request failed, falling back to text-based suggestions:', err.message);
    }
  }

  // Graceful fallback to text suggestions if image vision fails or is unsupported
  if (caption && caption.trim()) {
    const textRes = await suggestFromText(caption);
    return {
      description: '',
      hashtags: textRes.hashtags || [],
      topics: textRes.topics || [],
      altText: ''
    };
  }

  return { description: '', hashtags: [], topics: [], altText: '' };
};
