export function normalizeUsername(firstName: string, lastName: string): string {
    return `${firstName.trim()}_${lastName.trim()}`.toLowerCase().replace(/\s+/g, '_');
}