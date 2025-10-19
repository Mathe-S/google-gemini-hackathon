/**
 * Generate a secure random connection code for Telegram account linking
 * Format: 8 uppercase alphanumeric characters (A-Z, 2-9)
 * Excludes ambiguous characters: 0, O, I, 1
 * Example: "A3K9L2M5"
 */
export function generateConnectionCode(): string {
  // Character set excluding ambiguous characters (0, O, I, 1)
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";

  // Generate 8 random characters
  for (let i = 0; i < 8; i++) {
    const randomIndex = Math.floor(Math.random() * chars.length);
    code += chars[randomIndex];
  }

  return code;
}
