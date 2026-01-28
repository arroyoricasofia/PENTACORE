export function normalize(...names) {
    return names
        .map(name => name.trim())
        .join('_')
        .toLowerCase()
        .replace(/\s+/g, '_');
}
