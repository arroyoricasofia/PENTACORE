export function normalize(...names: string[]): string {
    return names
        .map(name => name.trim())
        .join('_')
        .toLowerCase()
        .replace(/\s+/g, '_');
}
