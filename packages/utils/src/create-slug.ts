export function createSlug(name: string): string {
    return name.split(' ')
        .map(name => name.trim())
        .join('-')
        .toLowerCase()
        .replace(/\s+/g, '-');
}