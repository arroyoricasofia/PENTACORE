export function normalizeUsername(firstName, lastName) {
    return `${firstName.trim()}_${lastName.trim()}`.toLowerCase().replace(/\s+/g, '_');
}
