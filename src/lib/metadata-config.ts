import type { MetadataFieldType } from "./face-database";

/**
 * Predefined metadata field templates that users can add
 */
export interface MetadataTemplate {
  key: string;
  label: string;
  type: MetadataFieldType;
  icon: string; // Lucide icon name
  placeholder?: string;
  description?: string;
}

/**
 * Common metadata field templates
 */
export const METADATA_TEMPLATES: MetadataTemplate[] = [
  {
    key: "speaking_style",
    label: "Speaking Style",
    type: "multiline",
    icon: "MessageSquare",
    placeholder: "e.g., Direct and concise, Uses lots of metaphors...",
    description: "How this person typically communicates",
  },
  {
    key: "languages",
    label: "Languages",
    type: "tags",
    icon: "Languages",
    placeholder: "e.g., English, Spanish, Mandarin",
    description: "Languages they speak",
  },
  {
    key: "interests",
    label: "Interests",
    type: "tags",
    icon: "Heart",
    placeholder: "e.g., Photography, Hiking, AI",
    description: "Their hobbies and interests",
  },
  {
    key: "where_met",
    label: "Where We Met",
    type: "text",
    icon: "MapPin",
    placeholder: "e.g., Tech Conference 2024, Coffee shop",
    description: "Location or context where you first met",
  },
  {
    key: "birthday",
    label: "Birthday",
    type: "date",
    icon: "Cake",
    placeholder: "YYYY-MM-DD",
    description: "Their date of birth",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    type: "text",
    icon: "Linkedin",
    placeholder: "linkedin.com/in/username",
    description: "LinkedIn profile URL",
  },
  {
    key: "twitter",
    label: "Twitter/X",
    type: "text",
    icon: "Twitter",
    placeholder: "@username",
    description: "Twitter/X handle",
  },
  {
    key: "projects",
    label: "Projects",
    type: "tags",
    icon: "Folder",
    placeholder: "e.g., Project Alpha, Website Redesign",
    description: "Projects they're working on or involved with",
  },
  {
    key: "expertise",
    label: "Expertise",
    type: "tags",
    icon: "Award",
    placeholder: "e.g., Machine Learning, Product Design",
    description: "Areas of expertise",
  },
  {
    key: "relationship",
    label: "Relationship",
    type: "text",
    icon: "Users",
    placeholder: "e.g., Colleague, Friend, Mentor",
    description: "Your relationship with this person",
  },
  {
    key: "last_conversation",
    label: "Last Conversation Topic",
    type: "multiline",
    icon: "MessageCircle",
    placeholder: "What did you last discuss?",
    description: "Notes from your last conversation",
  },
  {
    key: "goals",
    label: "Goals",
    type: "tags",
    icon: "Target",
    placeholder: "e.g., Launch startup, Learn Spanish",
    description: "Their personal or professional goals",
  },
  {
    key: "timezone",
    label: "Timezone",
    type: "text",
    icon: "Clock",
    placeholder: "e.g., PST, EST, GMT+8",
    description: "Their timezone",
  },
  {
    key: "preferred_contact",
    label: "Preferred Contact Method",
    type: "text",
    icon: "Phone",
    placeholder: "e.g., Email, Slack, Text",
    description: "How they prefer to be contacted",
  },
];

/**
 * Get a template by key
 */
export function getMetadataTemplate(key: string): MetadataTemplate | undefined {
  return METADATA_TEMPLATES.find((t) => t.key === key);
}

/**
 * Get templates not yet used in a person's metadata
 */
export function getAvailableTemplates(
  existingKeys: string[],
): MetadataTemplate[] {
  return METADATA_TEMPLATES.filter((t) => !existingKeys.includes(t.key));
}
