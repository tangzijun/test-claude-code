export const MODELS = [
  // Anthropic
  { value: "anthropic/claude-sonnet-4-6", label: "Claude Sonnet 4.6", description: "能力与速度均衡，适合大多数任务" },
  { value: "anthropic/claude-sonnet-4-5", label: "Claude Sonnet 4.5", description: "上一代均衡模型，稳定可靠" },
  { value: "anthropic/claude-haiku-4-5", label: "Claude Haiku 4.5", description: "快速轻量，适合日常问答和简单任务" },
  // OpenAI
  { value: "openai/o4-mini", label: "o4 Mini", description: "推理型模型，擅长数学、逻辑和复杂推理" },
  // Google
  { value: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash", description: "Google 快速模型，均衡速度和质量，适合日常使用" },
  // DeepSeek
  { value: "deepseek/deepseek-r1", label: "DeepSeek R1", description: "深度推理模型，数学和代码能力突出" },
  // GLM (智谱)
  { value: "zai/glm-5", label: "GLM-5", description: "智谱旗舰，中文理解优秀，适合中文场景" },
  // Qwen (通义千问)
  { value: "alibaba/qwen3.5-plus", label: "Qwen 3.5 Plus", description: "通义千问旗舰，中文能力强，适合中文写作和对话" },
] as const;

export const DEFAULT_MODEL = "anthropic/claude-sonnet-4-5";
