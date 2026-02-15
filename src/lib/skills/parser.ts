import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

export interface SkillMetadata {
  name: string;
  description?: string;
  model?: string;
  temperature?: number;
}

export interface ParsedSkillMd {
  metadata: SkillMetadata;
  instructions: string;
  raw: string;
}

export function parseSkillMd(content: string): ParsedSkillMd {
  const trimmed = content.trim();
  if (!trimmed.startsWith("---")) {
    return {
      metadata: { name: "Untitled" },
      instructions: trimmed,
      raw: content,
    };
  }

  const endIndex = trimmed.indexOf("---", 3);
  if (endIndex === -1) {
    return {
      metadata: { name: "Untitled" },
      instructions: trimmed,
      raw: content,
    };
  }

  const frontmatter = trimmed.slice(3, endIndex).trim();
  const body = trimmed.slice(endIndex + 3).trim();

  const metadata = parseYaml(frontmatter) as SkillMetadata;

  return {
    metadata: {
      name: metadata.name || "Untitled",
      description: metadata.description,
      model: metadata.model,
      temperature: metadata.temperature,
    },
    instructions: body,
    raw: content,
  };
}

export function serializeSkillMd(
  metadata: SkillMetadata,
  instructions: string
): string {
  const frontmatter: Record<string, unknown> = { name: metadata.name };
  if (metadata.description) frontmatter.description = metadata.description;
  if (metadata.model) frontmatter.model = metadata.model;
  if (metadata.temperature !== undefined)
    frontmatter.temperature = metadata.temperature;

  const yaml = stringifyYaml(frontmatter).trim();
  return `---\n${yaml}\n---\n\n${instructions.trim()}\n`;
}
